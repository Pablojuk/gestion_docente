package com.example.ui.screens

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.PrimaryActionButton
import com.example.ui.components.SecondaryTealButton
import com.example.ui.components.InstitutionalCard
import com.example.ui.components.InstitutionalField
import com.example.ui.components.SemanticBadge
import com.example.ui.theme.academicColors
import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.AttendanceGroup
import com.example.data.DocumentLink
import com.example.data.DocumentLinkAction
import com.example.data.DocumentParent
import com.example.data.DocumentSelection
import com.example.data.DocumentSnapshot
import com.example.data.DocumentSignature
import com.example.data.DocumentSignatures
import com.example.data.documentSignatures
import com.example.data.DocumentSubject
import com.example.data.DocumentType
import com.example.data.documentCuts
import com.example.data.documentLinkRoot
import com.example.data.documentQaLinks
import com.example.data.documentSubjects
import com.example.data.ecuador
import com.example.data.pdfShareChooser
import com.example.data.remote.SupabaseFailure
import com.example.model.Student
import com.example.ui.components.InstitutionalChipRow
import java.io.IOException
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

@Composable
internal fun DocumentosScreen(
    data: AcademicData,
    types: List<DocumentType>,
    initialAssignment: String?,
    initialStudent: String?,
    studentCourse: String? = null,
    related: List<Pair<String, () -> Unit>> = emptyList(),
    loadRoster: suspend (DocumentType, AttendanceGroup, DocumentSubject?) -> List<Student>,
    loadSnapshot: suspend (DocumentSelection) -> DocumentSnapshot,
    loadSignatures: suspend (DocumentType, AttendanceGroup, DocumentSubject?) -> DocumentSignatures,
    loadParents: suspend (DocumentSnapshot) -> List<DocumentParent>,
    operateLink: suspend (DocumentSnapshot, DocumentLinkAction, DocumentParent?) -> DocumentLink,
) = if (data.periodId == null) {
    Text("Selecciona un período lectivo.", Modifier.padding(16.dp))
} else key(data.owner, data.periodId, types, studentCourse, initialStudent.takeIf { studentCourse != null }) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val period = checkNotNull(data.periodId)
    var type by remember { mutableStateOf(types.first()) }
    val groupOptions = data.attendanceGroups.filter { group ->
        (studentCourse == null || group.key == studentCourse) &&
            if (type.tutoringOnly) group.tutor else data.documentSubjects(group, type).isNotEmpty()
    }
    var groupId by remember(type) {
        mutableStateOf(studentCourse ?: data.assignments.firstOrNull { it.id == initialAssignment }?.courseId)
    }
    val group = groupOptions.firstOrNull { it.key == groupId } ?: groupOptions.firstOrNull()
    val subjects = group?.takeUnless { type.tutoringOnly }?.let { data.documentSubjects(it, type) }.orEmpty()
    var subjectId by remember(type, group) { mutableStateOf(initialAssignment) }
    val subject = subjects.firstOrNull { it.id == subjectId } ?: subjects.firstOrNull()
    val cuts = data.documentCuts(type, group)
    var cutIndex by remember(type, group) { mutableStateOf(0) }
    val cut = cuts.getOrNull(cutIndex) ?: cuts.firstOrNull()
    var students by remember(type, group, subject) { mutableStateOf<List<Student>>(emptyList()) }
    var studentId by remember(type, group, subject) { mutableStateOf(initialStudent) }
    var rosterRevision by remember { mutableStateOf(0) }
    var rosterLoading by remember { mutableStateOf(false) }
    var rosterError by remember { mutableStateOf<String?>(null) }
    val roles = group?.let { documentSignatures(type, it, subject) }.orEmpty()
    var signers by remember(type, group, subject) { mutableStateOf<DocumentSignatures?>(null) }
    var signerChoice by remember(type, group, subject) { mutableStateOf<Map<DocumentSignature, String>>(emptyMap()) }
    var signatureError by remember(type, group, subject) { mutableStateOf<String?>(null) }
    var signatureRetry by remember { mutableStateOf(0) }
    var choose by remember { mutableStateOf(true) }
    var status by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var snapshot by remember { mutableStateOf<DocumentSnapshot?>(null) }
    var printable by remember { mutableStateOf<PrintableDocument?>(null) }
    var shareDialog by remember { mutableStateOf(false) }
    var pickedFor by remember { mutableStateOf<DocumentSelection?>(null) }
    val selection = if (group != null && cut != null && (!type.roster || students.any { it.id == studentId }))
        DocumentSelection(period, type, group, subject?.id, subject?.code, studentId.takeIf { type.roster }, cut, signerChoice) else null
    val visible = snapshot?.takeIf { it.selection == selection }

    LaunchedEffect(type, group, subject, rosterRevision) {
        if (group == null || !type.roster) return@LaunchedEffect
        rosterLoading = true
        rosterError = null
        try {
            students = loadRoster(type, group, subject)
            if (studentCourse != null && students.none { it.id == initialStudent }) {
                rosterError = "El estudiante seleccionado no figura en la nómina autorizada para este documento."
                students = emptyList()
                studentId = null
            } else if (students.none { it.id == studentId }) studentId = students.singleOrNull()?.id
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            rosterError = documentError(failure)
        } finally {
            rosterLoading = false
        }
    }

    LaunchedEffect(type, group, subject, signatureRetry) {
        if (group == null || roles.isEmpty()) return@LaunchedEffect
        signatureError = null
        try {
            signers = loadSignatures(type, group, subject)
        } catch (failure: CancellationException) {
            throw failure
        } catch (failure: Exception) {
            signatureError = documentError(failure)
        }
    }

    fun perform(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        status = null
        scope.launch {
            try {
                action()
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                status = documentError(failure)
            } finally {
                busy = false
            }
        }
    }

    val filePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        val expected = pickedFor
        pickedFor = null
        if (uri != null && expected != null && visible?.selection == expected) {
            runCatching { context.startActivity(pdfShareChooser(uri)) }.onFailure {
                status = "No se pudo abrir una aplicación para compartir el PDF."
            }
        }
    }

    suspend fun revalidate(preview: DocumentSnapshot): Boolean {
        val latest = loadSnapshot(preview.selection)
        val sameLogos = preview.logos.zip(latest.logos).all { (a, b) ->
            if (a == null || b == null) a == b else a.mime == b.mime && a.bytes.contentEquals(b.bytes)
        }
        if (latest.mayPrint && latest.revision == preview.revision &&
            latest.selectionRevision == preview.selectionRevision && sameLogos) return true
        printable = null
        snapshot = latest
        status = "Los datos o permisos cambiaron. Revisa la vista actualizada antes de emitir."
        return false
    }

    Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally) {
        if (choose || visible == null) {
            LazyColumn(Modifier.widthIn(max = 800.dp).fillMaxWidth().weight(1f).testTag("document_form"), contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (types.size > 1) item {
                    InstitutionalChipRow(types, type, { it.label }, {
                        if (!busy) type = it
                    }, keyPrefix = "document_kind")
                }
                item { ReadOnlyDocumentField("Período lectivo", data.period?.label.orEmpty()) }
                if (groupOptions.isEmpty()) {
                    item { AttendanceNotice("No hay grupos autorizados para este documento.") }
                } else if (group != null) {
                    item {
                        InstitutionalCard {
                            DocumentOptionsField("Curso y paralelo", group.label, groupOptions, { it.label }, !busy) {
                                groupId = it.key
                            }
                            if (subject != null) {
                                DocumentOptionsField("Asignatura", subject.name, subjects, { it.name }, !busy) {
                                    subjectId = it.id
                                }
                            }
                            if (type.roster) {
                                DocumentStudentField(students, studentId, enabled = !busy) { studentId = it.id }
                                if (rosterLoading) Text("Consultando matrículas…")
                                else if (rosterError != null) {
                                    AttendanceNotice(checkNotNull(rosterError), isError = true)
                                    TextButton(onClick = { rosterRevision++ }) { Text("Actualizar nómina") }
                                } else if (students.isEmpty()) Text("No hay matrículas activas.")
                            }
                            Text("Corte académico", style = MaterialTheme.typography.titleSmall)
                            if (cut != null) InstitutionalChipRow(cuts, cut, { it.label }, {
                                if (!busy) cutIndex = cuts.indexOf(it)
                            }, keyPrefix = "document_cut")
                            else Text("No hay trimestres configurados para este período.")
                        }
                    }
                    if (roles.isNotEmpty()) item {
                        InstitutionalCard {
                        Text("Firmantes", style = MaterialTheme.typography.titleSmall)
                        for (role in roles) {
                            val options = signers?.options.orEmpty()
                            val default = signers?.defaults?.get(role)
                            val current = options.firstOrNull { it.id == signerChoice[role] }?.name
                                ?: default ?: "Sin firmante predeterminado"
                            val choices = if (options.isEmpty()) emptyList() else {
                                val reset = default?.let { "$it · Predeterminado" } ?: "Dejar sin firma"
                                listOf(null to reset) + options.map { it.id to it.name }
                            }
                            DocumentOptionsField(role.label, current, choices, { it.second }, !busy, searchable = true) { (id, _) ->
                                signerChoice = if (id == null) signerChoice - role else signerChoice + (role to id)
                            }
                        }
                        if (signatureError != null) {
                            Text(checkNotNull(signatureError))
                            OutlinedButton(onClick = { signatureRetry++ }) { Text("Actualizar firmantes") }
                        } else if (signers == null) Text("Consultando firmantes…")
                        }
                    }
                    item {
                        PrimaryActionButton(enabled = selection != null && !busy && !rosterLoading,
                            modifier = Modifier.fillMaxWidth().testTag("document_preview"), onClick = {
                                perform {
                                    printable = null
                                    snapshot = loadSnapshot(checkNotNull(selection))
                                    choose = false
                                }
                            }) { Text(if (busy) "Preparando…" else "Ver documento") }
                    }
                }
                if (studentCourse == null) related.forEach { (label, open) ->
                    item {
                        OutlinedButton(onClick = open, enabled = !busy, shape = MaterialTheme.shapes.small,
                            modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) { Text(label) }
                    }
                }
                status?.let { item { AttendanceNotice(it) } }
            }
        } else {
            val canLink = documentLinkRoot != null && (visible.selection.type.isLearning ||
                (documentQaLinks && visible.selection.type in setOf(DocumentType.CERTIFICATE, DocumentType.SUBJECT)))
            Column(Modifier.widthIn(max = 800.dp).fillMaxWidth().padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)) {
                PrimaryActionButton(enabled = visible.mayPrint && printable != null && !busy, onClick = {
                    perform { if (revalidate(visible)) printable?.print(context) }
                }, modifier = Modifier.fillMaxWidth()) { Text("Imprimir / Guardar PDF") }
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(enabled = !busy, onClick = { choose = true; printable = null },
                        shape = MaterialTheme.shapes.small, modifier = Modifier.heightIn(min = 48.dp)) {
                        Text("Cambiar selección")
                    }
                    OutlinedButton(enabled = visible.mayPrint && !busy, onClick = {
                        perform {
                            if (revalidate(visible)) {
                                pickedFor = visible.selection
                                filePicker.launch(arrayOf("application/pdf"))
                            }
                        }
                    }, shape = MaterialTheme.shapes.small, modifier = Modifier.heightIn(min = 48.dp)) {
                        Text("Compartir PDF guardado")
                    }
                    if (canLink) SecondaryTealButton(enabled = visible.mayPrint && !busy, onClick = {
                        perform { if (revalidate(visible)) shareDialog = true }
                    }) { Text("Enlace compartido") }
                }
                if (!visible.mayPrint) AttendanceNotice("Vista provisional. El corte aún no permite emitir.")
                status?.let { AttendanceNotice(it) }
            }
            HorizontalDivider(Modifier.padding(top = 8.dp), color = MaterialTheme.colorScheme.outlineVariant)
            key(visible) {
                Surface(
                    modifier = Modifier.weight(1f).widthIn(max = 900.dp).fillMaxWidth().padding(12.dp),
                    shape = MaterialTheme.shapes.small,
                    border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                ) { DocumentPreview(visible, { printable = it }, Modifier.fillMaxSize()) }
            }
            if (shareDialog) DocumentLinkDialog(visible, loadParents, operateLink) { shareDialog = false }
        }
    }

}

@Composable
internal fun DocumentStudentField(students: List<Student>, selected: String?, enabled: Boolean = true, onSelect: (Student) -> Unit) {
    val name = students.firstOrNull { it.id == selected }?.fullName ?: "Selecciona un estudiante"
    DocumentOptionsField("Estudiante", name, students, Student::fullName, enabled, searchable = true, onSelect = onSelect)
}

@Composable
private fun <T> DocumentOptionsField(
    label: String, value: String, options: List<T>, optionLabel: (T) -> String,
    enabled: Boolean, searchable: Boolean = false, onSelect: (T) -> Unit,
) {
    var open by remember(options) { mutableStateOf(false) }
    if (options.size <= 1) {
        ReadOnlyDocumentField(label, value)
        return
    }
    InstitutionalField(
        label = label,
        value = value,
        modifier = Modifier.padding(vertical = 2.dp),
        onClick = if (enabled) ({ open = true }) else null,
    )
    if (open) {
        var query by remember { mutableStateOf("") }
        val matches = options.filter { optionLabel(it).contains(query.trim(), ignoreCase = true) }
        InstitutionalDialog(onDismissRequest = { open = false }, title = { Text(label) }, text = {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                if (searchable) OutlinedTextField(
                    query, { query = it }, label = { Text("Buscar") }, singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                if (matches.isEmpty()) Text("No hay resultados.")
                LazyColumn(Modifier.heightIn(max = 320.dp)) {
                    items(matches) { option ->
                        TextButton(onClick = { open = false; onSelect(option) },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp), shape = MaterialTheme.shapes.small) {
                        Text(optionLabel(option))
                    }
                    }
                }
            }
        }, confirmButton = { TextButton(onClick = { open = false }) { Text("Cerrar") } })
    }
}

@Composable
private fun DocumentLinkDialog(
    snapshot: DocumentSnapshot, parents: suspend (DocumentSnapshot) -> List<DocumentParent>,
    operation: suspend (DocumentSnapshot, DocumentLinkAction, DocumentParent?) -> DocumentLink, dismiss: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val type = snapshot.selection.type
    val usePublic = documentQaLinks
    var roster by remember { mutableStateOf<List<DocumentParent>>(emptyList()) }
    var chosen by remember { mutableStateOf<DocumentParent?>(null) }
    var link by remember { mutableStateOf<DocumentLink?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }

    fun execute(action: DocumentLinkAction) {
        if (busy) return
        busy = true
        notice = null
        scope.launch {
            try {
                link = operation(snapshot, action, if (usePublic) null else chosen)
                if (action == DocumentLinkAction.REVOKE) notice = "Solicitud de revocación confirmada."
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                notice = documentError(failure)
            } finally {
                busy = false
            }
        }
    }

    LaunchedEffect(usePublic) {
        notice = null
        link = null
        if (!usePublic && type.isLearning) {
            busy = true
            try {
                roster = parents(snapshot)
                chosen = roster.singleOrNull()
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: Exception) {
                notice = documentError(failure)
            } finally {
                busy = false
            }
        } else if (usePublic && type != DocumentType.CERTIFICATE) {
            execute(DocumentLinkAction.STATUS)
        }
    }

    InstitutionalDialog(onDismissRequest = { if (!busy) dismiss() }, title = { Text("Enlace del documento") }, text = {
        LazyColumn(Modifier.heightIn(max = 420.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                val ac = MaterialTheme.academicColors
                if (usePublic) {
                    SemanticBadge("Enlace público · 7 días", ac.upcomingBg, ac.upcomingText, ac.upcomingBorder)
                    Text("Quien tenga el enlace podrá consultar este documento. Envíalo solo a la persona a quien corresponda.",
                        modifier = Modifier.padding(top = 8.dp))
                } else {
                    SemanticBadge("Representante autorizado", ac.upcomingBg, ac.upcomingText, ac.upcomingBorder)
                    Text("El destinatario deberá iniciar sesión con su cuenta autorizada.",
                        modifier = Modifier.padding(top = 8.dp))
                }
                if (snapshot.selection.signers.isNotEmpty()) {
                    Text("El enlace usa las firmas institucionales predeterminadas. Para compartir las firmas seleccionadas, guarda y comparte el PDF.")
                }
            }
            if (!usePublic) {
                items(roster, key = DocumentParent::id) { person ->
                    TextButton(enabled = !busy, onClick = { chosen = person; link = null }) {
                        Text(if (chosen == person) "✓ ${person.email}" else person.email)
                    }
                }
                if (roster.isEmpty() && !busy) item { Text("Aún no hay un representante autorizado para este estudiante.") }
            }
            item {
                link?.expires?.let { value ->
                    ReadOnlyDocumentField("Vencimiento · Ecuador", linkDate(value))
                    if (link?.url == null) Text("Para generar otro enlace, revoca primero el vigente.")
                }
                link?.url?.let { url ->
                    SelectionContainer { Text(url, style = MaterialTheme.typography.bodySmall) }
                    SecondaryTealButton(enabled = !busy, onClick = {
                        runCatching { openWhatsapp(context, text = url) }.onFailure { notice = "No se pudo abrir WhatsApp." }
                    }, modifier = Modifier.fillMaxWidth()) { Text("Compartir por WhatsApp") }
                }
                notice?.let { Text(it) }
                if (busy) Text("Comprobando con el servidor…")
            }
        }
    }, dismissButton = { TextButton(enabled = !busy, onClick = dismiss) { Text("Cerrar") } }, confirmButton = {
        Row {
            val available = !busy && (usePublic || chosen != null)
            PrimaryActionButton(enabled = available && link?.expires == null, onClick = { execute(DocumentLinkAction.CREATE) }) {
                Text("Generar")
            }
            TextButton(enabled = available, onClick = { execute(DocumentLinkAction.REVOKE) }) { Text("Revocar") }
        }
    })
}

@Composable
internal fun ReadOnlyDocumentField(label: String, value: String) {
    InstitutionalField(label, value, modifier = Modifier.padding(vertical = 2.dp))
}

private fun openWhatsapp(context: Context, text: String) {
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_TEXT, text)
    }
    for (app in listOf("com.whatsapp", "com.whatsapp.w4b")) {
        try {
            context.startActivity(Intent(send).setPackage(app))
            return
        } catch (_: ActivityNotFoundException) {
            // Continue with the next compatible share target.
        }
    }
    context.startActivity(Intent.createChooser(send, "Compartir documento"))
}

private fun linkDate(value: String) = runCatching {
    OffsetDateTime.parse(value).atZoneSameInstant(ecuador)
        .format(DateTimeFormatter.ofPattern("d MMM yyyy · HH:mm", Locale.forLanguageTag("es-EC"))) + " (Ecuador)"
}.getOrDefault(value)

private fun documentError(failure: Exception) = when (failure) {
    is AccessDenied -> failure.message.orEmpty()
    is IOException -> "Conéctate a Internet para consultar o emitir el documento."
    is SupabaseFailure -> when (failure.code) {
        "42501" -> "Tu cuenta o este período no permite la operación solicitada."
        "PT412" -> "Los enlaces públicos aún no están habilitados para este período de QA."
        "40001", "PT409" -> "El documento cambió o tiene un enlace vigente. Actualiza la vista o revoca el enlace."
        "55000" -> "El servidor considera provisional este corte."
        "22023" -> "Revisa el nivel, el corte y la matrícula seleccionados."
        else -> "No se pudo confirmar la operación documental."
    }
    else -> "No se pudo preparar la operación documental."
}
