package com.example.ui.screens

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.ui.components.PrimaryActionButton
import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.AttendanceGroup
import com.example.data.DocumentLink
import com.example.data.DocumentLinkAction
import com.example.data.DocumentParent
import com.example.data.DocumentSelection
import com.example.data.DocumentSnapshot
import com.example.data.DocumentSubject
import com.example.data.DocumentType
import com.example.data.documentCuts
import com.example.data.documentLinkRoot
import com.example.data.documentQaLinks
import com.example.data.documentSubjects
import com.example.data.ecuador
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
    loadRoster: suspend (DocumentType, AttendanceGroup, DocumentSubject?) -> List<Student>,
    loadSnapshot: suspend (DocumentSelection) -> DocumentSnapshot,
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
    var studentPicker by remember { mutableStateOf(false) }
    var choose by remember { mutableStateOf(true) }
    var status by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var snapshot by remember { mutableStateOf<DocumentSnapshot?>(null) }
    var printable by remember { mutableStateOf<PrintableDocument?>(null) }
    var shareDialog by remember { mutableStateOf(false) }
    var pickedFor by remember { mutableStateOf<DocumentSelection?>(null) }
    val selection = if (group != null && cut != null && (!type.roster || students.any { it.id == studentId }))
        DocumentSelection(period, type, group, subject?.id, subject?.code, studentId.takeIf { type.roster }, cut) else null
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
            runCatching { openWhatsapp(context, uri = uri) }.onFailure {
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

    Column(Modifier.fillMaxSize()) {
        if (choose || visible == null) {
            LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Text(data.period?.label.orEmpty(), style = MaterialTheme.typography.labelMedium)
                    if (types.size > 1) InstitutionalChipRow(types, type, { it.label }, {
                        if (!busy) type = it
                    }, keyPrefix = "document_kind")
                }
                if (groupOptions.isEmpty()) {
                    item { Text("No hay grupos autorizados para este documento.") }
                } else if (group != null) {
                    item {
                        Text("Curso y paralelo", style = MaterialTheme.typography.labelMedium)
                        InstitutionalChipRow(groupOptions, group, { it.label }, {
                            if (!busy) groupId = it.key
                        }, keyPrefix = "document_group")
                        if (subject != null) {
                            Text("Asignatura", style = MaterialTheme.typography.labelMedium)
                            InstitutionalChipRow(subjects, subject, { it.name }, {
                                if (!busy) subjectId = it.id
                            }, keyPrefix = "document_subject")
                        }
                    }
                    if (type.roster) item {
                        TextButton(enabled = !busy && students.isNotEmpty(), onClick = { studentPicker = true }) {
                            Text(students.firstOrNull { it.id == studentId }?.fullName ?: "Seleccionar estudiante")
                        }
                        if (rosterLoading) Text("Consultando matrículas…")
                        else if (rosterError != null) {
                            Text(checkNotNull(rosterError))
                            TextButton(onClick = { rosterRevision++ }) { Text("Actualizar nómina") }
                        } else if (students.isEmpty()) Text("No hay matrículas activas.")
                    }
                    item {
                        if (cut != null) InstitutionalChipRow(cuts, cut, { it.label }, {
                            if (!busy) cutIndex = cuts.indexOf(it)
                        }, keyPrefix = "document_cut")
                        else Text("No hay trimestres configurados para este período.")
                    }
                    item {
                        PrimaryActionButton(enabled = selection != null && !busy && !rosterLoading,
                            modifier = Modifier.testTag("document_preview"), onClick = {
                                perform {
                                    printable = null
                                    snapshot = loadSnapshot(checkNotNull(selection))
                                    choose = false
                                }
                            }) { Text(if (busy) "Preparando…" else "Ver documento") }
                    }
                }
                status?.let { item { Text(it) } }
            }
        } else {
            val canLink = documentLinkRoot != null && (visible.selection.type.isLearning ||
                (documentQaLinks && visible.selection.type in setOf(DocumentType.CERTIFICATE, DocumentType.SUBJECT)))
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                TextButton(enabled = !busy, onClick = { choose = true; printable = null }) { Text("Cambiar selección") }
                TextButton(enabled = visible.mayPrint && printable != null && !busy, onClick = {
                    perform { if (revalidate(visible)) printable?.print(context) }
                }) { Text("Imprimir / Guardar PDF") }
                TextButton(enabled = visible.mayPrint && !busy, onClick = {
                    perform {
                        if (revalidate(visible)) {
                            pickedFor = visible.selection
                            filePicker.launch(arrayOf("application/pdf"))
                        }
                    }
                }) { Text("Compartir PDF guardado") }
                if (canLink) TextButton(enabled = visible.mayPrint && !busy, onClick = {
                    perform { if (revalidate(visible)) shareDialog = true }
                }) {
                    Text("Enlace compartido")
                }
            }
            if (!visible.mayPrint) Text("Vista provisional. El corte aún no permite emitir.",
                Modifier.padding(horizontal = 12.dp), style = MaterialTheme.typography.bodySmall)
            status?.let { Text(it, Modifier.padding(horizontal = 12.dp, vertical = 4.dp)) }
            HorizontalDivider()
            key(visible) {
                DocumentPreview(visible, { printable = it }, Modifier.weight(1f).fillMaxWidth())
            }
            if (shareDialog) DocumentLinkDialog(visible, loadParents, operateLink) { shareDialog = false }
        }
    }

    if (studentPicker) {
        StudentDocumentDialog(students, { studentPicker = false }) {
            studentId = it.id
            studentPicker = false
        }
    }
}

@Composable
private fun StudentDocumentDialog(students: List<Student>, dismiss: () -> Unit, choose: (Student) -> Unit) {
    var filter by remember { mutableStateOf("") }
    AlertDialog(onDismissRequest = dismiss, title = { Text("Estudiante") }, text = {
        Column {
            OutlinedTextField(filter, { filter = it }, label = { Text("Buscar estudiante") }, singleLine = true)
            LazyColumn(Modifier.heightIn(max = 320.dp)) {
                items(students.filter { it.fullName.contains(filter.trim(), ignoreCase = true) }, key = Student::id) {
                    TextButton(onClick = { choose(it) }) { Text(it.fullName) }
                }
            }
        }
    }, confirmButton = { TextButton(onClick = dismiss) { Text("Cerrar") } })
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

    AlertDialog(onDismissRequest = { if (!busy) dismiss() }, title = { Text("Enlace del documento") }, text = {
        LazyColumn(Modifier.heightIn(max = 420.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            item {
                if (usePublic) Text("Quien tenga el enlace podrá consultar este documento durante siete días. Envíalo solo a la persona a quien corresponda.")
                else Text("El destinatario deberá iniciar sesión con su cuenta autorizada.")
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
                    Text("Vence ${linkDate(value)}")
                    if (link?.url == null) Text("Para generar otro enlace, revoca primero el vigente.")
                }
                link?.url?.let { url ->
                    TextButton(enabled = !busy, onClick = {
                        runCatching { openWhatsapp(context, text = url) }.onFailure { notice = "No se pudo abrir WhatsApp." }
                    }) { Text("Compartir por WhatsApp") }
                }
                notice?.let { Text(it) }
                if (busy) Text("Comprobando con el servidor…")
            }
        }
    }, dismissButton = { TextButton(enabled = !busy, onClick = dismiss) { Text("Cerrar") } }, confirmButton = {
        Row {
            val available = !busy && (usePublic || chosen != null)
            TextButton(enabled = available && link?.expires == null, onClick = { execute(DocumentLinkAction.CREATE) }) {
                Text("Generar")
            }
            TextButton(enabled = available, onClick = { execute(DocumentLinkAction.REVOKE) }) { Text("Revocar") }
        }
    })
}

private fun openWhatsapp(context: Context, uri: Uri? = null, text: String? = null) {
    val send = Intent(Intent.ACTION_SEND).apply {
        type = if (uri == null) "text/plain" else "application/pdf"
        text?.let { putExtra(Intent.EXTRA_TEXT, it) }
        uri?.let {
            putExtra(Intent.EXTRA_STREAM, it)
            clipData = ClipData.newUri(context.contentResolver, "Documento PDF", it)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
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
