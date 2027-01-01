package com.example.model

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import com.example.ui.theme.SubjectLogicAccent
import com.example.ui.theme.SubjectLogicTint
import com.example.ui.theme.SubjectMathAccent
import com.example.ui.theme.SubjectMathTint
import com.example.ui.theme.SubjectPhysicsAccent
import com.example.ui.theme.SubjectPhysicsTint

/**
 * Arquitectura preparada para evolución futura de roles.
 * En Android todos los usuarios (incluido el Rector con carga docente) acceden
 * exclusivamente a módulos de [TEACHER].
 */
enum class UserRole(val label: String) {
    TEACHER("Docente"),
    RECTOR("Rector")
}

enum class NavTab(val label: String) {
    INICIO("Inicio"),
    HORARIO("Horario"),
    ASISTENCIA("Asistencia"),
    CALIFICACIONES("Calificaciones"),
    MAS("Más")
}

enum class AppScreen {
    LOGIN_DEMO,
    INICIO,
    HORARIO,
    ASISTENCIA,
    CALIFICACIONES,
    ESTUDIANTES,
    DETALLE_NOTAS,
    BOLETINES_PDF,
    CONSULTA_BOLETIN_LOCAL,
    CERTIFICADOS,
    INFORMES_APRENDIZAJE,
    REPORTE_NOTAS,
    HISTORIAL_DOCUMENTAL,
    MAS,
    MIS_ASIGNATURAS,
    MIS_CURSOS,
    PERFIL_DOCENTE,
    CONFIGURACION_PERSONAL,
    ACERCA_DE,
    CENTRO_SINCRONIZACION
}

enum class ScheduleViewMode(val label: String) {
    DAY("Día"),
    WEEK("Semana")
}

enum class AttendanceViewTab(val label: String) {
    REGISTER("Registro"),
    MONTHLY("Mensual"),
    TRIMESTER("Trimestral")
}

enum class Trimester(val shortLabel: String, val fullLabel: String) {
    T1("T1", "Primer Trimestre"),
    T2("T2", "Segundo Trimestre"),
    T3("T3", "Tercer Trimestre")
}

enum class ReportPeriod(val shortLabel: String, val fullLabel: String) {
    T1("T1", "Trimestre 1"),
    T2("T2", "Trimestre 2"),
    T3("T3", "Trimestre 3"),
    ANUAL("Anual", "Resumen Anual")
}

data class SubjectType(
    val fullName: String,
    val shortCode: String,
    val accentColor: Color,
    val softTint: Color
)

/**
 * Cuatro estados académicos oficiales para registro docente + estados informativos de matriz.
 */
enum class PrototypeAttendanceStatus(
    val code: String,
    val label: String,
    val shortLabel: String
) {
    PRESENT("P", "Presente", "Pres."),
    LATE("AT", "Atraso", "Atr."),
    UNJUSTIFIED_ABSENT("FI", "Falta injustificada", "F. Inj."),
    JUSTIFIED_ABSENT("FJ", "Falta justificada", "F. Just.")
}

enum class MatrixCellStatus(val code: String, val label: String) {
    PRESENT("P", "Presente"),
    LATE("AT", "Atraso"),
    UNJUSTIFIED_ABSENT("FI", "Falta injustificada"),
    JUSTIFIED_ABSENT("FJ", "Falta justificada"),
    UNREGISTERED("—", "Sin registrar"),
    UNVERIFIED("?", "Sin fecha verificada"),
    OUT_OF_ENROLLMENT("NV", "Fuera de vigencia")
}

enum class SlotStatus {
    REGISTERED,
    PENDING_CURRENT,
    UPCOMING
}

enum class SyncMode(
    val chipLabel: String,
    val sheetTitle: String,
    val description: String
) {
    SYNCED(
        chipLabel = "Sincronizado",
        sheetTitle = "Sincronizado",
        description = "Los registros pendientes fueron confirmados por el servidor."
    ),
    OFFLINE(
        chipLabel = "Sin conexión",
        sheetTitle = "Sin conexión",
        description = "Consulta los datos descargados y guarda los cambios en el dispositivo."
    ),
    PENDING_CHANGES(
        chipLabel = "Pendientes",
        sheetTitle = "Cambios pendientes",
        description = "Hay operaciones guardadas en el dispositivo pendientes de enviar."
    ),
    SYNCING(
        chipLabel = "Sincronizando",
        sheetTitle = "Sincronizando…",
        description = "Comprobando la sesión y sincronizando los registros."
    ),
    CONFLICT(
        chipLabel = "Conflicto",
        sheetTitle = "Conflicto de datos",
        description = "Existe una diferencia de vigencia horaria o registro que requiere revisión."
    ),
    ERROR(
        chipLabel = "Error sync",
        sheetTitle = "Error de sincronización",
        description = "Hubo un error al comunicar los cambios al servidor."
    )
}

@Immutable
data class SyncOperationLog(
    val id: String,
    val module: String,
    val summary: String,
    val timestampLabel: String,
    val status: SyncOperationStatus
)

enum class SyncOperationStatus(val label: String) {
    PENDING("Pendiente"),
    SYNCED("Sincronizada"),
    CONFLICT("En conflicto")
}

enum class AttendanceApplicability { ACTIVE, OUTSIDE, UNVERIFIED }

@Immutable
data class Student(
    val id: String,
    val fullName: String,
    val enrolled: Boolean = true,
    val attendanceApplicability: AttendanceApplicability? = null,
)

@Immutable
data class CourseGroup(
    val id: String,
    val displayName: String,
    val shortCode: String,
    val level: String,
    val students: List<Student>
)

@Immutable
data class TeachingAssignment(
    val id: String,
    val subject: SubjectType,
    val courseId: String,
    val courseDisplayName: String,
    val courseShortCode: String,
    val room: String,
    val weeklyHours: Int,
    val gridCode: String
)

@Immutable
data class PeriodDefinition(
    val number: Int,
    val label: String,
    val startTime: String,
    val endTime: String
)

@Immutable
data class SchedulePause(
    val name: String,
    val startMinute: Int,
    val endMinute: Int
)

@Immutable
data class ScheduleSlot(
    val weekId: String,
    val dayIndex: Int,
    val periodNumber: Int,
    val assignment: TeachingAssignment?,
    val isCurrentSession: Boolean = false,
    val date: String = "",
    val blockId: String? = null,
    val enabled: Boolean = false,
    val periodDefinition: PeriodDefinition? = null,
    val trimesterNumber: Int? = null,
    val ownClass: Boolean = true,
    val tutorClass: Boolean = false,
    val teacherName: String = "",
    val shiftId: String = "",
    val shiftName: String = "",
    val startMinute: Int = 0,
    val pauses: List<SchedulePause> = emptyList(),
    val suspended: Boolean = false,
    val exceptionReason: String? = null,
    val sessionId: String? = null,
    val officialHasMarks: Boolean = false,
    val attendanceBlockReason: String? = null,
) {
    val sessionKey: String
        get() = if (blockId != null) "$blockId/$date" else "${weekId}_d${dayIndex}_p${periodNumber}"
}

@Immutable
data class AttendanceRecord(
    val sessionKey: String,
    val statuses: Map<String, PrototypeAttendanceStatus>,
    val notes: Map<String, String> = emptyMap(),
    val savedAtLabel: String = "Hoy",
    val trimester: Trimester = Trimester.T1
) {
    val totalCount: Int get() = statuses.size
    val presentCount: Int get() = statuses.values.count { it == PrototypeAttendanceStatus.PRESENT }
    val lateCount: Int get() = statuses.values.count { it == PrototypeAttendanceStatus.LATE }
    val unjustifiedCount: Int get() = statuses.values.count { it == PrototypeAttendanceStatus.UNJUSTIFIED_ABSENT }
    val justifiedCount: Int get() = statuses.values.count { it == PrototypeAttendanceStatus.JUSTIFIED_ABSENT }
    val absentCount: Int get() = unjustifiedCount + justifiedCount
}

@Immutable
data class DayHeaderInfo(
    val dayIndex: Int,
    val shortName: String,
    val dayNumber: String,
    val fullName: String
)

@Immutable
data class WeekOption(
    val id: String,
    val rangeLabel: String,
    val days: List<DayHeaderInfo>,
    val isCurrentWeek: Boolean = false,
    val isHolidayWeek: Boolean = false,
    val holidayTitle: String = "",
    val holidayDescription: String = ""
)

@Immutable
data class TeacherProfile(
    val fullName: String,
    val initials: String,
    val emailDemo: String,
    val role: UserRole,
    val shift: String,
    val institution: String,
    val amie: String,
    val location: String,
    val totalClassHours: Int,
    val totalFreeHours: Int,
    val schoolDaysPerYear: Int
)

@Immutable
data class PersonalPreferences(
    val compactTables: Boolean = false,
    val showDecimals: Boolean = true,
    val confirmBeforeExit: Boolean = true,
    val largeLabels: Boolean = false
)

@Immutable
data class PlaceholderModuleInfo(
    val key: String,
    val title: String,
    val subtitle: String,
    val sectionOrigin: NavTab,
    val description: String
)

@Immutable
data class AcademicUiState(
    val currentScreen: AppScreen = AppScreen.INICIO,
    val activeNavTab: NavTab = NavTab.INICIO,
    val navBackStack: List<Pair<AppScreen, NavTab>> = emptyList(),
    val isDocumentsExpanded: Boolean = true,
    val hasLoadedLocalOutbox: Boolean = false,
    val schoolYear: String = "",
    val isPeriodLoading: Boolean = false,
    val selectedWeekIndex: Int = 1,
    val selectedDayIndex: Int = 0,
    val scheduleViewMode: ScheduleViewMode = ScheduleViewMode.DAY,
    val hasInitializedViewModeForWidth: Boolean = false,
    val isScheduleLoading: Boolean = false,
    val syncMode: SyncMode = SyncMode.SYNCED,
    val lastSyncLabel: String = "Sin actualización",
    val pendingOfflineQueueCount: Int = 0,
    val syncOperations: List<SyncOperationLog> = emptyList(),
    // Asistencia
    val absenceGroup: String? = null,
    val attendanceByJourney: Boolean = false,
    val attendanceDate: java.time.LocalDate? = null,
    val attendanceCourseId: String? = null,
    val attendanceLookupError: String? = null,
    val attendanceViewTab: AttendanceViewTab = AttendanceViewTab.REGISTER,
    val attendanceOpenedFromSchedule: Boolean = false,
    val attendanceTrimester: Trimester = Trimester.T1,
    val attendanceDateLabel: String = "",
    val attendanceSearchQuery: String = "",
    val savedAttendance: Map<String, AttendanceRecord> = emptyMap(),
    val activeAttendanceSlot: ScheduleSlot? = null,
    val attendanceDraft: Map<String, PrototypeAttendanceStatus> = emptyMap(),
    val attendanceNotesDraft: Map<String, String> = emptyMap(),
    // Calificaciones
    val selectedGradeAssignmentId: String = "",
    val selectedGradeTrimester: Trimester = Trimester.T1,
    val showAnnualGradeSummary: Boolean = false,
    val gradeNotice: String? = null,
    val annualGradeError: String? = null,
    val selectedGradeProfile: GradebookProfileType = GradebookProfileType.QUANTITATIVE,
    val gradeColumnsByKey: Map<String, List<GradeColumn>> = emptyMap(),
    val savedNumericGrades: Map<String, Map<String, Double?>> = emptyMap(), // notebookKey -> (studentId|colId -> score)
    val draftNumericGrades: Map<String, Map<String, Double?>> = emptyMap(),
    val savedQualitativeEntries: Map<String, Map<String, QualitativeEntry>> = emptyMap(),
    val draftQualitativeEntries: Map<String, Map<String, QualitativeEntry>> = emptyMap(),
    val hasUnsavedGradeChanges: Boolean = false,
    // Estudiantes
    val selectedCourseFilterId: String = "",
    val studentSearchQuery: String = "",
    val selectedStudentId: String? = null,
    // Detalle de notas & Documentos
    val detailAssignmentId: String = "",
    val detailTrimester: Trimester = Trimester.T1,
    val detailStudentId: String? = null,
    val studentDocumentCourseId: String? = null,
    val shareLinkState: ShareLinkState = ShareLinkState(),
    val selectedReportType: ReportType = ReportType.ASISTENCIA_TRIMESTRAL,
    val selectedReportPeriod: ReportPeriod = ReportPeriod.T1,
    val documentHistory: List<GeneratedDocumentRecord> = emptyList(),
    val historySearchQuery: String = "",
    val historyFilter: HistoryFilter = HistoryFilter.ALL,
    // Cuenta y hojas modales
    val personalPreferences: PersonalPreferences = PersonalPreferences(),
    val selectedDetailSlot: ScheduleSlot? = null,
    val showDetailSheet: Boolean = false,
    val showSyncSheet: Boolean = false,
    val showProfileSheet: Boolean = false,
    val showWorkloadSheet: Boolean = false,
    val showStudentsSheet: Boolean = false,
    val studentsSheetAttendanceSlot: ScheduleSlot? = null,
    val showUnsavedGradesDialog: Boolean = false,
    val pendingNavTarget: Pair<AppScreen, NavTab>? = null,
    val snackbarMessage: String? = null
)
