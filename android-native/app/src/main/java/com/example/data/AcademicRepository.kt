package com.example.data

import android.app.Application
import android.content.Context
import androidx.room.withTransaction
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.example.BuildConfig
import com.example.auth.AccessDenied
import com.example.auth.TeacherAccess
import com.example.auth.TeacherAuth
import com.example.data.local.AcademicStore
import com.example.data.local.DeviceVault
import com.example.data.local.OutboxRow
import com.example.data.local.SnapshotRow
import com.example.data.local.TeacherPreferences
import com.example.model.PersonalPreferences
import com.example.data.remote.AcademicRemote
import com.example.data.remote.attendanceWasSaved
import com.example.data.remote.notebookWasSaved
import com.example.data.remote.GradeReport
import com.example.data.remote.AnnualGrade
import com.example.data.remote.objects
import com.example.model.Trimester
import com.example.data.remote.SupabaseApi
import com.example.data.remote.SupabaseFailure
import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.model.PrototypeAttendanceStatus
import com.example.model.ScheduleSlot
import java.io.IOException
import java.net.HttpURLConnection
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal class AcademicRepository(private val context: Application) {
    private val api = SupabaseApi(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_PUBLISHABLE_KEY)
    private val vault = DeviceVault(context)
    val auth = TeacherAuth(api, vault)
    private val remote = AcademicRemote(api)
    private val store = AcademicStore.open(context)
    private val dao = store.academic()
    private val operations = Mutex()
    private val preferences = TeacherPreferences(context)

    fun preferences(owner: String) = preferences.flow(storageOwner(owner))
    suspend fun savePreferences(owner: String, values: PersonalPreferences) = preferences.save(storageOwner(owner), values)

    suspend fun signIn(email: String, password: String): TeacherAccess =
        requireNotNull(changeSession { owner -> auth.signIn(email, password, owner) })

    suspend fun completeOAuth(callback: android.net.Uri): TeacherAccess? =
        changeSession { owner -> auth.completeOAuth(callback, owner) }

    private suspend fun changeSession(signIn: suspend (String?) -> TeacherAccess?): TeacherAccess? = operations.withLock {
        val former = auth.savedOwner()
        val retain = former != null && dao.operations(storageOwner(former)).isNotEmpty()
        val access = signIn(former.takeIf { retain }) ?: return@withLock null
        if (former != null && former != access.identity.accountId) {
            WorkManager.getInstance(context).cancelUniqueWork(workName(former))
            withContext(Dispatchers.IO) {
                dao.clearSnapshot(storageOwner(former))
                vault.forgetAccount(former)
                java.io.File(context.cacheDir, "teacher_pdfs").deleteRecursively()
            }
        }
        access
    }

    suspend fun refresh(access: TeacherAccess, periodId: String? = null): AcademicData {
        val snapshot = remote.snapshot(access, periodId)
        // The account's offline snapshot remains the one loaded on sign-in.
        if (periodId != null) return AcademicData(snapshot)
        withContext(Dispatchers.IO) {
            val owner = access.identity.accountId
            val encrypted = vault.seal(owner, "snapshot", snapshot.toString())
            dao.snapshot(SnapshotRow(storageOwner(owner), encrypted))
        }
        return AcademicData(snapshot)
    }

    suspend fun cached(owner: String): AcademicData? = withContext(Dispatchers.IO) {
        val row = dao.snapshot(storageOwner(owner)) ?: return@withContext null
        val data = AcademicData(JSONObject(vault.open(owner, "snapshot", row.encrypted)), offline = true)
        val age = System.currentTimeMillis() - data.updatedAt
        data.takeIf { it.owner == owner && age in 0..OFFLINE_WINDOW }
    }

    fun updates(owner: String) = dao.observe(storageOwner(owner)).map { rows ->
        withContext(Dispatchers.IO) { rows.map { it.status to unpack(owner, it) } }
    }

    suspend fun signOut(owner: String) = operations.withLock {
        val key = storageOwner(owner)
        if (dao.operations(key).isNotEmpty()) throw AccessDenied("Resuelve los registros pendientes antes de cerrar sesión.")
        WorkManager.getInstance(context).cancelUniqueWork(workName(owner))
        auth.signOut()
        withContext(Dispatchers.IO) {
            dao.clearSnapshot(key)
            vault.forgetAccount(owner)
            java.io.File(context.cacheDir, "teacher_pdfs").deleteRecursively()
        }
    }

    suspend fun annualGrades(data: AcademicData, assignment: String): List<AnnualGrade> {
        val group = data.groupContext(assignment) ?: return emptyList()
        val access = auth.access(data.owner) ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
        val body = jsonObject("p_periodo" to data.periodId, "p_curso" to group.getString("curso_id"),
            "p_paralelo" to group.getString("paralelo_id"), "p_asignatura" to group.getString("asignatura_id"))
        val rpc = if (access.scoped) "consultar_cierre_android" else "gestionar_cierre_anual".also {
            body.put("p_accion", "consultar")
        }
        val result = api.rpc(rpc, body, access.token) as JSONObject
        return result.rows("filas").map { row ->
            fun score(key: String) = (row.opt(key) as? Number)?.toInt()
            AnnualGrade(row.getString("nombre"), score("t1"), score("t2"), score("t3"), score("promedio"), score("definitiva"))
        }
    }

    suspend fun gradeReport(data: AcademicData, assignment: String, student: String, term: Trimester): GradeReport {
        val result = reportOperation(data, assignment, student, term, "vista", null)
        val report = result.getJSONObject("informe")
        val scores = report.optJSONObject("notas") ?: JSONObject()
        val columns = report.optJSONArray("insumos")?.objects().orEmpty()
        return GradeReport(result.getString("version"), columns.map { column ->
            val value = scores.opt(column.getString("id"))
            column.getString("titulo") to when (value) {
                is Number -> String.format(java.util.Locale.forLanguageTag("es-EC"), "%.2f", value.toDouble() / 100.0)
                is String -> value
                else -> "—"
            }
        }, report.text("valoracion"), result.text("vence_en"))
    }

    suspend fun shareGradeReport(data: AcademicData, assignment: String, student: String, term: Trimester, version: String): Pair<String, String> {
        val result = reportOperation(data, assignment, student, term, "crear", version)
        val token = result.getString("token")
        check(token.matches(Regex("[a-f0-9]{64}")))
        return "https://pablojuk.github.io/gestion_docente/#notas=$token" to result.getString("vence_en")
    }

    suspend fun revokeGradeReport(data: AcademicData, assignment: String, student: String, term: Trimester) {
        reportOperation(data, assignment, student, term, "revocar", null)
    }

    private suspend fun reportOperation(data: AcademicData, assignment: String, student: String, term: Trimester, action: String, version: String?): JSONObject {
        val access = auth.access(data.owner, recheck = action != "vista") ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
        val subject = data.groupContext(assignment)?.getString("asignatura_id") ?: throw AccessDenied("Selecciona una asignatura.")
        val trimester = data.termId(term) ?: throw AccessDenied("El trimestre seleccionado no está disponible.")
        val body = jsonObject("p_matricula" to student, "p_trimestre" to trimester, "p_asignatura" to subject, "p_accion" to action)
        if (version != null) body.put("p_version", version)
        return api.rpc("gestionar_detalle_notas", body, access.token) as? JSONObject ?: JSONObject()
    }

    suspend fun queueAttendance(data: AcademicData, slot: ScheduleSlot, statuses: Map<String, PrototypeAttendanceStatus>, notes: Map<String, String>) {
        check(slot.enabled && slot.blockId != null)
        val session = data.session(slot)
        val eligible = data.studentsForSlot(slot).filter { it.enrolled }.map { it.id }.toSet()
        val marks = JSONObject()
        statuses.filterKeys { it in eligible }.forEach { (id, state) ->
            marks.put(id, jsonObject("estado" to state.code, "observacion" to notes[id].orEmpty()))
        }
        if (marks.length() == 0) throw AccessDenied("Confirma alguna marca para una matrícula vigente.")
        val body = jsonObject("p_bloque" to slot.blockId, "p_fecha" to slot.date,
            "p_id" to (session?.text("id") ?: UUID.randomUUID().toString()), "p_accion" to if (session == null) "crear" else "marcar",
            "p_revision" to (session?.getInt("revision") ?: 0), "p_marcas" to marks)
        enqueue(data.owner, "asistencia", slot.sessionKey, "guardar_asistencia_horario", body)
    }

    suspend fun enqueue(owner: String, module: String, target: String, rpc: String, body: JSONObject) = withContext(Dispatchers.IO) {
        check(rpc in writable)
        operations.withLock {
            if (auth.savedOwner() != owner) throw AccessDenied("Verifica nuevamente tu cuenta docente antes de guardar.")
            val storageOwner = storageOwner(owner)
            val id = UUID.randomUUID().toString()
            store.withTransaction {
                if (dao.operations(storageOwner).any { unpack(owner, it).getString("target") == target })
                    throw AccessDenied("Ya hay un registro pendiente para esta selección.")
                val payload = jsonObject("module" to module, "target" to target, "rpc" to rpc, "payload" to body)
                val encrypted = vault.seal(owner, id, payload.toString())
                dao.enqueue(OutboxRow(id, storageOwner, encrypted, System.currentTimeMillis()))
            }
        }
        schedule(owner)
    }

    fun schedule(owner: String) {
        val request = OneTimeWorkRequestBuilder<AcademicSyncWorker>()
            .setInputData(workDataOf("owner" to owner))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(workName(owner), ExistingWorkPolicy.APPEND_OR_REPLACE, request)
    }

    suspend fun sync(owner: String): Boolean = operations.withLock {
        val key = storageOwner(owner)
        val pending = dao.operations(key).filter { it.status == "pending" || it.status == "confirming" }
        if (pending.isEmpty()) return@withLock true
        val access = try { auth.access(owner, recheck = true) } catch (_: AccessDenied) { return@withLock true }
            ?: return@withLock true
        var periods: Map<String, AcademicPeriod>? = null
        for (row in pending) {
            val operation = withContext(Dispatchers.IO) { unpack(owner, row) }
            val rpc = operation.getString("rpc")
            check(rpc in writable)
            val data = operation.getJSONObject("payload")
            if (row.status == "pending") {
                if (rpc != "guardar_asistencia_horario") {
                    val visible = periods ?: remote.periods(access.token).map(AcademicPeriod::from)
                        .associateBy(AcademicPeriod::id).also { periods = it }
                    val period = visible[data.getString("p_periodo")]
                    val contract = NotebookContract.from(data.getString("p_curso"), data.getString("p_asignatura"))
                    if (period?.allowsLegacyGradeWrite(contract) != true) {
                        dao.status(key, row.id, "model_review")
                        continue
                    }
                }
                val confirmed = try {
                    val revision = api.rpc(rpc, data, access.token)
                    (revision as? Number)?.toInt() == data.getInt("p_revision") + 1 ||
                        confirmWrittenContent(access, rpc, data)
                } catch (failure: SupabaseFailure) {
                    when {
                        failure.code == "40001" -> confirmWrittenContent(access, rpc, data)
                        failure.status == 401 || failure.status == 429 ||
                            failure.status >= HttpURLConnection.HTTP_INTERNAL_ERROR -> return@withLock false
                        else -> {
                            dao.status(key, row.id, "error")
                            continue
                        }
                    }
                }
                dao.status(key, row.id, if (confirmed) "confirming" else "conflict")
                if (!confirmed) continue
            }
            // Una escritura confirmada localmente nunca se repite por un fallo de descarga.
            refresh(access)
            dao.remove(key, row.id)
        }
        true
    }

    private suspend fun confirmWrittenContent(access: TeacherAccess, rpc: String, body: JSONObject): Boolean {
        val owner = access.identity.accountId
        if (rpc == "guardar_asistencia_horario") {
            val row = api.read("sesiones_asistencia", access.token, mapOf(
                "select" to "id,fecha,revision,actualizado_por,marcas_asistencia(matricula_id,estado,observacion)",
                "id" to "eq.${body.getString("p_id")}",
            )).singleOrNull() ?: return false
            return attendanceWasSaved(owner, body, row)
        }
        val filters = listOf("periodo", "trimestre", "curso", "paralelo", "asignatura").associate { key ->
            "${key}_id" to "eq.${body.getString("p_$key")}"
        }
        val row = api.read("cuadernos_por_insumos", access.token, filters + mapOf(
            "select" to "revision,actualizado_por,insumos,notas,mejoras,proyecto_individual",
        )).singleOrNull() ?: return false
        return notebookWasSaved(owner, body, row)
    }

    suspend fun resolveWithServer(owner: String, target: String) = operations.withLock {
        val key = storageOwner(owner)
        val row = dao.operations(key).singleOrNull { unpack(owner, it).getString("target") == target }
            ?: return@withLock
        check(row.status == "error" || row.status == "conflict" || row.status == "model_review")
        val access = auth.access(owner, recheck = true) ?: throw AccessDenied("Ingresa para resolver el registro.")
        refresh(access)
        dao.remove(key, row.id)
    }

    private fun unpack(owner: String, row: OutboxRow) = JSONObject(vault.open(owner, row.id, row.encrypted))
    private fun workName(owner: String) = "academic-sync-${storageOwner(owner)}"
    private fun storageOwner(owner: String) = MessageDigest.getInstance("SHA-256").digest(owner.toByteArray())
        .joinToString("") { "%02x".format(it) }

    companion object {
        private const val OFFLINE_WINDOW = 12 * 60 * 60 * 1_000L
        private val writable = setOf("guardar_asistencia_horario", "guardar_cuaderno_por_insumos",
            "guardar_cuaderno_con_mejoras", "guardar_cuaderno_con_proyecto")
    }
}

class DocenteApplication : Application() {
    internal val academic by lazy { AcademicRepository(this) }
}

class AcademicSyncWorker(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val owner = inputData.getString("owner") ?: return Result.failure()
        val repository = (applicationContext as DocenteApplication).academic
        return try {
            if (repository.sync(owner)) Result.success() else Result.retry()
        } catch (failure: CancellationException) {
            throw failure
        } catch (_: IOException) {
            Result.retry()
        } catch (failure: SupabaseFailure) {
            if (failure.status >= 500 || failure.status == 429 || failure.status == 401) Result.retry() else Result.failure()
        }
    }
}
