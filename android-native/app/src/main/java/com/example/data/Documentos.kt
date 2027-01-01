package com.example.data

import com.example.BuildConfig
import com.example.auth.AccessDenied
import com.example.data.remote.SupabaseApi
import com.example.data.remote.jsonObject
import com.example.data.remote.objects
import com.example.data.remote.text
import com.example.model.Student
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import org.json.JSONArray
import org.json.JSONObject

internal enum class DocumentType(val label: String, val kind: String, val roster: Boolean) {
    CERTIFICATE("Certificado", "certificado", true),
    CERTIFICATE_LEARNING("Informe de aprendizaje", "aprendizaje-certificados", true),
    LEARNING("Informe de aprendizaje", "aprendizaje", true),
    GRADES("Boletín de calificaciones", "boletin", false),
    DEVELOPMENT("Boletín de desarrollo", "desarrollo", true),
    ATTENDANCE("Boletín de asistencia", "boletin", false),
    SUBJECT("Reporte individual de notas", "asignatura", true);

    val tutoringOnly get() = this == CERTIFICATE || isLearning
    val isLearning get() = this == LEARNING || this == CERTIFICATE_LEARNING
}

internal data class DocumentCut(val term: String?, val label: String, val partial: Int = 0)

internal data class DocumentSelection(
    val period: String, val type: DocumentType, val group: AttendanceGroup,
    val assignment: String?, val subject: String?, val student: String?, val cut: DocumentCut,
    val signers: Map<DocumentSignature, String> = emptyMap(),
)

internal enum class DocumentSignature(val key: String, val label: String) {
    TEACHER("docente", "Docente responsable"),
    COORDINATOR("coordinador", "Coordinación de área"),
    TUTOR("tutor", "Tutoría del curso"),
    RECTOR("rector", "Rectorado o Dirección"),
}

internal data class DocumentSigner(val id: String, val details: JSONObject) {
    val name: String get() = listOfNotNull(details.text("titulo"), details.text("nombres"), details.text("apellidos"))
        .joinToString(" ")
}

internal data class DocumentSignatures(
    val defaults: Map<DocumentSignature, String>,
    val options: List<DocumentSigner>,
    val assignedTeacher: JSONObject? = null,
)

internal fun documentSignatures(type: DocumentType, group: AttendanceGroup, subject: DocumentSubject?): List<DocumentSignature> {
    val teacher = DocumentSignature.TEACHER
    val tutor = DocumentSignature.TUTOR
    val rector = DocumentSignature.RECTOR
    return when (type) {
        DocumentType.CERTIFICATE, DocumentType.CERTIFICATE_LEARNING, DocumentType.LEARNING -> listOf(tutor, rector)
        DocumentType.SUBJECT -> listOf(teacher, rector)
        DocumentType.ATTENDANCE -> listOf(teacher, tutor, rector)
        DocumentType.DEVELOPMENT -> listOf(teacher, rector)
        DocumentType.GRADES -> if (NotebookContract.from(group.course, subject?.code.orEmpty()).usesCostaPartials)
            listOf(teacher, DocumentSignature.COORDINATOR, tutor, rector) else listOf(teacher, rector)
    }
}

internal data class DocumentSubject(val id: String, val code: String, val name: String, val group: AttendanceGroup)
internal data class DocumentLogo(val mime: String, val bytes: ByteArray)
internal data class DocumentSnapshot(
    val selection: DocumentSelection, val kind: String, val data: JSONObject,
    val mayPrint: Boolean, val revision: String?, val logos: List<DocumentLogo?>,
    val gradeVersions: List<String> = emptyList(),
) {
    val selectionRevision = data.toString()
}

internal data class DocumentParent(val id: String, val email: String)
internal data class DocumentLink(val url: String?, val expires: String?)
internal enum class DocumentLinkAction(val wire: String) { STATUS("estado"), CREATE("crear"), REVOKE("revocar") }

internal val documentLinkRoot: String?
    get() = BuildConfig.DOCUMENT_WEB_ROOT.ifBlank { null }

internal val documentQaLinks get() = BuildConfig.DOCUMENT_QA_LINKS && documentLinkRoot != null

internal enum class DocumentRoute(val fragment: String) {
    CERTIFICATE("certificado-publico"), LEARNING_QA("informe-publico"), LEARNING_AUTHENTICATED("informe"),
    SUBJECT_QA("reporte"), DETAIL("notas"), NOTES_QA("notas-publicas");

    fun uri(root: String, token: String): String {
        require(token.matches(Regex("[a-f0-9]{64}")))
        return "$root#$fragment=$token"
    }
}

internal fun AcademicData.documentSubjects(group: AttendanceGroup, type: DocumentType): List<DocumentSubject> =
    gradeAssignments.filter { it.courseId == group.key }.mapNotNull { assignment ->
        val row = groupContext(assignment.id) ?: return@mapNotNull null
        val code = row.getString("asignatura_id")
        val contract = contract(assignment.id)
        val allowed = when (type) {
            DocumentType.SUBJECT -> contract.usesCostaPartials
            DocumentType.GRADES -> contract != NotebookContract.DEVELOPMENT && contract != NotebookContract.OTHER
            DocumentType.DEVELOPMENT -> contract == NotebookContract.DEVELOPMENT && !row.optBoolean("solo_cuaderno")
            DocumentType.ATTENDANCE -> !row.optBoolean("solo_cuaderno")
            else -> false
        }
        if (allowed) DocumentSubject(assignment.id, code, assignment.subject.fullName, group) else null
    }.distinctBy(DocumentSubject::code).sortedBy(DocumentSubject::name)

internal fun AcademicData.documentCuts(type: DocumentType, group: AttendanceGroup?): List<DocumentCut> {
    val terms = raw.rows("terms").filter { it.optInt("numero") in 1..3 }.sortedBy { it.optInt("numero") }
    val development = group?.course in setOf("CUR-INI1", "CUR-INI2", "CUR-PREP")
    val partials = period?.model == AssessmentModel.COSTA_2027 && (type == DocumentType.SUBJECT || (type.isLearning && !development))
    return buildList {
        terms.forEach {
            val term = it.getString("id_trimestre")
            val label = it.getString("nombre")
            if (partials) for (number in 1..2) add(DocumentCut(term, "$label · Parcial $number", number))
            add(DocumentCut(term, label))
        }
        if (terms.map { it.optInt("numero") } == listOf(1, 2, 3) && (type != DocumentType.CERTIFICATE || development))
            add(DocumentCut(null, "Consolidado anual"))
    }
}

internal fun AcademicData.studentDocumentIssue(courseId: String, studentId: String, type: DocumentType): String? {
    if (periodId == null) return "Selecciona un período lectivo."
    val group = attendanceGroups.firstOrNull { it.key == courseId }
        ?: return "Este curso no está dentro de tus asignaciones."
    if (studentsForCourse(courseId).none { it.id == studentId })
        return "La matrícula ya no está en el listado de este curso."
    if (type.tutoringOnly && !group.tutor)
        return "La emisión de certificados corresponde al tutor de este curso y paralelo."
    if (!type.tutoringOnly && documentSubjects(group, type).isEmpty())
        return "Ninguna de tus asignaturas en este curso admite este reporte individual."
    if (documentCuts(type, group).isEmpty()) return "El período no tiene trimestres configurados para este documento."
    return null
}

internal fun publicNotesArguments(
    student: String?, subject: String?, term: String?, type: String, action: DocumentLinkAction,
    versions: List<String> = emptyList(),
) = jsonObject("p_matricula" to student, "p_asignatura" to subject, "p_trimestre" to term,
    "p_tipo" to type, "p_accion" to action.wire, "p_revisiones" to versions.takeIf { it.isNotEmpty() }?.let(::JSONArray))

internal class Documentos(private val api: SupabaseApi) {
    suspend fun roster(token: String, period: String, group: AttendanceGroup, tutor: Boolean, subject: String?): List<Student> {
        val args = jsonObject("p_periodo" to period, "p_curso" to group.course, "p_paralelo" to group.parallel)
        val rows = if (tutor) {
            (api.rpc("nomina_informes", args, token) as JSONArray).objects()
        } else {
            api.rpcRows("listar_nomina_asistencia", args.put("p_asignatura", requireNotNull(subject)), token)
                .filter { it.optBoolean("editable") }
        }
        return rows.map { Student(it.getString("id"), it.getString("nombre")) }
    }

    suspend fun signatures(token: String, period: String, type: DocumentType, group: AttendanceGroup, subject: String?): DocumentSignatures {
        val args = jsonObject("p_periodo" to period, "p_curso" to group.course, "p_paralelo" to group.parallel)
        val result = if (type.tutoringOnly) {
            request("firmantes_certificado_android", args, token)
        } else {
            request("firmantes_documento_android", args.put("p_asignatura", subject).put("p_certificado", false), token)
        }
        val defaults = buildMap {
            for (role in listOf(DocumentSignature.TEACHER, DocumentSignature.TUTOR)) {
                result.optJSONObject(role.key)?.let { put(role, DocumentSigner("", it).name) }
            }
            result.text("rector")?.let { put(DocumentSignature.RECTOR, it) }
        }
        return DocumentSignatures(defaults, result.rows("opciones").map { DocumentSigner(it.getString("id"), it) },
            result.optJSONObject(DocumentSignature.TEACHER.key))
    }

    suspend fun snapshot(token: String, selection: DocumentSelection, terms: List<String>): DocumentSnapshot = coroutineScope {
        val logos = async { logos(token) }
        val type = selection.type
        val signatures = if (selection.signers.isNotEmpty() || type == DocumentType.SUBJECT) async {
            val context = signatures(token, selection.period, type, selection.group, selection.subject)
            val subject = selection.subject?.let { DocumentSubject("", it, "", selection.group) }
            val authorized = documentSignatures(type, selection.group, subject)
            val selected = JSONObject()
            for ((role, id) in selection.signers) {
                val signer = context.options.firstOrNull { it.id == id }
                if (role !in authorized || signer == null) throw AccessDenied("Actualiza la selección de firmantes.")
                selected.put(role.key, signer.details)
            }
            if (type == DocumentType.SUBJECT && !selected.has(DocumentSignature.TEACHER.key)) {
                context.assignedTeacher?.let { selected.put(DocumentSignature.TEACHER.key, it) }
            }
            selected to context.defaults[DocumentSignature.RECTOR]
        } else null
        var kind = type.kind
        var mayPrint = true
        var revision: String? = null
        var gradeVersions = emptyList<String>()
        val cut = selection.cut
        val payload = when {
            type == DocumentType.CERTIFICATE -> request("consultar_certificado_tutoria",
                jsonObject("p_matricula" to selection.student, "p_corte" to (cut.term ?: "anual")), token)
            type.isLearning -> {
                val result = request("gestionar_informe_aprendizaje", selection.informe("vista"), token)
                revision = result.text("revision")
                result.getJSONObject("informe").also { mayPrint = it.getBoolean("definitivo") }
            }
            type == DocumentType.SUBJECT && cut.partial != 0 -> {
                val result = request("gestionar_reporte_asignatura", selection.subjectArgs("vista"), token)
                revision = result.text("revision")
                kind = "asignatura-parcial"
                result.getJSONObject("informe")
            }
            type == DocumentType.SUBJECT -> {
                val cuts = cut.term?.let(::listOf) ?: terms
                if (cut.term == null && cuts.size != 3) throw AccessDenied("El consolidado requiere los tres trimestres.")
                val views = cuts.map { term ->
                    async { request("gestionar_detalle_notas", selection.subjectArgs("vista", term).apply { remove("p_parcial") }, token)
                    }
                }.map { it.await() }
                gradeVersions = views.map { it.getString("version") }
                jsonObject("informes" to JSONArray(views.map { it.getJSONObject("informe") }), "anual" to (cut.term == null))
            }
            else -> request("datos_boletin_android", jsonObject(
                "p_periodo" to selection.period, "p_curso" to selection.group.course, "p_paralelo" to selection.group.parallel,
                "p_asignatura" to selection.subject, "p_trimestre" to cut.term, "p_matricula" to selection.student,
                "p_tipo" to when (type) {
                    DocumentType.ATTENDANCE -> "asistencia"
                    DocumentType.DEVELOPMENT -> "desarrollo"
                    else -> "notas"
                },
            ), token)
        }
        signatures?.await()?.let { (chosen, rector) ->
            payload.put("firmantesAndroid", chosen)
            if (type == DocumentType.SUBJECT && rector != null) payload.put("rectorPredeterminadoAndroid", rector)
        }
        DocumentSnapshot(selection, kind, payload, mayPrint, revision, logos.await(), gradeVersions)
    }

    suspend fun parents(token: String, student: String): List<DocumentParent> =
        (api.rpc("representantes_informe_android", jsonObject("p_matricula" to student), token) as JSONArray).objects()
            .map { DocumentParent(it.getString("id"), it.getString("correo")) }

    suspend fun link(
        token: String, snapshot: DocumentSnapshot, action: DocumentLinkAction, parent: DocumentParent?,
        qa: Boolean = documentQaLinks, root: String? = documentLinkRoot,
    ): DocumentLink {
        val origin = root ?: throw AccessDenied("El portal autorizado de este entorno no está configurado.")
        if (!snapshot.mayPrint && action == DocumentLinkAction.CREATE) throw AccessDenied("Este informe es provisional.")
        val selection = snapshot.selection
        val cut = selection.cut
        val (rpc, route, body) = when {
            selection.type == DocumentType.CERTIFICATE && qa && action != DocumentLinkAction.STATUS ->
                Triple("gestionar_certificado_publico", DocumentRoute.CERTIFICATE, jsonObject(
                    "p_matricula" to selection.student, "p_corte" to (cut.term ?: "anual"), "p_accion" to action.wire,
                ))
            selection.type.isLearning && qa && parent == null ->
                Triple("gestionar_enlace_informe_qa", DocumentRoute.LEARNING_QA,
                    selection.informe(action.wire).put("p_revision", snapshot.revision ?: JSONObject.NULL))
            selection.type.isLearning && parent != null && action != DocumentLinkAction.STATUS ->
                Triple("gestionar_informe_aprendizaje", DocumentRoute.LEARNING_AUTHENTICATED, selection.informe(action.wire)
                    .put("p_revision", snapshot.revision ?: JSONObject.NULL).put("p_representante", parent.id))
            selection.type == DocumentType.SUBJECT && cut.partial != 0 && qa ->
                Triple("gestionar_enlace_reporte", DocumentRoute.SUBJECT_QA,
                    selection.subjectArgs(action.wire).put("p_revision", snapshot.revision ?: JSONObject.NULL))
            selection.type == DocumentType.SUBJECT && qa ->
                Triple("gestionar_enlace_notas_qa", DocumentRoute.NOTES_QA,
                    publicNotesArguments(selection.student, selection.subject, cut.term, "reporte", action, snapshot.gradeVersions))
            else -> throw AccessDenied("Este corte se comparte mediante su PDF.")
        }
        if (action == DocumentLinkAction.CREATE && selection.type != DocumentType.CERTIFICATE &&
            snapshot.revision == null && snapshot.gradeVersions.isEmpty())
            throw AccessDenied("Actualiza la vista antes de generar el enlace.")
        val reply = api.rpc(rpc, body, token)
        val response = reply as? JSONObject
        if (action == DocumentLinkAction.REVOKE) return DocumentLink(null, null)
        val link = response?.text("token")?.let { route.uri(origin, it) }
        if (action == DocumentLinkAction.CREATE && link == null) throw AccessDenied("El servidor no confirmó el enlace.")
        return DocumentLink(link, response?.text("vence_en"))
    }

    private suspend fun request(rpc: String, args: JSONObject, token: String): JSONObject =
        api.rpc(rpc, args, token) as? JSONObject ?: throw AccessDenied("No hay datos autorizados para el documento.")

    private suspend fun logos(token: String): List<DocumentLogo?> = coroutineScope {
        val fields = api.read("institucion", token, mapOf("select" to "logo_path,logo_ministerio_path",
            "singleton" to "eq.true", "order" to "id_institucion.asc")).singleOrNull()
        listOf("logo_path" to "institucional", "logo_ministerio_path" to "mineduc").map { (field, kind) ->
            async { fields?.text(field)?.takeIf { it.startsWith("$kind/") }?.let { api.documentLogo(it) } }
        }.map { it.await() }
    }

    private fun DocumentSelection.informe(action: String) = jsonObject(
        "p_matricula" to student, "p_periodo" to period, "p_trimestre" to cut.term,
        "p_parcial" to cut.partial, "p_accion" to action,
    )

    private fun DocumentSelection.subjectArgs(action: String, term: String? = cut.term) = jsonObject(
        "p_matricula" to student, "p_asignatura" to subject, "p_trimestre" to term,
        "p_parcial" to cut.partial, "p_accion" to action,
    )
}
