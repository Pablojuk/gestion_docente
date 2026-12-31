package com.example.data

import androidx.compose.runtime.staticCompositionLocalOf
import com.example.data.remote.objects
import com.example.data.remote.text
import com.example.model.*
import com.example.ui.theme.SubjectMathAccent
import com.example.ui.theme.SubjectMathTint
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.Clock
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.TemporalAdjusters
import java.util.Locale
import org.json.JSONObject

internal val ecuador = ZoneId.of("America/Guayaquil")
private val spanish = Locale.forLanguageTag("es-EC")
private val dayFormat = DateTimeFormatter.ofPattern("EEE d MMM yyyy", spanish)
fun todayInEcuador(): LocalDate = LocalDate.now(ecuador)
internal fun scheduleTime(minutes: Int) = "%02d:%02d".format(Locale.ROOT, minutes / 60, minutes % 60)
internal fun LocalDate.monday() = with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

internal fun humanDate(date: String): String = LocalDate.parse(date).format(dayFormat).replaceFirstChar { it.titlecase(spanish) }
internal fun trimesterFor(number: Int?): Trimester = Trimester.entries.getOrNull((number ?: 1) - 1) ?: Trimester.T1
internal val LocalAcademicData = staticCompositionLocalOf<AcademicData> { error("Falta el contexto docente.") }

internal class AcademicData(
    val raw: JSONObject,
    val offline: Boolean = false,
    private val clock: Clock = Clock.system(ecuador),
) {
    private val identity = raw.getJSONObject("identity")
    val owner = identity.getString("owner")
    private val institution = raw.optJSONObject("institution") ?: JSONObject()
    val period = raw.optJSONObject("period")?.let(AcademicPeriod::from)
    val availablePeriods = raw.rows("periods").map(AcademicPeriod::from).ifEmpty { listOfNotNull(period) }
    fun selectablePeriods() = availablePeriods.selectablePeriods(
        includeAttendanceQa = identity.text("teacher") == "qa-android-asistencia",
    )
    val periodId = period?.id
    val schoolYear = period?.schoolYear.orEmpty()
    val updatedAt = raw.getLong("updated")
    val firstDate: LocalDate? = raw.optJSONObject("period")?.text("fecha_inicio")?.let(LocalDate::parse)
    val lastDate: LocalDate? = raw.optJSONObject("period")?.text("fecha_fin")?.let(LocalDate::parse)
    private val today = LocalDate.now(clock)
    private val activeMonday = today.monday()
    val scheduleStart = raw.text("firstWeek")?.let(LocalDate::parse) ?: activeMonday
    private val assignmentRows = raw.rows("assignments")
    private val assignmentRowsById = assignmentRows.associateBy { it.getString("id_asignacion") }
    private val classes = raw.rows("classes")
    private val classesByDate = classes.groupBy { LocalDate.parse(it.getString("fecha")) }
    private val weeklyOwn = classesByDate.filterKeys { it in activeMonday..activeMonday.plusDays(6) }
        .values.flatten().filterNot { it.optBoolean("suspendida") }
    private val weeklyHoursByAssignment = weeklyOwn.filter { it.optBoolean("propia") }
        .groupingBy { it.text("asignacion_id") }.eachCount()
    private val weeklyLegacyClasses = weeklyOwn.filterNot { it.has("propia") }
    private val trimesters = raw.rows("terms")
    private val termsById = trimesters.associateBy { it.getString("id_trimestre") }
    private val roster = raw.optJSONObject("rosters") ?: JSONObject()
    private val stored = raw.optJSONObject("attendance") ?: JSONObject()
    private val sheets = raw.optJSONObject("sheets") ?: JSONObject()
    val notebookColumns by lazy { gradeColumns() }
    val notebookGrades by lazy { gradeValues() }
    private val pendingSlots get() = slots.filter { it.date == today.toString() && it.enabled &&
        it.periodDefinition?.startTime?.let { start -> LocalTime.parse(start) <= LocalTime.now(ecuador) } == true &&
        attendance[it.sessionKey]?.statuses.isNullOrEmpty() }
    val pendingToday get() = pendingSlots.size
    val dayClasses get() = slots.filter { it.ownClass && it.date == today.toString() }

    val gradeAssignments = assignmentRows.map { a ->
        val course = a.getJSONObject("curso")
        val parallel = a.getJSONObject("paralelo")
        val subject = a.getJSONObject("materia")
        val id = a.getString("id_asignacion")
        val name = subject.getString("nombre")
        val code = subject.text("codigo")?.takeIf(String::isNotBlank) ?: name.take(3)
        val label = "${course.getString("nombre")} ${parallel.getString("nombre")}"
        val weeklyHours = weeklyHoursByAssignment.getOrDefault(id, 0) + weeklyLegacyClasses.count { it.belongsTo(a) }
        TeachingAssignment(id, SubjectType(name, code, SubjectMathAccent, SubjectMathTint), a.group(), label,
            label, "", weeklyHours, code)
    }
    val gradeAssignmentsByCourse = gradeAssignments.groupBy(TeachingAssignment::courseId)
    val assignments = gradeAssignments.filter { groupContext(it.id)?.optBoolean("solo_cuaderno") != true }
    private val assignmentsById = assignments.associateBy(TeachingAssignment::id)

    val courses = assignments.distinctBy(TeachingAssignment::courseId).map { a ->
        val group = assignmentRowsById.getValue(a.id)
        CourseGroup(a.courseId, a.courseDisplayName, a.courseShortCode, group.getJSONObject("curso").getString("nivel"),
            assignments.filter { it.courseId == a.courseId }.flatMap { roster.rows(it.id) }
                .distinctBy { it.getString("id") }.map { Student(it.getString("id"), it.getString("nombre"), inForce(it, today.toString())) }
                .sortedBy(Student::fullName))
    }
    val coursesById = courses.associateBy(CourseGroup::id)

    val weeks = List(4) { offset ->
        val monday = scheduleStart.plusWeeks(offset.toLong())
        val weekend = classesByDate.keys.asSequence()
            .filter { it in monday..monday.plusDays(6) }.maxOfOrNull { it.dayOfWeek.value } ?: 5
        val count = maxOf(weekend, 5)
        val ends = monday.plusDays((count - 1).toLong())
        val short = DateTimeFormatter.ofPattern("d MMM", spanish)
        WeekOption(monday.toString(), "${monday.format(short)} – ${ends.format(short)}", List(count) { index ->
            val day = monday.plusDays(index.toLong())
            DayHeaderInfo(index, day.format(DateTimeFormatter.ofPattern("EEE", spanish)).replaceFirstChar { it.titlecase(spanish) },
                day.dayOfMonth.toString(), day.format(DateTimeFormatter.ofPattern("EEEE", spanish)).replaceFirstChar { it.titlecase(spanish) })
        }, monday == activeMonday)
    }
    private val academicMonday = when {
        firstDate != null && today < firstDate -> firstDate.monday()
        lastDate != null && today > lastDate -> lastDate.monday()
        else -> activeMonday
    }
    val todayWeekIndex = weeks.indexOfFirst { it.id == academicMonday.toString() }.takeIf { it >= 0 } ?: 2
    val referenceWeek = academicMonday
    fun includesAcademicWeek(week: LocalDate) =
        (firstDate == null || week.plusDays(6) >= firstDate) && (lastDate == null || week <= lastDate)
    val todayDayIndex = (today.dayOfWeek.value - 1).coerceAtMost(weeks[todayWeekIndex].days.lastIndex)

    private val slots = classes.mapNotNull { row ->
        // Las instantáneas A3/A4 carecen de identidad por bloque. Se conservan para consulta.
        val authoritative = row.has("propia") && row.has("asignacion_id")
        val own = if (authoritative && row.optBoolean("propia"))
            assignmentsById[row.getString("asignacion_id")] else null
        val tutor = authoritative && row.optBoolean("tutoria")
        val courseLabel = listOfNotNull(row.text("curso_nombre"), row.text("paralelo_nombre")).joinToString(" ")
        val subject = row.text("asignatura_nombre") ?: "Clase"
        val assignment = own ?: if (authoritative) {
            if (!tutor) return@mapNotNull null
            TeachingAssignment(row.getString("asignacion_id"), SubjectType(subject, subject.take(3), SubjectMathAccent, SubjectMathTint),
                row.group(), courseLabel, courseLabel, "", 0, subject.take(3))
        } else assignments.singleOrNull { row.belongsTo(groupContext(it.id) ?: return@singleOrNull false) }
            ?: return@mapNotNull null
        val date = LocalDate.parse(row.getString("fecha"))
        val day = date.dayOfWeek.value - 1
        val starts = row.getInt("inicio")
        val ends = row.getInt("fin")
        val ordinal = row.getInt("ordinal")
        val suspended = row.optBoolean("suspendida")
        val now = LocalTime.now(clock).let { it.hour * 60 + it.minute }
        val trimester = row.text("trimestre_id")?.let(termsById::get)?.optInt("numero")
        val sessionId = row.text("sesion_id")
        val blockReason = when {
            own == null -> "Solo el docente asignado puede registrar asistencia de esta clase."
            suspended -> "Clase suspendida${row.text("motivo")?.let { ": $it" }.orEmpty()}."
            firstDate?.let { date < it } == true -> "El período todavía no ha empezado."
            lastDate?.let { date > it } == true -> "La fecha es posterior al cierre del período."
            date > today -> "Fecha futura. El registro todavía no está habilitado."
            date == today && now < starts -> "Aún no ha comenzado la clase en hora de Ecuador."
            period?.admitsChanges != true -> "El período lectivo solo admite consulta."
            trimester == null -> "La fecha de clase no pertenece a un trimestre habilitado."
            !row.optBoolean("habilitada") -> "El horario o la asignación no habilita el registro de esta clase."
            sessionId == null -> "Rectorado debe habilitar la sesión de asistencia de esta clase."
            else -> null
        }
        ScheduleSlot(
            weekId = date.monday().toString(), dayIndex = day, periodNumber = ordinal, assignment = assignment,
            isCurrentSession = date == today && now in starts until ends && !suspended,
            date = date.toString(), blockId = row.getString("bloque_id"),
            enabled = blockReason == null,
            periodDefinition = PeriodDefinition(ordinal, "Hora $ordinal", scheduleTime(starts), scheduleTime(ends)),
            trimesterNumber = trimester,
            ownClass = own != null || !authoritative, tutorClass = tutor, teacherName = row.text("docente_nombre").orEmpty(),
            shiftId = row.text("jornada_id").orEmpty(), shiftName = row.text("jornada_nombre").orEmpty(), startMinute = starts,
            pauses = if (suspended) emptyList() else row.rows("pausas").map {
                SchedulePause(it.text("nombre") ?: "Pausa", it.getInt("inicio"), it.getInt("fin"))
            },
            suspended = suspended, exceptionReason = row.text("motivo"), sessionId = sessionId,
            officialHasMarks = row.text("estado_asistencia") == "con_marcas",
            attendanceBlockReason = blockReason,
        )
    }.sortedWith(compareBy(ScheduleSlot::date, ScheduleSlot::startMinute, ScheduleSlot::blockId))
    val scheduleSlotsByWeek = slots.groupBy(ScheduleSlot::weekId)
    fun slot(key: String) = slots.firstOrNull { it.sessionKey == key }

    val attendanceGroups: List<AttendanceGroup> = buildMap<String, AttendanceGroup> {
        assignments.forEach { assignment ->
            val group = groupContext(assignment.id) ?: return@forEach
            putIfAbsent(assignment.courseId, AttendanceGroup(group.getString("curso_id"),
                group.getString("paralelo_id"), assignment.courseDisplayName, false))
        }
        raw.rows("attendanceTutors").forEach { row ->
            put(row.group(), AttendanceGroup(row.getString("curso_id"), row.getString("paralelo_id"),
                "${row.getString("curso_nombre")} ${row.getString("paralelo_nombre")}", true))
        }
    }.values.sortedBy(AttendanceGroup::label)

    fun ownAttendanceRoster(group: AttendanceGroup, date: LocalDate): List<Student> =
        assignments.filter { it.courseId == group.key }.flatMap { roster.rows(it.id) }.distinctBy { it.getString("id") }
            .filter { it.optBoolean("editable") && inForce(it, date.toString()) }
            .map { Student(it.getString("id"), it.getString("nombre")) }.sortedBy(Student::fullName)

    private val sessions = assignments.associate { it.id to stored.rows(it.id) }
    val attendance: Map<String, AttendanceRecord> = slots.mapNotNull { slot ->
        val row = session(slot) ?: return@mapNotNull null
        val marks = row.rows("marcas_asistencia")
        slot.sessionKey to AttendanceRecord(slot.sessionKey,
            marks.mapNotNull { mark -> PrototypeAttendanceStatus.entries.find { it.code == mark.text("estado") }
                ?.let { mark.getString("matricula_id") to it } }.toMap(),
            marks.associate { it.getString("matricula_id") to it.optString("observacion") },
            savedAtLabel = humanDate(slot.date), trimester = trimesterFor(row.text("trimestre_id")?.let(termsById::get)?.optInt("numero")))
    }.toMap()
    val currentPendingSlot = pendingSlots.firstOrNull() ?: dayClasses.firstOrNull { it.isCurrentSession }
        ?: slots.lastOrNull { it.enabled && it.date <= today.toString() }
    val teacherProfile: TeacherProfile = TeacherProfile(identity.getString("name"),
        identity.getString("name").split(' ').filter(String::isNotBlank).take(2).joinToString("") { it.take(1) }.uppercase(spanish),
        identity.getString("email"), UserRole.TEACHER, institution.optString("jornada"), institution.optString("nombre"),
        institution.optString("codigo_amie"), listOf("parroquia", "canton", "provincia").mapNotNull(institution::text).joinToString(", "),
        assignments.sumOf(TeachingAssignment::weeklyHours), 0, 0)

    fun periodByNumber(number: Int) = PeriodDefinition(number, "Hora $number", "", "")
    fun studentsForCourse(courseId: String) = coursesById[courseId]?.students.orEmpty()
    fun studentsForSlot(slot: ScheduleSlot): List<Student> = roster.rows(slot.assignment?.id.orEmpty()).map {
        val status = applicability(it, slot.date)
        Student(it.getString("id"), it.getString("nombre"), status == AttendanceApplicability.ACTIVE && it.optBoolean("editable"), status)
    }
    fun attendanceClasses(date: LocalDate, course: String? = null) = slots.filter {
        it.ownClass && it.date == date.toString() && (course == null || it.assignment?.courseId == course)
    }

    fun attendanceDateNotice(date: LocalDate, forJourney: Boolean = false): String? = when {
        period == null -> "Selecciona un período lectivo."
        firstDate?.let { date < it } == true -> "El período ${period.schoolYear} empieza el ${humanDate(firstDate.toString())}."
        lastDate?.let { date > it } == true -> "La fecha es posterior al cierre del período ${period.schoolYear}."
        forJourney && date > LocalDate.now(clock) -> "La fecha es futura. Solo se puede registrar asistencia hasta hoy, hora de Ecuador."
        forJourney && !period.admitsChanges -> "Este período solo admite consulta de asistencia por clase."
        forJourney && trimesters.none { term ->
            val start = term.text("fecha_inicio")?.let(LocalDate::parse)
            val end = term.text("fecha_fin")?.let(LocalDate::parse)
            start != null && end != null && date in start..end
        } -> "La fecha no pertenece a un trimestre habilitado."
        else -> null
    }
    fun session(slot: ScheduleSlot): JSONObject? = sessions[slot.assignment?.id]?.singleOrNull {
        if (raw.optBoolean("scopedAgenda")) slot.sessionId != null && it.text("id") == slot.sessionId
        else if (slot.sessionId != null) it.text("id") == slot.sessionId
        else it.getString("fecha") == slot.date && it.getInt("hora") == slot.periodNumber
    }
    fun sessions(assignment: String, term: Trimester): List<JSONObject> = sessions[assignment].orEmpty()
        .filter { it.text("trimestre_id")?.let(termsById::get)?.optInt("numero") == term.ordinal + 1 }
    data class AttendanceMatrix(val labels: List<String>, val rows: Map<String, List<MatrixCellStatus>>, val confirmed: Int)

    fun matrix(assignment: String, term: Trimester, month: String? = null): AttendanceMatrix {
        val records = sessions(assignment, term).filter { month == null || it.getString("fecha").startsWith(month) }
        val labels = records.map { "${it.getString("fecha").substring(8)} · H${it.getInt("hora")}" }
        val marks = records.map { it.rows("marcas_asistencia").associateBy { mark -> mark.getString("matricula_id") } }
        val students = roster.rows(assignment).associate { student ->
            val id = student.getString("id")
            id to records.mapIndexed { index, session ->
                val date = session.getString("fecha")
                val status = applicability(student, date)
                val mark = marks[index][id]?.text("estado")?.let { code -> MatrixCellStatus.entries.firstOrNull { it.code == code } }
                when {
                    status == AttendanceApplicability.OUTSIDE -> MatrixCellStatus.OUT_OF_ENROLLMENT
                    mark != null -> mark
                    status == AttendanceApplicability.UNVERIFIED -> MatrixCellStatus.UNVERIFIED
                    date <= today.toString() -> MatrixCellStatus.PRESENT
                    else -> MatrixCellStatus.UNREGISTERED
                }
            }
        }
        return AttendanceMatrix(labels, students, marks.count { it.isNotEmpty() })
    }

    fun sheet(assignment: String, trimester: Trimester): JSONObject? = sheets.rows(assignment).singleOrNull {
        it.text("trimestre_id") == termId(trimester)
    }
    fun history(): List<GeneratedDocumentRecord> = raw.rows("history").map { row ->
        val name = row.getString("documento")
        GeneratedDocumentRecord(row.getString("id"), name, "Boletín", false, row.getString("creado_en").take(10),
            "", schoolYear, row.getString("accion").uppercase(spanish), "")
    }

    fun termId(trimester: Trimester) = trimesters.singleOrNull { it.optInt("numero") == trimester.ordinal + 1 }?.text("id_trimestre")
    fun termFor(date: String): Trimester = trimesterFor(trimesters.singleOrNull {
        val first = it.text("fecha_inicio") ?: return@singleOrNull false
        val last = it.text("fecha_fin") ?: return@singleOrNull false
        date in first..last
    }?.optInt("numero"))
    fun groupContext(assignment: String) = assignmentRowsById[assignment]
    private fun JSONObject.belongsTo(a: JSONObject) = listOf("curso_id", "paralelo_id", "asignatura_id").all { text(it) == a.text(it) }
    private fun JSONObject.group() = "${getString("curso_id")}/${getString("paralelo_id")}"
    private fun inForce(row: JSONObject, date: String) = applicability(row, date) == AttendanceApplicability.ACTIVE

    private fun applicability(row: JSONObject, date: String): AttendanceApplicability {
        val periods = row.rows("vigencias")
        if (periods.any {
                val start = it.text("desde")
                val end = it.text("hasta")
                start != null && start <= date && (end == null || date < end)
            }) return AttendanceApplicability.ACTIVE
        if (periods.isEmpty() || periods.any {
                val end = it.text("hasta")
                it.text("desde") == null && end != null && date < end
            }) return AttendanceApplicability.UNVERIFIED
        return AttendanceApplicability.OUTSIDE
    }
}

internal fun JSONObject.rows(key: String): List<JSONObject> = optJSONArray(key)?.objects().orEmpty()
