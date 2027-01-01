package com.example.data

import android.app.Application
import android.content.Context
import android.util.AtomicFile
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
import com.example.data.local.CipherAcademicStore
import com.example.data.local.LegacyOriginRequired
import com.example.data.local.LocalStorageUnavailable
import com.example.data.local.PeriodSnapshotRow
import com.example.data.local.StorageScope
import com.example.data.local.DeviceVault
import com.example.data.local.persist
import com.example.data.local.OutboxRow
import com.example.data.local.SnapshotRow
import com.example.data.local.TeacherPreferences
import com.example.model.PersonalPreferences
import com.example.data.remote.AcademicRemote
import com.example.data.remote.attendanceWasSaved
import com.example.data.remote.notebookWasSaved
import com.example.data.remote.GradeReport
import com.example.data.remote.AnnualGradebook
import com.example.data.remote.annualGradebook
import com.example.data.remote.remedialValue
import com.example.data.remote.objects
import com.example.model.Trimester
import com.example.data.remote.SupabaseApi
import com.example.data.remote.SupabaseFailure
import com.example.data.remote.jsonObject
import com.example.data.remote.text
import com.example.model.PrototypeAttendanceStatus
import com.example.model.ScheduleSlot
import com.example.model.Student
import java.time.LocalDate
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import java.io.IOException
import java.net.HttpURLConnection
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal class AcademicRepository(private val context: Application) {
    private val api = SupabaseApi(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_PUBLISHABLE_KEY)
    private val scope = StorageScope.open(context.noBackupFilesDir, BuildConfig.SUPABASE_URL,
        BuildConfig.LEGACY_SUPABASE_URL.ifBlank { null })
    private val vault = DeviceVault(context, scope)
    val auth = TeacherAuth(api, vault)
    val biometrics by lazy { com.example.auth.DeviceBiometrics(context, scope.id) }
    private val remote = AcademicRemote(api)
    val documentos = Documentos(api)
    private val encryptedStore by lazy { CipherAcademicStore.open(context, scope, vault) }
    private suspend fun openStore() = withContext(Dispatchers.IO) { encryptedStore.database }
    private val operations = Mutex()
    private val cacheWrites = Mutex()
    private val remoteReads = Mutex()
    private val connectivity = context.getSystemService(android.net.ConnectivityManager::class.java)

    fun hasValidatedNetwork() = connectivity?.getNetworkCapabilities(connectivity.activeNetwork)
        ?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
    private val preferences = TeacherPreferences(context)

    fun preferences(owner: String) = preferences.flow(preferenceKey(owner))
    suspend fun savePreferences(owner: String, values: PersonalPreferences) = preferences.save(preferenceKey(owner), values)

    private fun photoFile(owner: String) = AtomicFile(java.io.File(scope.directory, "perfil-${storageOwner(owner)}"))
    private val profilePhotoWrites = Mutex()

    suspend fun cachedProfilePhoto(owner: String): ByteArray? = withContext(Dispatchers.IO) {
        if (auth.savedOwner() != owner) return@withContext null
        runCatching { vault.openBytes(owner, "fotografia-perfil", photoFile(owner).readFully()) }.getOrNull()
    }

    suspend fun profilePhoto(owner: String, etag: String?) = profilePhotoWrites.withLock {
        val access = auth.access(owner) ?: throw AccessDenied("Verifica tu sesión para consultar la fotografía.")
        api.profilePhoto(owner, access.token, etag).also { result ->
            if (!result.unchanged) cacheProfilePhoto(owner, result.bytes)
        }
    }

    suspend fun setProfilePhoto(owner: String, bytes: ByteArray?) = profilePhotoWrites.withLock {
        val access = auth.access(owner) ?: throw AccessDenied("Verifica tu sesión para cambiar la fotografía.")
        api.setProfilePhoto(owner, access.token, bytes)
        cacheProfilePhoto(owner, bytes)
    }

    private suspend fun cacheProfilePhoto(owner: String, bytes: ByteArray?) = cacheWrites.withLock {
        withContext(Dispatchers.IO) {
            if (auth.savedOwner() != owner) return@withContext
            val file = photoFile(owner)
            if (bytes == null) file.delete() else file.persist(vault.sealBytes(owner, "fotografia-perfil", bytes))
        }
    }

    suspend fun signIn(email: String, password: String): TeacherAccess =
        requireNotNull(changeSession { owner -> auth.signIn(email, password, owner) })

    suspend fun completeOAuth(callback: android.net.Uri): TeacherAccess? =
        changeSession { owner -> auth.completeOAuth(callback, owner) }

    private suspend fun changeSession(signIn: suspend (String?) -> TeacherAccess?): TeacherAccess? = operations.withLock {
        val store = openStore()
        val former = auth.reauthenticationOwner() ?: auth.savedOwner()
        val retain = former != null && store.academic().operations(storageOwner(former)).isNotEmpty()
        cacheWrites.withLock cache@{
            val access = signIn(former.takeIf { retain }) ?: return@cache null
            if (former != null && former != access.identity.accountId) clearAccountCache(former)
            access
        }
    }

    suspend fun refresh(access: TeacherAccess, periodId: String? = null, focus: LocalDate? = null): AcademicData = remoteReads.withLock {
        val data = withContext(Dispatchers.Default) {
            AcademicData(remote.snapshot(access, periodId, focus).put("storage_format", 2)).also {
                it.notebookColumns
                it.notebookGrades
            }
        }
        check(periodId == null || data.periodId == periodId)
        persistSnapshot(access.identity.accountId, data, saveDefault = periodId == null)
        data
    }

    suspend fun refreshNotebook(view: AcademicData, assignment: String, term: Trimester): AcademicData? = remoteReads.withLock {
        val access = auth.access(view.owner) ?: return@withLock null
        val base = cached(view.owner, view.periodId)?.takeIf { it.updatedAt >= view.updatedAt } ?: view
        val changed = remote.changedNotebook(access, base, assignment, term)
        if (changed == null) {
            val cachedRevision = base.sheet(assignment, term)?.optInt("revision")
            val visibleRevision = view.sheet(assignment, term)?.optInt("revision")
            return@withLock if (visibleRevision != cachedRevision) AcademicData(base.raw, offline = view.offline) else null
        }
        val data = AcademicData(changed, offline = view.offline)
        persistSnapshot(view.owner, data, saveDefault = false)
        data
    }

    private suspend fun persistSnapshot(owner: String, data: AcademicData, saveDefault: Boolean) {
        cacheWrites.withLock {
            if (auth.savedOwner() != owner || data.owner != owner) throw AccessDenied("La sesión docente cambió.")
            val store = openStore()
            val dao = store.academic()
            withContext(Dispatchers.IO) {
                val serialized = data.raw.toString()
                store.withTransaction {
                    val key = storageOwner(owner)
                    if (saveDefault) {
                        // Preserve the v1 snapshot before replacing the account's default period.
                        dao.snapshot(key)?.let { previous ->
                            val old = decodeSnapshot(owner, previous.encrypted, null)
                            old.periodId?.takeIf { it != data.periodId }?.let { previousPeriod ->
                                dao.preservePeriod(PeriodSnapshotRow(key, previousPeriod,
                                    vault.seal(owner, snapshotPurpose(previousPeriod), old.raw.toString())))
                            }
                        }
                        dao.snapshot(SnapshotRow(key, vault.seal(owner, snapshotPurpose(null), serialized)))
                    }
                    data.periodId?.let { period ->
                        dao.periodSnapshot(PeriodSnapshotRow(key, period,
                            vault.seal(owner, snapshotPurpose(period), serialized)))
                    }
                }
            }
        }
    }

    suspend fun cached(owner: String, periodId: String? = null): AcademicData? = withContext(Dispatchers.IO) {
        if (auth.savedOwner() != owner) return@withContext null
        val dao = openStore().academic()
        val key = storageOwner(owner)
        val period = periodId?.let { dao.periodSnapshot(key, it) }
        val data = if (period != null) decodeSnapshot(owner, period.encrypted, period.period)
        else dao.snapshot(key)?.let { decodeSnapshot(owner, it.encrypted, null) } ?: return@withContext null
        val age = System.currentTimeMillis() - data.updatedAt
        data.takeIf { (periodId == null || it.periodId == periodId) && age in 0..OFFLINE_WINDOW }
    }

    private fun decodeSnapshot(owner: String, encrypted: ByteArray, period: String?): AcademicData {
        val data = AcademicData(JSONObject(vault.open(owner, snapshotPurpose(period), encrypted)), offline = true)
        check(data.owner == owner && (period == null || data.periodId == period))
        return data
    }

    private fun snapshotPurpose(period: String?) = if (period == null) "snapshot" else "snapshot:$period"

    fun updates(owner: String) = flow {
        emitAll(openStore().academic().observe(storageOwner(owner)).map { rows ->
            withContext(Dispatchers.IO) {
                if (auth.savedOwner() != owner) emptyList() else rows.map { it.status to unpack(owner, it) }
            }
        })
    }

    suspend fun signOut(owner: String) = operations.withLock {
        if (openStore().academic().operations(storageOwner(owner)).isNotEmpty())
            throw AccessDenied("Resuelve los registros pendientes antes de cerrar sesión.")
        cacheWrites.withLock {
            auth.signOut()
            clearAccountCache(owner)
        }
    }

    private suspend fun clearAccountCache(owner: String) {
        WorkManager.getInstance(context).cancelUniqueWork(workName(owner))
        val store = openStore()
        withContext(Dispatchers.IO) {
            store.withTransaction {
                store.academic().clearSnapshot(storageOwner(owner))
                store.academic().clearPeriods(storageOwner(owner))
            }
            photoFile(owner).delete()
            vault.forgetAccount(owner)
            java.io.File(context.cacheDir, "teacher_pdfs").deleteRecursively()
        }
    }

    suspend fun annualGrades(data: AcademicData, assignment: String): AnnualGradebook =
        annualOperation(data, assignment)

    suspend fun saveRemedialGrade(data: AcademicData, assignment: String, revision: Int, student: String, score: String): AnnualGradebook =
        annualOperation(data, assignment, revision, jsonObject(student to remedialValue(score)))

    private suspend fun annualOperation(data: AcademicData, assignment: String, revision: Int? = null, grades: JSONObject? = null): AnnualGradebook {
        val group = data.groupContext(assignment) ?: throw AccessDenied("Selecciona una asignatura.")
        val course = group.getString("curso_id")
        val access = auth.access(data.owner, recheck = grades != null) ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
        val body = jsonObject("p_periodo" to data.periodId, "p_curso" to course,
            "p_paralelo" to group.getString("paralelo_id"), "p_asignatura" to group.getString("asignatura_id"))
        if (grades != null) body.put("p_revision", revision).put("p_notas", grades)
        val rpc = if (access.scoped) {
            if (grades == null) "consultar_cierre_android" else "guardar_supletorios_android"
        } else "gestionar_cierre_anual".also { body.put("p_accion", if (grades == null) "consultar" else "guardar") }
        val result = api.rpc(rpc, body, access.token) as JSONObject
        return result.annualGradebook(course, data.usesCostaNotebook(assignment))
    }

    suspend fun gradeReport(data: AcademicData, assignment: String, student: String, term: Trimester): GradeReport {
        val result = reportOperation(data, assignment, student, term, "vista", null)
        val report = result.getJSONObject("informe")
        val scores = report.optJSONObject("notas") ?: JSONObject()
        val columns = report.optJSONArray("insumos")?.objects().orEmpty()
        val expires = if (!documentQaLinks) result.text("vence_en") else try {
            publicDetailOperation(data, assignment, student, term, DocumentLinkAction.STATUS).text("vence_en")
        } catch (failure: SupabaseFailure) {
            if (failure.status !in setOf(403,404,412)) throw failure
            null
        } catch (_: IOException) {
            null
        }
        return GradeReport(result.getString("version"), columns.map { column ->
            val value = scores.opt(column.getString("id"))
            column.getString("titulo") to when (value) {
                is Number -> String.format(java.util.Locale.forLanguageTag("es-EC"), "%.2f", value.toDouble() / 100.0)
                is String -> value
                else -> "—"
            }
        }, report.text("valoracion"), expires)
    }

    suspend fun shareGradeReport(data: AcademicData, assignment: String, student: String, term: Trimester, version: String): Pair<String, String> {
        val origin = documentLinkRoot ?: throw AccessDenied("El portal autorizado del período no está configurado.")
        val result = if (documentQaLinks) publicDetailOperation(data, assignment, student, term, DocumentLinkAction.CREATE, version)
            else reportOperation(data, assignment, student, term, "crear", version)
        val route = if (documentQaLinks) DocumentRoute.NOTES_QA else DocumentRoute.DETAIL
        return route.uri(origin, result.getString("token")) to result.getString("vence_en")
    }

    suspend fun revokeGradeReport(data: AcademicData, assignment: String, student: String, term: Trimester) {
        if (documentQaLinks) publicDetailOperation(data, assignment, student, term, DocumentLinkAction.REVOKE)
        else reportOperation(data, assignment, student, term, "revocar", null)
    }

    private suspend fun publicDetailOperation(
        data: AcademicData, assignment: String, student: String, term: Trimester,
        action: DocumentLinkAction, version: String? = null,
    ): JSONObject {
        val access = auth.access(data.owner, recheck = action != DocumentLinkAction.STATUS)
            ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
        val subject = data.groupContext(assignment)?.text("asignatura_id") ?: throw AccessDenied("Selecciona una asignatura.")
        val trimester = data.termId(term) ?: throw AccessDenied("El trimestre seleccionado no está disponible.")
        val body = publicNotesArguments(student, subject, trimester, "detalle", action, listOfNotNull(version))
        return api.rpc("gestionar_enlace_notas_qa", body, access.token) as? JSONObject ?: JSONObject()
    }

    private suspend fun reportOperation(data: AcademicData, assignment: String, student: String, term: Trimester, action: String, version: String?): JSONObject {
        val access = auth.access(data.owner, recheck = action != "vista") ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
        val subject = data.groupContext(assignment)?.getString("asignatura_id") ?: throw AccessDenied("Selecciona una asignatura.")
        val trimester = data.termId(term) ?: throw AccessDenied("El trimestre seleccionado no está disponible.")
        val body = jsonObject("p_matricula" to student, "p_trimestre" to trimester, "p_asignatura" to subject, "p_accion" to action)
        if (version != null) body.put("p_version", version)
        return api.rpc("gestionar_detalle_notas", body, access.token) as? JSONObject ?: JSONObject()
    }

    suspend fun journeyRoster(data: AcademicData, group: AttendanceGroup, date: LocalDate): List<Student> {
        if (group !in data.attendanceGroups) throw AccessDenied("El grupo no está disponible.")
        if (!group.tutor) return data.ownAttendanceRoster(group, date)
        val access = attendanceAccess(data.owner)
        val args = jsonObject("p_periodo" to data.periodId, "p_curso" to group.course, "p_paralelo" to group.parallel)
        return api.rpcRows("listar_estudiantes_jornada", args, access.token).map {
            Student(it.getString("id"), it.getString("nombre"))
        }
    }

    suspend fun dayAbsenceDetails(data: AcademicData, selection: DayAbsenceSelection): DayAbsenceDetails = coroutineScope {
        validateDayAbsence(data, selection)
        val access = attendanceAccess(data.owner)
        val preview = async {
            val row = api.rpc("ausencia_jornada", selection.arguments("prever"), access.token) as JSONObject
            DayAbsencePreview.from(selection, row)
        }
        val history = async {
            val rows = api.rpc("ausencia_jornada", selection.arguments("historial"), access.token) as org.json.JSONArray
            rows.objects().map(DayAbsenceEvent::from)
        }
        DayAbsenceDetails(preview.await(), history.await())
    }

    suspend fun confirmDayAbsence(data: AcademicData, preview: DayAbsencePreview, mark: DayAttendanceMark, replace: Boolean): Int =
        changeDayAbsence(data, preview.selection, preview.confirmation(mark, replace))

    suspend fun reverseDayAbsence(data: AcademicData, selection: DayAbsenceSelection, event: DayAbsenceEvent): Int =
        changeDayAbsence(data, selection, selection.arguments("revertir").put("p_rectificacion", event.id))

    private suspend fun changeDayAbsence(data: AcademicData, selection: DayAbsenceSelection, args: JSONObject): Int =
        operations.withLock {
            validateDayAbsence(data, selection)
            val pending = openStore().academic().operations(storageOwner(data.owner)).map {
                withContext(Dispatchers.IO) { unpack(data.owner, it) }
            }
            if (pending.any { it.text("rpc") == CLASS_ATTENDANCE_RPC &&
                    (it.text("period") == null || it.text("period") == data.periodId) &&
                    it.getJSONObject("payload").text("p_fecha") == selection.date.toString() }) {
                throw AccessDenied("Sincroniza o resuelve la asistencia por clase de esta fecha antes de cambiar la jornada.")
            }
            val access = attendanceAccess(data.owner)
            // Sin reintento automático. Si se pierde la respuesta se vuelve a consultar el historial.
            val response = api.rpc("ausencia_jornada", args, access.token) as JSONObject
            response.getInt("cantidad")
        }

    private fun validateDayAbsence(data: AcademicData, selection: DayAbsenceSelection) {
        val first = data.firstDate
        val last = data.lastDate
        if (data.period?.admitsChanges != true || first == null || last == null ||
            selection.date !in first..minOf(last, todayInEcuador()) || selection.group !in data.attendanceGroups) {
            throw AccessDenied("Elige un grupo y una fecha de clase dentro del período habilitado.")
        }
    }

    private suspend fun attendanceAccess(owner: String): TeacherAccess =
        auth.access(owner, recheck = true)?.takeIf { it.scoped }
            ?: throw AccessDenied("Vuelve a ingresar con la sesión institucional para consultar la jornada.")

    suspend fun queueAttendance(data: AcademicData, slot: ScheduleSlot, statuses: Map<String, PrototypeAttendanceStatus>, notes: Map<String, String>) {
        val body = data.classAttendanceWrite(slot, statuses, notes)
        enqueue(data.owner, "asistencia", slot.sessionKey, CLASS_ATTENDANCE_RPC, body, data.periodId,
            attendanceIdentity = data.classAttendanceIdentity(slot))
    }

    suspend fun enqueue(owner: String, module: String, target: String, rpc: String, body: JSONObject,
                        period: String? = body.text("p_periodo"), attendanceIdentity: String? = null) = withContext(Dispatchers.IO) {
        check(rpc in writable)
        operations.withLock {
            if (auth.savedOwner() != owner) throw AccessDenied("Verifica nuevamente tu cuenta docente antes de guardar.")
            val storageOwner = storageOwner(owner)
            val id = UUID.randomUUID().toString()
            val store = openStore()
            val dao = store.academic()
            store.withTransaction {
                if (dao.operations(storageOwner).any {
                    val existing = unpack(owner, it)
                    existing.getString("target") == target ||
                        (attendanceIdentity != null && existing.text("attendance_identity") == attendanceIdentity)
                })
                    throw AccessDenied("Ya hay un registro pendiente para esta selección.")
                val payload = jsonObject("module" to module, "target" to target, "rpc" to rpc, "payload" to body,
                    "period" to period, "storage_format" to 2, "attendance_identity" to attendanceIdentity)
                val encrypted = vault.seal(owner, id, payload.toString())
                dao.enqueue(OutboxRow(id, storageOwner, encrypted, System.currentTimeMillis()))
            }
        }
        schedule(owner)
    }

    fun schedule(owner: String) {
        val request = OneTimeWorkRequestBuilder<AcademicSyncWorker>()
            .setInputData(workDataOf("owner" to owner, "origin" to scope.id))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(workName(owner), ExistingWorkPolicy.APPEND_OR_REPLACE, request)
    }

    suspend fun sync(owner: String): Boolean = operations.withLock {
        val key = storageOwner(owner)
        val dao = openStore().academic()
        val pending = dao.operations(key).filter { it.status == "pending" || it.status == "confirming" }
        if (pending.isEmpty()) return@withLock true
        // Without a verified session the existing pending/confirming checkpoint must remain untouched.
        if (auth.savedOwner() != owner) return@withLock true
        val access = auth.access(owner, recheck = true) ?: return@withLock true
        var periods: Map<String, AcademicPeriod>? = null
        for (row in pending) {
            val operation = withContext(Dispatchers.IO) { unpack(owner, row) }
            val rpc = operation.getString("rpc")
            check(rpc in writable)
            val data = operation.getJSONObject("payload")
            if (row.status == "pending") {
                if (rpc != CLASS_ATTENDANCE_RPC) {
                    val visible = periods ?: remote.periods(access.token).map(AcademicPeriod::from)
                        .associateBy(AcademicPeriod::id).also { periods = it }
                    val period = visible[data.getString("p_periodo")]
                    val contract = NotebookContract.from(data.getString("p_curso"), subjectForGradeRpc(rpc, data))
                    if (period?.acceptsGradeRpc(contract, rpc) != true) {
                        dao.status(key, row.id, "model_review")
                        continue
                    }
                }
            }
            try {
                resumeOutboxDelivery(row.status,
                    submit = { submitPending(access, rpc, data) },
                    checkpoint = { dao.status(key, row.id, it) },
                    refresh = {
                        val period = operation.text("period") ?: data.text("p_periodo")
                        refreshWrittenPeriod(access, period)
                    },
                    remove = { dao.remove(key, row.id) })
            } catch (failure: SupabaseFailure) {
                if (failure.status == 401 || failure.status == 429 ||
                    failure.status >= HttpURLConnection.HTTP_INTERNAL_ERROR) return@withLock false
                throw failure
            }
        }
        true
    }

    private suspend fun submitPending(access: TeacherAccess, rpc: String, body: JSONObject): String {
        val confirmed = try {
            if (confirmWrittenContent(access, rpc, body)) return RECEIVED
            val endpoint = if (rpc == CLASS_ATTENDANCE_RPC && access.scoped) "guardar_asistencia_android" else rpc
            val revision = api.rpc(endpoint, body, access.token)
            (revision as? Number)?.toInt() == body.getInt("p_revision") + 1 ||
                confirmWrittenContent(access, rpc, body)
        } catch (failure: SupabaseFailure) {
            when {
                failure.code in setOf("40001", "23505", "PT409") -> confirmWrittenContent(access, rpc, body)
                failure.code == "55000" -> return "model_review"
                failure.status == 403 -> {
                    // Distinguish a revoked session from a valid teacher who lost this specific assignment.
                    auth.access(access.identity.accountId, recheck = true)
                    return "error"
                }
                failure.status == 401 || failure.status == 429 ||
                    failure.status >= HttpURLConnection.HTTP_INTERNAL_ERROR -> throw failure
                else -> return "error"
            }
        }
        return if (confirmed) RECEIVED else "conflict"
    }

    private suspend fun confirmWrittenContent(access: TeacherAccess, rpc: String, body: JSONObject): Boolean {
        val owner = access.identity.accountId
        if (rpc == CLASS_ATTENDANCE_RPC) {
            val row = api.read("sesiones_asistencia", access.token, mapOf(
                "select" to "id,fecha,revision,actualizado_por,marcas_asistencia(matricula_id,estado,observacion)",
                "id" to "eq.${body.getString("p_id")}",
            )).singleOrNull() ?: return false
            return attendanceWasSaved(owner, body, row)
        }
        val filters = listOf("periodo", "trimestre", "curso", "paralelo").associate { key ->
            "${key}_id" to "eq.${body.getString("p_$key")}"
        } + ("asignatura_id" to "eq.${subjectForGradeRpc(rpc, body)}")
        val extra = when (rpc) {
            COSTA_GRADES_RPC -> ",parciales_formativos"
            COSTA_BEHAVIOR_RPC -> ",observaciones_parciales"
            else -> ""
        }
        val row = api.read("cuadernos_por_insumos", access.token, filters + mapOf(
            "select" to "revision,actualizado_por,insumos,notas,mejoras,proyecto_individual$extra",
        )).singleOrNull() ?: return false
        return notebookWasSaved(owner, body, row, rpc)
    }

    suspend fun resolveWithServer(owner: String, target: String) = operations.withLock {
        val key = storageOwner(owner)
        val dao = openStore().academic()
        val row = dao.operations(key).singleOrNull { unpack(owner, it).getString("target") == target }
            ?: return@withLock
        check(row.status == "error" || row.status == "conflict" || row.status == "model_review")
        val access = auth.access(owner, recheck = true) ?: throw AccessDenied("Ingresa para resolver el registro.")
        val period = unpack(owner, row).text("period")
        refreshWrittenPeriod(access, period)
        dao.remove(key, row.id)
    }

    private suspend fun refreshWrittenPeriod(access: TeacherAccess, period: String?) {
        val owner = access.identity.accountId
        val main = cached(owner)
        val defaultView = main?.periodId?.let { cached(owner, it) } ?: main
        val updated = refresh(access, focus = defaultView?.scheduleStart?.plusWeeks(2))
        if (period != null && period != updated.periodId && updated.availablePeriods.any { it.id == period }) {
            val previous = cached(owner, period)
            refresh(access, period, previous?.scheduleStart?.plusWeeks(2))
        }
    }

    private fun unpack(owner: String, row: OutboxRow) = JSONObject(vault.open(owner, row.id, row.encrypted))
    private fun preferenceKey(owner: String) = if (scope.ownsLegacy) storageOwner(owner) else "${scope.id}-${storageOwner(owner)}"
    private fun workName(owner: String) = "academic-sync-${preferenceKey(owner)}"
    fun acceptsWork(origin: String?) = origin == scope.id || (origin == null && scope.ownsLegacy)
    private fun storageOwner(owner: String) = MessageDigest.getInstance("SHA-256").digest(owner.toByteArray())
        .joinToString("") { "%02x".format(it) }

    companion object {
        private const val OFFLINE_WINDOW = 12 * 60 * 60 * 1_000L
        private val writable = setOf(CLASS_ATTENDANCE_RPC, "guardar_cuaderno_por_insumos",
            "guardar_cuaderno_con_mejoras", "guardar_cuaderno_con_proyecto",
            COSTA_GRADES_RPC, COSTA_BEHAVIOR_RPC, DEVELOPMENT_RPC)
    }
}

class DocenteApplication : Application() {
    internal val academic by lazy { AcademicRepository(this) }
}

class AcademicSyncWorker(context: Context, parameters: WorkerParameters) : CoroutineWorker(context, parameters) {
    override suspend fun doWork(): Result {
        val owner = inputData.getString("owner") ?: return Result.failure()
        val repository = (applicationContext as DocenteApplication).academic
        if (!repository.acceptsWork(inputData.getString("origin"))) return Result.success()
        return try {
            if (repository.sync(owner)) Result.success() else Result.retry()
        } catch (failure: CancellationException) {
            throw failure
        } catch (_: AccessDenied) {
            // Re-authentication schedules a fresh run for the verified owner.
            Result.success()
        } catch (_: IOException) {
            Result.retry()
        } catch (_: LocalStorageUnavailable) {
            Result.failure()
        } catch (_: LegacyOriginRequired) {
            Result.failure()
        } catch (failure: SupabaseFailure) {
            if (failure.status >= 500 || failure.status == 429 || failure.status == 401) Result.retry() else Result.failure()
        }
    }
}
