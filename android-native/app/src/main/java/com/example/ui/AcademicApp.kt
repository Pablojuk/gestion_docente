package com.example.ui

import android.view.ViewTreeObserver
import com.example.update.AppUpdates
import com.example.update.UpdateUi
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import com.example.ui.components.InstitutionalDialog
import com.example.ui.components.PrimaryActionButton
import com.example.R
import com.example.data.AcademicPeriod
import com.example.data.LocalAcademicData
import com.example.data.todayInEcuador
import com.example.model.AppScreen
import com.example.model.NavTab
import com.example.ui.components.AcademicTopBar
import com.example.ui.components.CourseStudentsSheet
import com.example.ui.components.InstitutionalSegmentedControl
import com.example.ui.components.InstitutionalField
import com.example.ui.components.AcademicSyncSheet
import com.example.ui.components.TeacherProfileSheet
import com.example.ui.components.WorkloadSummarySheet
import com.example.ui.screens.AcercaDeScreen
import com.example.ui.screens.AsistenciaScreen
import com.example.ui.screens.AttendanceDateSelector
import com.example.ui.screens.AttendanceNotice
import com.example.ui.screens.AusenciaJornadaScreen
import com.example.ui.screens.BoletinesScreen
import com.example.ui.screens.DocumentosScreen
import com.example.data.DocumentType
import com.example.ui.screens.CalificacionesScreen
import com.example.ui.screens.CentroSincronizacionScreen
import com.example.ui.screens.ClassDetailSheet
import com.example.ui.screens.ConfiguracionPersonalScreen
import com.example.ui.screens.DetalleNotasScreen
import com.example.ui.screens.EstudiantesScreen
import com.example.ui.screens.HistorialScreen
import com.example.ui.screens.HorarioScreen
import com.example.ui.screens.InicioScreen
import com.example.ui.screens.MasScreen
import com.example.ui.screens.MisAsignaturasScreen
import com.example.ui.screens.MisCursosScreen
import com.example.ui.screens.PerfilDocenteScreen
import com.example.ui.screens.ProfilePhoto
import com.example.ui.theme.academicColors

private fun navIconResFor(tab: NavTab, selected: Boolean): Int = when (tab) {
    NavTab.INICIO -> if (selected) R.drawable.ic_nav_home else R.drawable.ic_nav_home_outlined
    NavTab.HORARIO -> if (selected) R.drawable.ic_nav_schedule else R.drawable.ic_nav_schedule_outlined
    NavTab.ASISTENCIA -> if (selected) R.drawable.ic_nav_attendance else R.drawable.ic_nav_attendance_outlined
    NavTab.CALIFICACIONES -> if (selected) R.drawable.ic_nav_grades else R.drawable.ic_nav_grades_outlined
    NavTab.MAS -> if (selected) R.drawable.ic_nav_more else R.drawable.ic_nav_more_outlined
}

@Composable
internal fun AcademicApp(
    viewModel: AcademicViewModel,
    sessionMessage: String?,
    biometricEnabled: Boolean = false,
    onBiometricChange: ((Boolean) -> Unit)? = null,
    updates: AppUpdates? = null,
) {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val root = LocalView.current
    DisposableEffect(root, viewModel) {
        val observer = root.viewTreeObserver
        val listener = ViewTreeObserver.OnWindowFocusChangeListener(viewModel::setAcademicWindowFocus)
        viewModel.setAcademicWindowFocus(root.hasWindowFocus())
        observer.addOnWindowFocusChangeListener(listener)
        onDispose { if (observer.isAlive) observer.removeOnWindowFocusChangeListener(listener) }
    }
    LaunchedEffect(viewModel, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) { viewModel.observeForeground() }
    }
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var manualUpdate by remember { mutableStateOf(false) }
    val report by viewModel.gradeReport.collectAsStateWithLifecycle()
    val annual by viewModel.annualGrades.collectAsStateWithLifecycle()
    val annualSaving by viewModel.annualSaving.collectAsStateWithLifecycle()
    val costaDraft by viewModel.costaGradeDraft.collectAsStateWithLifecycle()
    val costaQueued by viewModel.costaQueuedGrades.collectAsStateWithLifecycle()
    val academicData = LocalAcademicData.current
    val periodOptions = remember(academicData) { academicData.selectablePeriods() }
    val snackbarHostState = remember { SnackbarHostState() }
    val ac = MaterialTheme.academicColors

    LaunchedEffect(state.snackbarMessage) {
        val message = state.snackbarMessage
        if (message != null) {
            snackbarHostState.showSnackbar(message)
            viewModel.consumeSnackbar()
        }
    }

    LaunchedEffect(sessionMessage) {
        if (sessionMessage != null) snackbarHostState.showSnackbar(sessionMessage)
    }

    BackHandler(enabled = state.currentScreen != AppScreen.INICIO || state.selectedStudentId != null) {
        viewModel.navigateBack()
    }

    val currentWeek = academicData.weeks[state.selectedWeekIndex]
    val topBarTitle = when (state.currentScreen) {
        AppScreen.LOGIN_DEMO -> "Acceso docente"
        AppScreen.INICIO -> "Gestión Docente"
        AppScreen.HORARIO -> "Horario de clases"
        AppScreen.ASISTENCIA -> "Asistencia"
        AppScreen.CALIFICACIONES -> "Calificaciones"
        AppScreen.ESTUDIANTES -> "Estudiantes"
        AppScreen.DETALLE_NOTAS -> "Detalle de notas"
        AppScreen.BOLETINES_PDF -> "Boletines PDF"
        AppScreen.CERTIFICADOS -> "Certificados"
        AppScreen.INFORMES_APRENDIZAJE -> "Informes de aprendizaje"
        AppScreen.REPORTE_NOTAS -> "Reporte de notas"
        AppScreen.CONSULTA_BOLETIN_LOCAL -> "Consulta local de boletines"
        AppScreen.HISTORIAL_DOCUMENTAL -> "Historial documental"
        AppScreen.MAS -> "Más"
        AppScreen.MIS_ASIGNATURAS -> "Mis asignaturas"
        AppScreen.MIS_CURSOS -> "Mis cursos"
        AppScreen.PERFIL_DOCENTE -> "Perfil docente"
        AppScreen.CONFIGURACION_PERSONAL -> "Configuración personal"
        AppScreen.ACERCA_DE -> "Acerca de"
        AppScreen.CENTRO_SINCRONIZACION -> "Sincronización"
    }
    val isCurrentAttendanceSaved = academicData.pendingToday == 0
    val isMainDestination = state.currentScreen in setOf(AppScreen.INICIO, AppScreen.HORARIO,
        AppScreen.ASISTENCIA, AppScreen.CALIFICACIONES, AppScreen.MAS)
    val headerSubtitle = when (state.currentScreen) {
        AppScreen.INICIO -> academicData.teacherProfile.institution.replaceFirst("Unidad Educativa ", "U. E. ", ignoreCase = true)
        AppScreen.CALIFICACIONES -> academicData.gradeAssignments.firstOrNull {
            it.id == state.selectedGradeAssignmentId
        }?.let { "${it.courseDisplayName} · ${it.subject.fullName}" }
        AppScreen.ASISTENCIA -> state.activeAttendanceSlot?.assignment?.let {
            "${it.courseDisplayName} · ${it.subject.fullName}"
        }
        else -> null
    } ?: academicData.schoolYear

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal))
            .background(MaterialTheme.colorScheme.background)
    ) {
        val isExpandedTablet = maxWidth >= 840.dp
        LaunchedEffect(isExpandedTablet) {
            viewModel.initScheduleViewModeForWidth(isExpandedTablet)
        }

        val hideNavForFullscreenEditor =
            (state.currentScreen == AppScreen.ASISTENCIA && state.attendanceOpenedFromSchedule) ||
                state.currentScreen == AppScreen.CALIFICACIONES

        val showBottomNav = !isExpandedTablet && !hideNavForFullscreenEditor
        val showNavRail = isExpandedTablet && !hideNavForFullscreenEditor

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = MaterialTheme.colorScheme.background,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = {
                SnackbarHost(
                    hostState = snackbarHostState,
                    modifier = if (hideNavForFullscreenEditor) Modifier.padding(bottom = 96.dp) else Modifier
                )
            },
            topBar = {
                Column {
                    AcademicTopBar(
                        title = topBarTitle,
                        subtitle = headerSubtitle,
                        syncMode = state.syncMode,
                        pendingOfflineCount = state.pendingOfflineQueueCount,
                        onSyncChipClick = { viewModel.toggleSyncSheet(true) },
                        onProfileClick = { viewModel.toggleProfileSheet(true) },
                        onBackClick = if (hideNavForFullscreenEditor || !isMainDestination) viewModel::navigateBack else null,
                    )
                    if (state.currentScreen == AppScreen.INICIO && periodOptions.isNotEmpty()) {
                        AcademicPeriodPicker(academicData.period, periodOptions,
                            state.isPeriodLoading, viewModel::selectAcademicPeriod)
                    }
                }
            },
            bottomBar = {
                if (showBottomNav) {
                    AcademicBottomNavigationBar(
                        activeTab = state.activeNavTab,
                        onSelectTab = viewModel::selectNavTab,
                        compactLabels = maxWidth < 390.dp || LocalDensity.current.fontScale >= 1.3f,
                    )
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .consumeWindowInsets(innerPadding)
            ) {
                if (showNavRail) {
                    AcademicNavigationRail(
                        activeTab = state.activeNavTab,
                        onSelectTab = viewModel::selectNavTab
                    )
                    VerticalDivider(thickness = 1.dp, color = ac.cardBorder)
                }

                Box(modifier = Modifier.weight(1f).fillMaxHeight()) {
                    if (state.isPeriodLoading) {
                        ModuleNotice("Consultando el período lectivo…")
                        return@Box
                    }
                    when (state.currentScreen) {
                        AppScreen.LOGIN_DEMO -> Unit
                        AppScreen.INICIO -> {
                            InicioScreen(
                                isCurrentAttendanceSaved = isCurrentAttendanceSaved,
                                isDocumentsExpanded = state.isDocumentsExpanded,
                                syncMode = state.syncMode,
                                pendingOfflineCount = state.pendingOfflineQueueCount,
                                onOpenSchedule = { viewModel.selectNavTab(NavTab.HORARIO) },
                                onOpenAttendance = { viewModel.selectNavTab(NavTab.ASISTENCIA) },
                                onOpenGrades = { viewModel.selectNavTab(NavTab.CALIFICACIONES) },
                                onOpenStudents = { viewModel.openScreen(AppScreen.ESTUDIANTES, NavTab.MAS) },
                                onToggleDocuments = viewModel::toggleDocumentsExpanded,
                                onOpenDocument = { viewModel.openScreen(it, NavTab.MAS) },
                                onOpenSyncSheet = { viewModel.toggleSyncSheet(true) }
                            )
                        }
                        AppScreen.HORARIO -> {
                            HorarioScreen(
                                isExpandedTablet = isExpandedTablet,
                                week = currentWeek,
                                selectedDayIndex = state.selectedDayIndex,
                                viewMode = state.scheduleViewMode,
                                isLoading = state.isScheduleLoading,
                                savedAttendance = state.savedAttendance,
                                selectedDetailSlot = state.selectedDetailSlot,
                                onViewModeChange = viewModel::setScheduleViewMode,
                                onSelectDay = viewModel::selectDay,
                                onStepWeek = viewModel::stepWeek,
                                onGoToday = viewModel::goToTodayMonday,
                                onRefresh = viewModel::refreshSchedule,
                                onOpenWorkloadSheet = { viewModel.toggleWorkloadSheet(true) },
                                onSlotClick = { slot -> viewModel.onClassSlotClicked(slot, isExpandedTablet) },
                                onTakeAttendance = viewModel::openAttendanceForSlot,
                                onViewStudents = { courseId -> viewModel.openStudentsSheet(courseId) },
                                onOpenDayAbsence = viewModel::openDayAbsence,
                                slotStatusProvider = { slot -> viewModel.slotStatus(slot, state.savedAttendance) }
                            )
                        }
                        AppScreen.ASISTENCIA -> {
                            val date = state.attendanceDate ?: todayInEcuador()
                            val activeSlot = state.activeAttendanceSlot
                            var journeyBusy by remember { mutableStateOf(false) }
                            Column(Modifier.fillMaxSize()) {
                                if (!state.attendanceOpenedFromSchedule) {
                                    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                        if (academicData.attendanceGroups.isNotEmpty() && !journeyBusy) {
                                            InstitutionalSegmentedControl(listOf(false, true), state.attendanceByJourney,
                                                { if (it) "Ausencia por jornada" else "Por clase" }, { byJourney ->
                                                    if (byJourney && !state.attendanceByJourney) {
                                                        viewModel.openDayAbsence(activeSlot?.assignment?.courseId
                                                            ?: state.attendanceCourseId, date.toString())
                                                    } else if (!byJourney) viewModel.showClassAttendance()
                                                }, tag = { if (it) "attendance_mode_1" else "attendance_mode_0" })
                                        }
                                        AttendanceDateSelector(date, !state.isScheduleLoading && !journeyBusy,
                                            viewModel::selectAttendanceDate)
                                        state.attendanceLookupError?.let { AttendanceNotice(it, isError = true) }
                                    }
                                }
                                if (state.attendanceByJourney) {
                                    key(academicData.periodId, date) {
                                        AusenciaJornadaScreen(academicData, state.absenceGroup, date,
                                            loadRoster = viewModel::journeyRoster, loadDetails = viewModel::dayAbsenceDetails,
                                            confirm = viewModel::confirmDayAbsence, reverse = viewModel::reverseDayAbsence,
                                            onBusyChange = { journeyBusy = it })
                                    }
                                } else if (activeSlot == null) {
                                    val notice = when {
                                        state.isScheduleLoading -> "Consultando clases…"
                                        state.attendanceLookupError != null -> null
                                        else -> academicData.attendanceDateNotice(date)
                                            ?: "No hay clases propias en el horario vigente para esta fecha."
                                    }
                                    if (notice != null) Column(Modifier.padding(16.dp)) { AttendanceNotice(notice) }
                                } else AsistenciaScreen(
                                    slot = activeSlot,
                                    week = academicData.weeks.firstOrNull { it.id == activeSlot.weekId } ?: currentWeek,
                                    dateClasses = academicData.attendanceClasses(date, state.attendanceCourseId),
                                    openedFromSchedule = state.attendanceOpenedFromSchedule,
                                    viewTab = state.attendanceViewTab,
                                    trimester = state.attendanceTrimester,
                                    searchQuery = state.attendanceSearchQuery,
                                    draftStatuses = viewModel.displayAttendanceStatuses(activeSlot),
                                    draftNotes = viewModel.displayAttendanceNotes(activeSlot),
                                    savedAttendance = state.savedAttendance,
                                    isAlreadyRegistered = activeSlot.officialHasMarks ||
                                        state.savedAttendance[activeSlot.sessionKey]?.statuses?.isNotEmpty() == true,
                                    onBack = viewModel::navigateBack,
                                    onViewTabChange = viewModel::selectAttendanceViewTab,
                                    onSelectAssignment = viewModel::selectAttendanceAssignment,
                                    onSelectSlot = viewModel::selectAttendanceSlot,
                                    onSelectTrimester = viewModel::selectAttendanceTrimester,
                                    onSearchChange = viewModel::updateAttendanceSearch,
                                    onSetStudentStatus = viewModel::setStudentAttendance,
                                    onSetStudentNote = viewModel::setStudentAttendanceNote,
                                    onMarkAllPresent = viewModel::markAllPresent,
                                    onSaveAttendance = viewModel::saveAttendance,
                                    hasPendingSave = viewModel.hasPendingAttendance(activeSlot),
                                    modifier = Modifier.weight(1f),
                                )
                            }
                        }
                        AppScreen.CALIFICACIONES -> {
                            if (academicData.gradeAssignments.isEmpty()) {
                                ModuleNotice("No hay asignaciones docentes activas.")
                                return@Box
                            }
                            CalificacionesScreen(
                                schoolYear = state.schoolYear,
                                selectedAssignmentId = state.selectedGradeAssignmentId,
                                selectedTrimester = state.selectedGradeTrimester,
                                showAnnualSummary = state.showAnnualGradeSummary,
                                annualGrades = annual,
                                annualSaving = annualSaving,
                                onSaveRemedial = viewModel::saveRemedialGrade,
                                gradeNotice = state.gradeNotice,
                                annualError = state.annualGradeError,
                                refreshing = state.isScheduleLoading,
                                onRetry = viewModel::refreshSchedule,
                                costaDraft = costaDraft,
                                costaQueued = costaQueued,
                                onCostaChange = viewModel::updateCostaGrade,
                                selectedProfile = state.selectedGradeProfile,
                                gradeColumnsByKey = state.gradeColumnsByKey,
                                draftNumericGrades = state.draftNumericGrades,
                                draftQualitativeEntries = state.draftQualitativeEntries,
                                hasUnsavedChanges = state.hasUnsavedGradeChanges,
                                onSelectAssignment = viewModel::selectGradeAssignment,
                                onSelectTrimester = viewModel::selectGradeTrimester,
                                onToggleAnnualSummary = viewModel::toggleAnnualGradeSummary,
                                onSelectProfile = viewModel::selectGradeProfile,
                                onUpdateNumericCell = viewModel::updateNumericGradeCell,
                                onAddColumn = viewModel::addGradeColumn,
                                onRenameColumn = viewModel::renameGradeColumn,
                                onUpdateQualitative = viewModel::updateQualitativeEntry,
                                onSaveGrades = viewModel::saveGrades,
                                onOpenStudentDetail = viewModel::openDetailNotesForStudent
                            )
                        }
                        AppScreen.ESTUDIANTES -> {
                            if (academicData.courses.isEmpty()) {
                                ModuleNotice("No hay grupos asignados.")
                                return@Box
                            }
                            EstudiantesScreen(
                                selectedCourseId = state.selectedCourseFilterId,
                                searchQuery = state.studentSearchQuery,
                                selectedStudentId = state.selectedStudentId,
                                gradeColumnsByKey = state.gradeColumnsByKey,
                                savedNumericGrades = state.savedNumericGrades,
                                savedAttendance = state.savedAttendance,
                                onSelectCourse = viewModel::selectCourseFilter,
                                onSearchChange = viewModel::updateStudentSearch,
                                onSelectStudent = viewModel::selectStudentDossier,
                                onOpenDocument = viewModel::openStudentDocument,
                                onOpenGrades = { aId ->
                                    viewModel.selectGradeAssignment(aId)
                                    viewModel.selectNavTab(NavTab.CALIFICACIONES)
                                },
                                onOpenAttendance = viewModel::openAttendanceStandalone,
                            )
                        }
                        AppScreen.DETALLE_NOTAS -> {
                            if (academicData.assignments.isEmpty()) {
                                ModuleNotice("No hay asignaciones docentes activas.")
                                return@Box
                            }
                            DetalleNotasScreen(
                                schoolYear = state.schoolYear,
                                assignmentId = state.detailAssignmentId,
                                trimester = state.detailTrimester,
                                selectedStudentId = state.detailStudentId,
                                report = report,
                                onLoadReport = viewModel::loadGradeReport,
                                shareLinkState = state.shareLinkState,
                                onSelectAssignment = viewModel::selectDetailAssignment,
                                onSelectTrimester = viewModel::selectDetailTrimester,
                                onSelectStudent = viewModel::selectDetailStudent,
                                onGenerateShareLink = viewModel::generateShareLink,
                                onMarkLinkCopied = viewModel::markShareLinkCopied,
                                onDeactivateShareLink = viewModel::deactivateShareLink
                            )
                        }
                        AppScreen.CONSULTA_BOLETIN_LOCAL -> if (academicData.courses.isEmpty()) {
                            ModuleNotice("No hay grupos asignados.")
                        } else {
                            BoletinesScreen(state.schoolYear, state.selectedCourseFilterId, state.detailStudentId,
                                state.selectedReportType, state.selectedReportPeriod, state.gradeColumnsByKey,
                                state.savedNumericGrades, viewModel::selectCourseFilter, viewModel::selectDetailStudent,
                                viewModel::selectReportType, viewModel::selectReportPeriod, viewModel::addDocumentHistoryRecord,
                                viewModel::showMessage)
                        }
                        AppScreen.BOLETINES_PDF, AppScreen.CERTIFICADOS, AppScreen.INFORMES_APRENDIZAJE,
                        AppScreen.REPORTE_NOTAS -> DocumentosScreen(
                            data = academicData,
                            types = when (state.currentScreen) {
                                AppScreen.CERTIFICADOS -> listOf(DocumentType.CERTIFICATE, DocumentType.CERTIFICATE_LEARNING)
                                AppScreen.INFORMES_APRENDIZAJE -> listOf(DocumentType.LEARNING)
                                AppScreen.REPORTE_NOTAS -> listOf(DocumentType.SUBJECT)
                                else -> listOf(DocumentType.GRADES, DocumentType.ATTENDANCE, DocumentType.DEVELOPMENT, DocumentType.LEARNING)
                            },
                            related = when (state.currentScreen) {
                                AppScreen.BOLETINES_PDF -> listOf(
                                    "Consulta local de boletines" to { viewModel.openScreen(AppScreen.CONSULTA_BOLETIN_LOCAL) },
                                    "Historial documental" to { viewModel.openScreen(AppScreen.HISTORIAL_DOCUMENTAL) },
                                )
                                AppScreen.REPORTE_NOTAS -> listOf("Detalle de notas" to { viewModel.openScreen(AppScreen.DETALLE_NOTAS) })
                                else -> emptyList()
                            },
                            initialAssignment = state.detailAssignmentId,
                            initialStudent = state.detailStudentId,
                            studentCourse = state.studentDocumentCourseId,
                            loadRoster = viewModel::documentRoster,
                            loadSnapshot = viewModel::documentSnapshot,
                            loadSignatures = viewModel::documentSignatures,
                            loadParents = viewModel::documentParents,
                            operateLink = viewModel::documentLink,
                        )
                        AppScreen.HISTORIAL_DOCUMENTAL -> {
                            HistorialScreen(
                                records = state.documentHistory,
                                searchQuery = state.historySearchQuery,
                                filter = state.historyFilter,
                                onSearchChange = viewModel::updateHistorySearch,
                                onFilterChange = viewModel::selectHistoryFilter,
                                onReopenRecord = viewModel::reopenDocumentInBoletines
                            )
                        }
                        AppScreen.MAS -> {
                            MasScreen(
                                syncMode = state.syncMode,
                                pendingCount = state.pendingOfflineQueueCount,
                                onNavigate = { screen -> viewModel.openScreen(screen, NavTab.MAS) },
                                onSignOut = viewModel::signOut
                            )
                        }
                        AppScreen.MIS_ASIGNATURAS -> {
                            MisAsignaturasScreen(
                                onOpenGrades = { aId ->
                                    viewModel.selectGradeAssignment(aId)
                                    viewModel.selectNavTab(NavTab.CALIFICACIONES)
                                }
                            )
                        }
                        AppScreen.MIS_CURSOS -> {
                            MisCursosScreen(
                                onOpenCourseStudents = { cId ->
                                    viewModel.selectCourseFilter(cId)
                                    viewModel.openScreen(AppScreen.ESTUDIANTES, NavTab.MAS)
                                }
                            )
                        }
                        AppScreen.PERFIL_DOCENTE -> {
                            PerfilDocenteScreen()
                        }
                        AppScreen.CONFIGURACION_PERSONAL -> {
                            ConfiguracionPersonalScreen(
                                prefs = state.personalPreferences,
                                onUpdatePrefs = viewModel::updatePreferences,
                                biometricEnabled = biometricEnabled, onBiometricChange = onBiometricChange,
                                onCheckUpdates = updates?.let { { manualUpdate = true } },
                                profilePhoto = { ProfilePhoto(viewModel, academicData.teacherProfile.initials) },
                            )
                        }
                        AppScreen.ACERCA_DE -> AcercaDeScreen()
                        AppScreen.CENTRO_SINCRONIZACION -> {
                            CentroSincronizacionScreen(
                                syncMode = state.syncMode,
                                lastSyncLabel = state.lastSyncLabel,
                                pendingCount = state.pendingOfflineQueueCount,
                                operations = state.syncOperations,
                                onResolveConflict = viewModel::resolveConflict,
                                onRetrySync = viewModel::retrySync
                            )
                        }
                    }
                }
            }
        }
    }

    if (updates != null) {
        val updateState by updates.state.collectAsStateWithLifecycle()
        val safe = viewModel.canOfferApplicationUpdate() &&
            (state.currentScreen == AppScreen.INICIO || state.currentScreen == AppScreen.CONFIGURACION_PERSONAL)
        UpdateUi(updates, updateState, manualUpdate, safe) { manualUpdate = false }
    }

    if (state.showUnsavedGradesDialog) {
        InstitutionalDialog(
            onDismissRequest = viewModel::dismissUnsavedGradesDialog,
            title = { Text("Cambios sin guardar") },
            text = { Text("Tienes modificaciones en borrador dentro del cuaderno de calificaciones. ¿Deseas guardarlas antes de salir?") },
            confirmButton = {
                PrimaryActionButton(onClick = viewModel::saveGradesAndNavigate) {
                    Text("Guardar y salir")
                }
            },
            dismissButton = {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TextButton(onClick = viewModel::dismissUnsavedGradesDialog) { Text("Quedarme") }
                    OutlinedButton(onClick = viewModel::discardGradesAndNavigate) { Text("Descartar") }
                }
            }
        )
    }

    if (state.showSyncSheet) {
        AcademicSyncSheet(
            currentMode = state.syncMode,
            pendingOfflineCount = state.pendingOfflineQueueCount,
            onDismiss = { viewModel.toggleSyncSheet(false) },
            onOpenSyncCenter = { viewModel.openScreen(AppScreen.CENTRO_SINCRONIZACION, NavTab.MAS) }
        )
    }

    if (state.showProfileSheet) {
        TeacherProfileSheet(onDismiss = { viewModel.toggleProfileSheet(false) })
    }

    if (state.showWorkloadSheet) {
        WorkloadSummarySheet(onDismiss = { viewModel.toggleWorkloadSheet(false) })
    }

    if (state.showStudentsSheet && academicData.courses.isNotEmpty()) {
        CourseStudentsSheet(
            selectedCourseId = state.selectedCourseFilterId,
            onSelectCourse = viewModel::selectCourseFilter,
            onDismiss = viewModel::dismissStudentsSheet,
            attendanceSlot = state.studentsSheetAttendanceSlot,
            onOpenAttendance = viewModel::openAttendanceForSlot,
        )
    }

    if (state.showDetailSheet && state.selectedDetailSlot != null) {
        val detailSlot = state.selectedDetailSlot!!
        val detailWeek = academicData.weeks.firstOrNull { it.id == detailSlot.weekId } ?: currentWeek
        val assignment = detailSlot.assignment
        if (assignment != null) {
            ClassDetailSheet(
                slot = detailSlot,
                week = detailWeek,
                status = viewModel.slotStatus(detailSlot, state.savedAttendance),
                record = state.savedAttendance[detailSlot.sessionKey],
                onTakeAttendance = { viewModel.openAttendanceForSlot(detailSlot) },
                onViewStudents = { viewModel.openStudentsSheet(assignment.courseId) },
                onDismiss = viewModel::dismissDetailSheet
            )
        }
    }
}

@Composable
private fun AcademicBottomNavigationBar(
    activeTab: NavTab,
    onSelectTab: (NavTab) -> Unit,
    compactLabels: Boolean,
) {
    val ac = MaterialTheme.academicColors
    Column(modifier = Modifier.fillMaxWidth()) {
        HorizontalDivider(thickness = 1.dp, color = ac.barDivider)
        NavigationBar(
            containerColor = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp,
            windowInsets = WindowInsets.navigationBars
        ) {
            NavTab.entries.forEach { tab ->
                val selected = activeTab == tab
                val shortLabel = compactLabels && tab == NavTab.CALIFICACIONES
                NavigationBarItem(
                    selected = selected,
                    onClick = { onSelectTab(tab) },
                    icon = {
                        Icon(
                            painter = painterResource(id = navIconResFor(tab, selected)),
                            contentDescription = if (shortLabel) tab.label else null,
                            modifier = Modifier.size(24.dp)
                        )
                    },
                    label = {
                        Text(
                            text = if (shortLabel) "Notas" else tab.label,
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontSize = if (compactLabels) 10.sp else 11.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = MaterialTheme.colorScheme.primary,
                        selectedTextColor = MaterialTheme.colorScheme.primary,
                        indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                        unselectedIconColor = ac.navInactive,
                        unselectedTextColor = ac.navInactive
                    ),
                    modifier = Modifier.testTag("nav_${tab.name.lowercase()}")
                )
            }
        }
    }
}

@Composable
private fun AcademicNavigationRail(
    activeTab: NavTab,
    onSelectTab: (NavTab) -> Unit
) {
    val ac = MaterialTheme.academicColors
    NavigationRail(
        modifier = Modifier
            .width(80.dp)
            .fillMaxHeight()
            .windowInsetsPadding(WindowInsets.navigationBars),
        containerColor = MaterialTheme.colorScheme.surface
    ) {
        Spacer(modifier = Modifier.size(12.dp))
        NavTab.entries.forEach { tab ->
            val selected = activeTab == tab
            NavigationRailItem(
                selected = selected,
                onClick = { onSelectTab(tab) },
                icon = {
                    Icon(
                        painter = painterResource(id = navIconResFor(tab, selected)),
                        contentDescription = null,
                        modifier = Modifier.size(24.dp)
                    )
                },
                label = {
                    Text(
                        text = tab.label,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 11.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                colors = NavigationRailItemDefaults.colors(
                    selectedIconColor = MaterialTheme.colorScheme.primary,
                    selectedTextColor = MaterialTheme.colorScheme.primary,
                    indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                    unselectedIconColor = ac.navInactive,
                    unselectedTextColor = ac.navInactive
                ),
                modifier = Modifier.padding(vertical = 4.dp).testTag("rail_${tab.name.lowercase()}")
            )
        }
    }
}

@Composable
private fun ModuleNotice(message: String) {
    Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = androidx.compose.ui.Alignment.Center) {
        Text(message, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun AcademicPeriodPicker(current: AcademicPeriod?, periods: List<AcademicPeriod>,
                                 loading: Boolean, onSelect: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxWidth().padding(start = 16.dp, top = 12.dp, end = 16.dp),
        contentAlignment = Alignment.Center) {
        InstitutionalField(
            label = "Período lectivo",
            value = current?.label ?: periods.singleOrNull()?.label ?: "Seleccionar período lectivo",
            modifier = Modifier.widthIn(max = 780.dp).testTag("academic_period_picker"),
            onClick = if (!loading && periods.size > 1) ({ open = true }) else null,
        )
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            for (period in periods) {
                DropdownMenuItem(text = { Text(period.label) }, onClick = {
                    open = false
                    onSelect(period.id)
                })
            }
        }
    }
}
