package com.example.data

import androidx.compose.runtime.staticCompositionLocalOf
import com.example.data.remote.objects
import com.example.data.remote.text
import com.example.model.*
import com.example.ui.theme.SubjectMathAccent
import com.example.ui.theme.SubjectMathTint
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.TemporalAdjusters
import java.util.Locale
import org.json.JSONObject

private val ecuador = ZoneId.of("America/Guayaquil")
private val spanish = Locale.forLanguageTag("es-EC")
private val dayFormat = DateTimeFormatter.ofPattern("EEE d MMM yyyy", spanish)
fun todayInEcuador(): LocalDate = LocalDate.now(ecuador)
internal fun humanDate(date: String): String = LocalDate.parse(date).format(dayFormat).replaceFirstChar { it.titlecase(spanish) }
internal fun trimesterFor(number: Int?): Trimester = Trimester.entries.getOrNull((number ?: 1) - 1) ?: Trimester.T1
internal val LocalAcademicData = staticCompositionLocalOf<AcademicData> { error("Falta el contexto docente.") }

internal class AcademicData(val raw: JSONObject, val offline: Boolean = false) {
    private val identity = raw.getJSONObject("identity")
    val owner = identity.getString("owner")
    private val institution = raw.optJSONObject("institution") ?: JSONObject()
    val period = raw.optJSONObject("period")?.let(AcademicPeriod::from)
    val availablePeriods = raw.rows("periods").map(AcademicPeriod::from).ifEmpty { listOfNotNull(period) }
    val periodId = period?.id
    val schoolYear = period?.schoolYear.orEmpty()
    val updatedAt = raw.getLong("updated")
    private val today = todayInEcuador()
    private val activeMonday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
    private val start = raw.text("firstWeek")?.let(LocalDate::parse) ?: activeMonday
    private val assignmentRows = raw.rows("assignments")
    private val classes = raw.rows("classes")
    private val trimesters = raw.rows("terms")
    private val termsById = trimesters.associateBy { it.getString("id_trimestre") }
    private val roster = raw.optJSONObject("rosters") ?: JSONObject()
    private val stored = raw.optJSONObject("attendance") ?: JSONObject()
    private val sheets = raw.optJSONObject("sheets") ?: JSONObject()
    private val pendingSlots get() = slots.filter { it.date == today.toString() && it.enabled &&
        it.periodDefinition?.startTime?.let { start -> LocalTime.parse(start) <= LocalTime.now(ecuador) } == true &&
        attendance[it.sessionKey]?.statuses.isNullOrEmpty() }
    val pendingToday get() = pendingSlots.size
    val dayClasses get() = slots.filter { it.date == today.toString() }

    val gradeAssignments = assignmentRows.map { a ->
        val course = a.getJSONObject("curso")
        val parallel = a.getJSONObject("paralelo")
        val subject = a.getJSONObject("materia")
        val id = a.getString("id_asignacion")
        val name = subject.getString("nombre")
        val code = subject.text("codigo")?.takeIf(String::isNotBlank) ?: name.take(3)
        val label = "${course.getString("nombre")} ${parallel.getString("nombre")}"
        val weeklyHours = classes.count { it.belongsTo(a) && LocalDate.parse(it.getString("fecha")) in activeMonday..activeMonday.plusDays(6) }
        TeachingAssignment(id, SubjectType(name, code, SubjectMathAccent, SubjectMathTint), a.group(), label,
            label, "", weeklyHours, code)
    }
    val assignments = gradeAssignments.filter { groupContext(it.id)?.optBoolean("solo_cuaderno") != true }
    private val assignmentsById = assignments.associateBy(TeachingAssignment::id)

    val courses = assignments.distinctBy(TeachingAssignment::courseId).map { a ->
        val group = assignmentRows.first { it.getString("id_asignacion") == a.id }
        CourseGroup(a.courseId, a.courseDisplayName, a.courseShortCode, group.getJSONObject("curso").getString("nivel"),
            assignments.filter { it.courseId == a.courseId }.flatMap { roster.rows(it.id) }
                .distinctBy { it.getString("id") }.map { Student(it.getString("id"), it.getString("nombre"), inForce(it, today.toString())) }
                .sortedBy(Student::fullName))
    }
    val coursesById = courses.associateBy(CourseGroup::id)

    val weeks = List(4) { offset ->
        val monday = start.plusWeeks(offset.toLong())
        val ends = monday.plusDays(4)
        val short = DateTimeFormatter.ofPattern("d MMM", spanish)
        WeekOption(monday.toString(), "${monday.format(short)} – ${ends.format(short)}", List(5) { index ->
            val day = monday.plusDays(index.toLong())
            DayHeaderInfo(index, day.format(DateTimeFormatter.ofPattern("EEE", spanish)).replaceFirstChar { it.titlecase(spanish) },
                day.dayOfMonth.toString(), day.format(DateTimeFormatter.ofPattern("EEEE", spanish)).replaceFirstChar { it.titlecase(spanish) })
        }, monday == activeMonday)
    }
    val todayWeekIndex = weeks.indexOfFirst(WeekOption::isCurrentWeek).coerceAtLeast(0)
    val todayDayIndex = (today.dayOfWeek.value - 1).coerceIn(0, 4)

    private val slots = classes.mapNotNull { row ->
        val a = assignmentRows.singleOrNull { !it.optBoolean("solo_cuaderno") && row.belongsTo(it) } ?: return@mapNotNull null
        val date = LocalDate.parse(row.getString("fecha"))
        val day = date.dayOfWeek.value - 1
        if (day !in 0..4) return@mapNotNull null
        val starts = row.getInt("inicio")
        val ends = row.getInt("fin")
        val ordinal = row.getInt("ordinal")
        val now = LocalTime.now(ecuador).let { it.hour * 60 + it.minute }
        ScheduleSlot(date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString(),
            day, ordinal, assignmentsById.getValue(a.getString("id_asignacion")),
            date == today && now in starts until ends && !row.optBoolean("suspendida"),
            date.toString(), row.getString("bloque_id"), row.getBoolean("habilitada") && date <= today,
            PeriodDefinition(ordinal, "Hora $ordinal", time(starts), time(ends)),
            row.text("trimestre_id")?.let(termsById::get)?.optInt("numero"))
    }.sortedWith(compareBy(ScheduleSlot::date, ScheduleSlot::periodNumber))
    val scheduleSlotsByWeek = slots.groupBy(ScheduleSlot::weekId)
    val periods = slots.mapNotNull(ScheduleSlot::periodDefinition).distinctBy(PeriodDefinition::number).sortedBy(PeriodDefinition::number)
    val recess: RecessDefinition? = classes.firstOrNull { !it.optBoolean("suspendida") && it.rows("pausas").isNotEmpty() }
        ?.rows("pausas")?.firstOrNull { it.text("tipo") == "recreo" }?.let { pause ->
            val first = pause.getInt("inicio")
            val last = pause.getInt("fin")
            val after = periods.filter { it.endTime <= time(first) }.maxOfOrNull(PeriodDefinition::number) ?: return@let null
            RecessDefinition(after, time(first), time(last), last - first)
        }

    private val sessions = assignments.associate { it.id to stored.rows(it.id) }
    val attendance: Map<String, AttendanceRecord> = slots.mapNotNull { slot ->
        val assignment = slot.assignment ?: return@mapNotNull null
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

    fun periodByNumber(number: Int) = periods.firstOrNull { it.number == number } ?: PeriodDefinition(number, "Hora $number", "", "")
    fun studentsForCourse(courseId: String) = coursesById[courseId]?.students.orEmpty()
    fun studentsForSlot(slot: ScheduleSlot): List<Student> = roster.rows(slot.assignment?.id.orEmpty()).map {
        val status = applicability(it, slot.date)
        Student(it.getString("id"), it.getString("nombre"), status == AttendanceApplicability.ACTIVE && it.optBoolean("editable"), status)
    }
    fun attendanceSlots(assignment: String) = slots.filter { it.assignment?.id == assignment && it.date <= today.toString() }.asReversed()
    fun slotForAssignment(assignment: String) = slots.lastOrNull { it.assignment?.id == assignment && it.enabled }
    fun session(slot: ScheduleSlot): JSONObject? = sessions[slot.assignment?.id]?.singleOrNull {
        it.getString("fecha") == slot.date && it.getInt("hora") == slot.periodNumber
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
    fun groupContext(assignment: String) = assignmentRows.firstOrNull { it.text("id_asignacion") == assignment }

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
    private fun time(minutes: Int) = LocalTime.of(minutes / 60, minutes % 60).toString()
}

internal fun JSONObject.rows(key: String): List<JSONObject> = optJSONArray(key)?.objects().orEmpty()
