package com.example.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.AcademicRepository
import com.example.data.AttendanceGroup
import com.example.data.CLASS_ATTENDANCE_RPC
import com.example.data.DayAbsenceEvent
import com.example.data.DayAbsencePreview
import com.example.data.DayAbsenceSelection
import com.example.data.DocumentLinkAction
import com.example.data.DocumentParent
import com.example.data.DocumentSelection
import com.example.data.DocumentSnapshot
import com.example.data.DocumentSubject
import com.example.data.DocumentType
import com.example.data.documentCuts
import com.example.data.documentSubjects
import com.example.data.studentDocumentIssue
import com.example.data.DayAttendanceMark
import com.example.data.classAttendanceIdentity
import com.example.data.humanDate
import com.example.data.monday
import com.example.data.todayInEcuador
import com.example.data.contract
import com.example.data.CostaNotebook
import com.example.data.GradeWrite
import org.json.JSONObject
import com.example.data.prepareGradeWrite
import com.example.data.trimesterFor
import com.example.data.remote.text
import android.os.SystemClock
import java.io.IOException
import com.example.data.remote.GradeReport
import com.example.data.remote.AnnualGradebook
import com.example.data.remote.SupabaseFailure
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import com.example.data.NotebookKeys
import com.example.model.AcademicUiState
import com.example.model.AppScreen
import com.example.model.AssessmentCategory
import com.example.model.AttendanceRecord
import com.example.model.AttendanceViewTab
import com.example.model.GeneratedDocumentRecord
import com.example.model.GradeCalculator
import com.example.model.GradeColumn
import com.example.model.GradebookProfileType
import com.example.model.HistoryFilter
import com.example.model.NavTab
import com.example.model.PersonalPreferences
import com.example.model.PrototypeAttendanceStatus
import com.example.model.QualitativeEntry
import com.example.model.ReportPeriod
import com.example.model.ReportType
import com.example.model.ScheduleSlot
import com.example.model.ScheduleViewMode
import com.example.model.ShareLinkState
import com.example.model.SlotStatus
import com.example.model.SyncMode
import com.example.model.SyncOperationLog
import com.example.model.SyncOperationStatus
import com.example.model.Trimester
import com.example.model.WeekOption
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

internal class AcademicViewModel(
    data: AcademicData,
    private val repository: AcademicRepository,
    private val onSignOut: () -> Unit,
    private val onAccessLost: (String) -> Unit,
) : ViewModel() {
    suspend fun cachedProfilePhoto() = repository.cachedProfilePhoto(academic.owner)
    suspend fun profilePhoto(etag: String?) = repository.profilePhoto(academic.owner, etag)
    suspend fun setProfilePhoto(bytes: ByteArray?) = repository.setProfilePhoto(academic.owner, bytes)

    private val activeData = MutableStateFlow(data)
    val academicData = activeData.asStateFlow()
    private val academic get() = activeData.value
    private var gradeBase: AcademicData? = null
    private val costaDraft = MutableStateFlow<GradeWrite?>(null)
    val costaGradeDraft = costaDraft.asStateFlow()
    private val costaQueued = MutableStateFlow<Map<String, JSONObject>>(emptyMap())
    val costaQueuedGrades = costaQueued.asStateFlow()
    private var savingGrade = false
    private var attendanceBase: AcademicData? = null
    private var lastQueuedAttendance: AttendanceRecord? = null
    private var chosenPeriodId: String? = null
    private var pending: List<Pair<String, org.json.JSONObject>> = emptyList()

    private var outboxLoaded = false

    private fun refreshOutbox() {
        _uiState.update { state -> state.copy(
            pendingOfflineQueueCount = pending.size,
            hasLoadedLocalOutbox = outboxLoaded,
            syncMode = when {
                pending.any { it.first == "conflict" || it.first == "model_review" } -> SyncMode.CONFLICT
                pending.any { it.first == "error" } -> SyncMode.ERROR
                pending.isNotEmpty() -> SyncMode.PENDING_CHANGES
                state.syncMode == SyncMode.OFFLINE -> SyncMode.OFFLINE
                else -> SyncMode.SYNCED
            },
            syncOperations = pending.map { (status, operation) ->
                val target = operation.getString("target")
                val message = when (status) {
                    "model_review" -> "El período o el modelo de evaluación requiere revisión"
                    "conflict" -> "El registro remoto cambió"
                    "error" -> "El servidor rechazó la operación"
                    else -> "Guardado en el dispositivo"
                }
                SyncOperationLog(target, operation.getString("module").replaceFirstChar { it.uppercase() }, message,
                    "", if (status in setOf("conflict", "error", "model_review")) SyncOperationStatus.CONFLICT else SyncOperationStatus.PENDING)
            },
        ) }
    }

    private fun applySnapshot(data: AcademicData) {
        if (academic.periodId != data.periodId) {
            gradeBase = null
            costaDraft.value = null
            attendanceBase = null
            lastQueuedAttendance = null
            annual.value = null
            detail.value = null
            val previous = _uiState.value
            activeData.value = data
            _uiState.value = initialState(data).copy(
                personalPreferences = previous.personalPreferences,
                hasInitializedViewModeForWidth = previous.hasInitializedViewModeForWidth,
                scheduleViewMode = previous.scheduleViewMode,
                isPeriodLoading = previous.isPeriodLoading,
            )
            refreshOutbox()
            return
        }
        val weekId = currentWeek.id
        val previous = _uiState.value
        val hasDraft = attendanceHasEdits(previous)
        val active = previous.activeAttendanceSlot?.let { data.slot(it.sessionKey) }
        if (active != null && !hasDraft) attendanceBase = data
        activeData.value = data
        val nextWeek = data.weeks.indexOfFirst { it.id == weekId }.takeIf { it >= 0 } ?: data.todayWeekIndex
        val gradeAssignment = previous.selectedGradeAssignmentId.takeIf { id -> data.gradeAssignments.any { it.id == id } }
            ?: data.gradeAssignments.firstOrNull()?.id.orEmpty()
        _uiState.update { state -> state.copy(
            schoolYear = data.schoolYear,
            selectedWeekIndex = nextWeek,
            selectedDayIndex = state.selectedDayIndex.coerceAtMost(data.weeks[nextWeek].days.lastIndex),
            selectedDetailSlot = state.selectedDetailSlot?.let { data.slot(it.sessionKey) },
            activeAttendanceSlot = if (hasDraft) state.activeAttendanceSlot else active,
            attendanceDraft = if (active == null || hasDraft) state.attendanceDraft else attendanceStatuses(data, active),
            attendanceNotesDraft = if (active == null || hasDraft) state.attendanceNotesDraft
                else data.attendance[active.sessionKey]?.notes.orEmpty(),
            selectedGradeAssignmentId = gradeAssignment,
            selectedGradeProfile = data.contract(gradeAssignment).profile,
            selectedCourseFilterId = state.selectedCourseFilterId.takeIf { it in data.coursesById }
                ?: data.courses.firstOrNull()?.id.orEmpty(),
            savedAttendance = data.attendance,
            gradeColumnsByKey = data.notebookColumns,
            savedNumericGrades = data.notebookGrades,
            draftNumericGrades = if (state.hasUnsavedGradeChanges) state.draftNumericGrades else data.notebookGrades,
            lastSyncLabel = formatSyncTime(data.updatedAt),
        ) }
    }

    fun resumeWith(data: AcademicData) {
        if (data.owner == academic.owner && data.periodId == academic.periodId && data.updatedAt > academic.updatedAt && !hasLocalEdits()) {
            applySnapshot(data)
        }
    }

    private var academicWindowFocused = true

    fun setAcademicWindowFocus(focused: Boolean) { academicWindowFocused = focused }

    fun canOfferApplicationUpdate() = _uiState.value.hasLoadedLocalOutbox && !_uiState.value.hasUnsavedGradeChanges && !attendanceHasEdits(_uiState.value) &&
        !savingGrade && !savingAnnual.value && _uiState.value.pendingOfflineQueueCount == 0 &&
        !_uiState.value.showUnsavedGradesDialog && _uiState.value.syncMode != SyncMode.SYNCING

    private fun hasLocalEdits() = !academicWindowFocused || _uiState.value.hasUnsavedGradeChanges ||
        attendanceHasEdits(_uiState.value) || savingGrade || savingAnnual.value

    private data class RefreshView(val screen: AppScreen, val assignment: String, val trimester: Trimester,
        val course: String, val attendanceDate: LocalDate?, val annual: Boolean)

    private var lastFullRead = SystemClock.elapsedRealtime()
    private var lastNotebookRead = 0L
    private var lastView: RefreshView? = null

    suspend fun observeForeground() {
        uiState.map { RefreshView(it.currentScreen, it.selectedGradeAssignmentId, it.selectedGradeTrimester,
            it.selectedCourseFilterId, it.attendanceDate, it.showAnnualGradeSummary) }.distinctUntilChanged().collectLatest { view ->
            if (view.screen == AppScreen.CONFIGURACION_PERSONAL || view.screen == AppScreen.ACERCA_DE) return@collectLatest
            // Let fast selector changes settle. The lifecycle cancels all polling when the UI goes to background.
            delay(400)
            var triggered = true
            val continuous = view.screen in setOf(AppScreen.CALIFICACIONES, AppScreen.ASISTENCIA, AppScreen.HORARIO,
                AppScreen.ESTUDIANTES, AppScreen.MIS_ASIGNATURAS, AppScreen.MIS_CURSOS)
            while (true) {
                val now = SystemClock.elapsedRealtime()
                val before = academic
                val state = _uiState.value
                val fullInterval = if (view.screen == AppScreen.CALIFICACIONES) 120_000L else 60_000L
                try {
                    if (repository.hasValidatedNetwork() && !hasLocalEdits() && !state.isPeriodLoading && !state.isScheduleLoading) {
                        val full = now - lastFullRead >= fullInterval || (triggered && now - lastFullRead >= 15_000)
                        val updated = when {
                            full -> {
                                val access = repository.auth.access(before.owner, recheck = true)
                                    ?: throw AccessDenied(com.example.auth.REAUTHENTICATE)
                                repository.refresh(access, before.periodId, LocalDate.parse(currentWeek.id)).also {
                                    lastFullRead = SystemClock.elapsedRealtime()
                                }
                            }
                            view.screen == AppScreen.CALIFICACIONES && (view != lastView || now - lastNotebookRead >= 8_000) -> {
                                lastView = view
                                lastNotebookRead = now
                                repository.refreshNotebook(before, view.assignment, view.trimester)
                            }
                            else -> null
                        }
                        if (updated != null && academic.periodId == before.periodId && !hasLocalEdits() && !_uiState.value.isPeriodLoading) {
                            applySnapshot(updated)
                        }
                        if (view.annual && view.screen == AppScreen.CALIFICACIONES && (full || updated != null) && !savingAnnual.value) {
                            annual.value = repository.annualGrades(academic, view.assignment)
                        }
                    }
                } catch (failure: AccessDenied) {
                    onAccessLost(failure.message ?: com.example.auth.REAUTHENTICATE)
                    return@collectLatest
                } catch (_: IOException) {
                    // Leave the previous snapshot available until the network recovers.
                } catch (failure: SupabaseFailure) {
                    if (failure.status == 401 || failure.status == 403) {
                        try { repository.auth.access(before.owner, recheck = true) }
                        catch (denied: AccessDenied) {
                            onAccessLost(denied.message ?: com.example.auth.REAUTHENTICATE)
                            return@collectLatest
                        } catch (_: IOException) { } catch (_: SupabaseFailure) { }
                    }
                }
                if (!continuous) return@collectLatest
                triggered = false
                delay(if (view.screen == AppScreen.CALIFICACIONES) 20_000 else 60_000)
            }
        }
    }

    private fun formatSyncTime(milliseconds: Long): String = DateTimeFormatter.ofPattern("dd/MM HH:mm")
        .withZone(ZoneId.of("America/Guayaquil")).format(Instant.ofEpochMilli(milliseconds))


    private fun initialState(data: AcademicData): AcademicUiState {
        val grades = data.notebookGrades
        return AcademicUiState(
            schoolYear = data.schoolYear,
            syncMode = if (data.offline) SyncMode.OFFLINE else SyncMode.SYNCED,
            selectedWeekIndex = data.todayWeekIndex,
            selectedDayIndex = data.todayDayIndex,
            selectedGradeAssignmentId = data.gradeAssignments.firstOrNull()?.id.orEmpty(),
            detailAssignmentId = data.assignments.firstOrNull()?.id.orEmpty(),
            selectedCourseFilterId = data.courses.firstOrNull()?.id.orEmpty(),
            attendanceDate = todayInEcuador(),
            savedAttendance = data.attendance,
            documentHistory = data.history(),
            selectedDetailSlot = data.currentPendingSlot,
            gradeColumnsByKey = data.notebookColumns,
            savedNumericGrades = grades,
            draftNumericGrades = grades,
            selectedGradeProfile = data.contract(data.gradeAssignments.firstOrNull()?.id.orEmpty()).profile,
            lastSyncLabel = formatSyncTime(data.updatedAt),
        )
    }
    private val _uiState = MutableStateFlow(initialState(data))
    val uiState: StateFlow<AcademicUiState> = _uiState.asStateFlow()

    val currentWeek: WeekOption
        get() = academic.weeks[_uiState.value.selectedWeekIndex]

    fun initScheduleViewModeForWidth(isExpanded: Boolean) {
        _uiState.update { state ->
            if (state.hasInitializedViewModeForWidth) state
            else state.copy(
                scheduleViewMode = if (isExpanded) ScheduleViewMode.WEEK else ScheduleViewMode.DAY,
                hasInitializedViewModeForWidth = true
            )
        }
    }

    // --------------------------------------------------------
    // Navegación con guarda de cambios sin guardar en notas
    // --------------------------------------------------------
    fun selectNavTab(tab: NavTab) {
        val targetScreen = when (tab) {
            NavTab.INICIO -> AppScreen.INICIO
            NavTab.HORARIO -> AppScreen.HORARIO
            NavTab.ASISTENCIA -> AppScreen.ASISTENCIA
            NavTab.CALIFICACIONES -> AppScreen.CALIFICACIONES
            NavTab.MAS -> AppScreen.MAS
        }
        if (tab == NavTab.ASISTENCIA) {
            requestNavigation(targetScreen, tab) {
                openAttendanceStandalone()
            }
            return
        }
        requestNavigation(targetScreen, tab)
    }

    fun openScreen(screen: AppScreen, tabOverride: NavTab? = null) {
        val targetTab = tabOverride ?: defaultTabForScreen(screen)
        if (screen in setOf(AppScreen.CERTIFICADOS, AppScreen.REPORTE_NOTAS, AppScreen.INFORMES_APRENDIZAJE, AppScreen.BOLETINES_PDF))
            _uiState.update { it.copy(studentDocumentCourseId = null) }
        requestNavigation(screen, targetTab)
    }

    private fun defaultTabForScreen(screen: AppScreen): NavTab = when (screen) {
        AppScreen.INICIO -> NavTab.INICIO
        AppScreen.HORARIO -> NavTab.HORARIO
        AppScreen.ASISTENCIA -> NavTab.ASISTENCIA
        AppScreen.CALIFICACIONES -> NavTab.CALIFICACIONES
        else -> NavTab.MAS
    }

    private fun requestNavigation(
        targetScreen: AppScreen,
        targetTab: NavTab,
        onCommit: (() -> Unit)? = null
    ) {
        val state = _uiState.value
        if (state.currentScreen == targetScreen && onCommit == null) return
        if (state.currentScreen == AppScreen.CALIFICACIONES &&
            state.hasUnsavedGradeChanges &&
            state.personalPreferences.confirmBeforeExit &&
            targetScreen != AppScreen.CALIFICACIONES
        ) {
            _uiState.update {
                it.copy(
                    showUnsavedGradesDialog = true,
                    pendingNavTarget = targetScreen to targetTab
                )
            }
            return
        }
        if (onCommit != null) {
            onCommit()
        } else {
            pushScreen(targetScreen, targetTab)
        }
    }

    private fun pushScreen(screen: AppScreen, tab: NavTab) {
        _uiState.update { state ->
            val updatedStack = if (state.currentScreen != screen) {
                (state.navBackStack + (state.currentScreen to state.activeNavTab)).takeLast(12)
            } else state.navBackStack
            state.copy(
                navBackStack = updatedStack,
                currentScreen = screen,
                activeNavTab = tab,
                showDetailSheet = false
            )
        }
    }

    fun navigateBack() {
        val state = _uiState.value
        if (state.currentScreen == AppScreen.CALIFICACIONES &&
            state.hasUnsavedGradeChanges &&
            state.personalPreferences.confirmBeforeExit
        ) {
            val fallback = state.navBackStack.lastOrNull() ?: (AppScreen.INICIO to NavTab.INICIO)
            _uiState.update {
                it.copy(
                    showUnsavedGradesDialog = true,
                    pendingNavTarget = fallback
                )
            }
            return
        }
        if (state.currentScreen == AppScreen.ESTUDIANTES && state.selectedStudentId != null) {
            _uiState.update { it.copy(selectedStudentId = null) }
            return
        }
        if (state.navBackStack.isNotEmpty()) {
            val (prevScreen, prevTab) = state.navBackStack.last()
            _uiState.update {
                it.copy(
                    navBackStack = it.navBackStack.dropLast(1),
                    currentScreen = prevScreen,
                    activeNavTab = prevTab,
                    activeAttendanceSlot = if (it.currentScreen == AppScreen.ASISTENCIA) null else it.activeAttendanceSlot,
                    attendanceDraft = if (it.currentScreen == AppScreen.ASISTENCIA) emptyMap() else it.attendanceDraft,
                    attendanceNotesDraft = if (it.currentScreen == AppScreen.ASISTENCIA) emptyMap() else it.attendanceNotesDraft
                )
            }
        } else if (state.currentScreen != AppScreen.INICIO) {
            _uiState.update {
                it.copy(
                    currentScreen = AppScreen.INICIO,
                    activeNavTab = NavTab.INICIO
                )
            }
        }
    }

    fun dismissUnsavedGradesDialog() {
        _uiState.update { it.copy(showUnsavedGradesDialog = false, pendingNavTarget = null) }
    }

    fun discardGradesAndNavigate() {
        if (savingGrade) return
        gradeBase = null
        costaDraft.value = null
        val target = _uiState.value.pendingNavTarget ?: (AppScreen.INICIO to NavTab.INICIO)
        _uiState.update { state ->
            state.copy(
                draftNumericGrades = state.savedNumericGrades,
                draftQualitativeEntries = state.savedQualitativeEntries,
                hasUnsavedGradeChanges = false,
                showUnsavedGradesDialog = false,
                pendingNavTarget = null,
                currentScreen = if (target.first == AppScreen.ASISTENCIA) state.currentScreen else target.first,
                activeNavTab = if (target.first == AppScreen.ASISTENCIA) state.activeNavTab else target.second,
                snackbarMessage = "Cambios en borrador descartados"
            )
        }
        if (target.first == AppScreen.ASISTENCIA) openAttendanceStandalone()
    }

    fun saveGradesAndNavigate() {
        val target = _uiState.value.pendingNavTarget ?: return
        persistGrades {
            _uiState.update { it.copy(showUnsavedGradesDialog = false, pendingNavTarget = null) }
            if (target.first == AppScreen.ASISTENCIA) openAttendanceStandalone()
            else _uiState.update { it.copy(currentScreen = target.first, activeNavTab = target.second) }
        }
    }

    // --------------------------------------------------------
    // Inicio & Horario
    // --------------------------------------------------------
    fun toggleDocumentsExpanded() {
        _uiState.update { it.copy(isDocumentsExpanded = !it.isDocumentsExpanded) }
    }

    fun setScheduleViewMode(mode: ScheduleViewMode) {
        _uiState.update { it.copy(scheduleViewMode = mode) }
    }

    fun selectDay(dayIndex: Int) {
        _uiState.update { it.copy(selectedDayIndex = dayIndex.coerceIn(0, currentWeek.days.lastIndex)) }
    }

    fun stepWeek(delta: Int) = openScheduleWeek(LocalDate.parse(currentWeek.id).plusWeeks(delta.toLong()))

    fun goToTodayMonday() = openScheduleWeek(academic.referenceWeek, day = 0)

    private fun openScheduleWeek(date: LocalDate, day: Int? = null) {
        val state = _uiState.value
        if (state.isScheduleLoading || state.isPeriodLoading || !academic.includesAcademicWeek(date)) return
        val slot = academic.weeks.indexOfFirst { it.id == date.toString() }
        if (slot >= 0) {
            selectScheduleWeek(slot, day)
            return
        }
        val period = academic.periodId ?: return
        _uiState.update { it.copy(isScheduleLoading = true) }
        viewModelScope.launch {
            try {
                val access = repository.auth.access(academic.owner, recheck = true)
                    ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
                applySnapshot(repository.refresh(access, period, date))
                val index = academic.weeks.indexOfFirst { it.id == date.toString() }
                if (index >= 0) selectScheduleWeek(index, day)
            } catch (failure: CancellationException) {
                throw failure
            } catch (_: Exception) {
                showMessage("Conéctate a Internet para consultar una semana que aún no está descargada.")
            } finally {
                _uiState.update { it.copy(isScheduleLoading = false) }
            }
        }
    }

    fun selectAcademicPeriod(id: String) {
        val state = _uiState.value
        if (state.isPeriodLoading || state.isScheduleLoading || id == academic.periodId ||
            academic.selectablePeriods().none { it.id == id }) return
        if (state.hasUnsavedGradeChanges) {
            showMessage("Guarda o descarta el borrador de calificaciones antes de cambiar de período.")
            return
        }
        if (attendanceHasEdits(state)) {
            showMessage("Guarda o restablece las marcas de asistencia antes de cambiar de período.")
            return
        }
        _uiState.update { it.copy(isPeriodLoading = true) }
        viewModelScope.launch {
            try {
                val owner = academic.owner
                val updated = try {
                    val access = repository.auth.access(owner, recheck = true)
                        ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
                    repository.refresh(access, id)
                } catch (failure: IOException) {
                    repository.cached(owner, id) ?: throw failure
                } catch (failure: SupabaseFailure) {
                    if (failure.status < 500) throw failure
                    repository.cached(owner, id) ?: throw failure
                }
                chosenPeriodId = id
                applySnapshot(updated)
            } catch (failure: CancellationException) {
                throw failure
            } catch (_: IOException) {
                showMessage("Conéctate a Internet para consultar otro período.")
            } catch (_: Exception) {
                showMessage("No se pudo consultar el período seleccionado.")
            } finally {
                _uiState.update { it.copy(isPeriodLoading = false) }
            }
        }
    }

    private fun attendanceHasEdits(state: AcademicUiState): Boolean {
        val slot = state.activeAttendanceSlot ?: return false
        val base = attendanceBase ?: return false
        val queued = lastQueuedAttendance?.takeIf { it.sessionKey == slot.sessionKey }
        val original = queued?.statuses ?: attendanceStatuses(base, slot)
        val notes = queued?.notes ?: base.attendance[slot.sessionKey]?.notes.orEmpty()
        return state.attendanceDraft != original ||
            state.attendanceNotesDraft.filterValues { it.isNotBlank() } != notes.filterValues { it.isNotBlank() }
    }

    fun refreshSchedule() {
        if (_uiState.value.isScheduleLoading || _uiState.value.isPeriodLoading) return
        viewModelScope.launch {
            _uiState.update { it.copy(isScheduleLoading = true, syncMode = SyncMode.SYNCING) }
            try {
                val access = repository.auth.access(academic.owner, recheck = true)
                    ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
                repository.sync(academic.owner)
                applySnapshot(repository.refresh(access, chosenPeriodId, LocalDate.parse(currentWeek.id)))
                _uiState.update { it.copy(syncMode = SyncMode.SYNCED) }
                refreshOutbox()
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: AccessDenied) {
                onAccessLost(failure.message.orEmpty())
            } catch (_: IOException) {
                _uiState.update { it.copy(syncMode = SyncMode.OFFLINE) }
            } catch (_: Exception) {
                _uiState.update { it.copy(syncMode = SyncMode.ERROR) }
            } finally {
                _uiState.update { it.copy(isScheduleLoading = false) }
            }
        }
    }

    private fun selectScheduleWeek(index: Int, day: Int?) {
        _uiState.update { state ->
            val slots = academic.scheduleSlotsByWeek[academic.weeks[index].id].orEmpty()
            state.copy(
                selectedWeekIndex = index,
                selectedDayIndex = (day ?: state.selectedDayIndex).coerceAtMost(academic.weeks[index].days.lastIndex),
                selectedDetailSlot = slots.firstOrNull { it.isCurrentSession && it.ownClass }
                    ?: slots.firstOrNull { it.ownClass },
                showDetailSheet = false,
            )
        }
    }

    fun onClassSlotClicked(slot: ScheduleSlot, isExpandedTablet: Boolean) {
        if (slot.assignment == null) return
        _uiState.update { state ->
            state.copy(
                selectedDetailSlot = slot,
                showDetailSheet = !isExpandedTablet
            )
        }
    }

    fun dismissDetailSheet() {
        _uiState.update { it.copy(showDetailSheet = false) }
    }

    // --------------------------------------------------------
    // Asistencia (4 estados: P, AT, FI, FJ + notas + mensual + trimestral)
    // --------------------------------------------------------
    fun openAttendanceStandalone(courseId: String? = null) {
        val state = _uiState.value
        if (state.currentScreen == AppScreen.ASISTENCIA && courseId == null) return
        pushScreen(AppScreen.ASISTENCIA, NavTab.ASISTENCIA)
        _uiState.update { it.copy(attendanceByJourney = false, attendanceCourseId = courseId, absenceGroup = courseId,
            attendanceOpenedFromSchedule = false, activeAttendanceSlot = null) }
        consultAttendanceDate(todayInEcuador(), refresh = false)
    }

    fun selectAttendanceDate(date: LocalDate) = consultAttendanceDate(date, refresh = true)

    private fun consultAttendanceDate(date: LocalDate, refresh: Boolean) {
        val state = _uiState.value
        if (state.isScheduleLoading || state.isPeriodLoading) return
        if (!state.attendanceByJourney && attendanceHasEdits(state)) {
            showMessage("Guarda los cambios de la clase antes de consultar otra fecha.")
            return
        }
        val oldAssignment = state.activeAttendanceSlot?.assignment?.id
        attendanceBase = null
        _uiState.update { it.copy(attendanceDate = date, activeAttendanceSlot = null, attendanceLookupError = null,
            attendanceDraft = emptyMap(), attendanceNotesDraft = emptyMap()) }
        if (state.attendanceByJourney || academic.attendanceDateNotice(date) != null) return
        val period = academic.periodId ?: return
        val cachedWeek = academic.weeks.any { it.id == date.monday().toString() }
        fun selectClass() {
            val classes = academic.attendanceClasses(date, state.attendanceCourseId)
            val slot = classes.firstOrNull { it.assignment?.id == oldAssignment && it.enabled }
                ?: classes.firstOrNull { it.isCurrentSession && it.enabled }
                ?: classes.firstOrNull { it.enabled } ?: classes.firstOrNull()
            if (slot != null) prepareAttendanceScreen(slot, fromSchedule = state.attendanceOpenedFromSchedule)
        }
        if (cachedWeek && !refresh) {
            selectClass()
            return
        }
        _uiState.update { it.copy(isScheduleLoading = true) }
        viewModelScope.launch {
            try {
                val access = repository.auth.access(academic.owner, recheck = true)
                    ?: throw AccessDenied("Verifica nuevamente tu cuenta docente.")
                applySnapshot(repository.refresh(access, period, date))
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: AccessDenied) {
                _uiState.update { it.copy(attendanceLookupError = failure.message) }
                return@launch
            } catch (_: Exception) {
                _uiState.update { it.copy(attendanceLookupError = if (cachedWeek)
                    "Mostrando el horario descargado. No se pudo actualizar esta fecha."
                    else "No se pudo consultar esta fecha. Comprueba tu conexión y vuelve a pulsar Ir.") }
            } finally {
                _uiState.update { it.copy(isScheduleLoading = false) }
            }
            if (_uiState.value.currentScreen == AppScreen.ASISTENCIA && !_uiState.value.attendanceByJourney) selectClass()
        }
    }

    fun selectAttendanceSlot(slot: ScheduleSlot) {
        val state = _uiState.value
        if (slot.sessionKey == state.activeAttendanceSlot?.sessionKey) return
        if (attendanceHasEdits(state)) return showMessage("Guarda los cambios antes de seleccionar otra clase.")
        prepareAttendanceScreen(slot, fromSchedule = state.attendanceOpenedFromSchedule)
    }

    fun openAttendanceForSlot(slot: ScheduleSlot) {
        _uiState.update { it.copy(attendanceByJourney = false, attendanceCourseId = null, absenceGroup = null,
            attendanceLookupError = null, showStudentsSheet = false, studentsSheetAttendanceSlot = null) }
        prepareAttendanceScreen(slot, fromSchedule = true)
    }

    private fun attendanceStatuses(data: AcademicData, slot: ScheduleSlot): Map<String, PrototypeAttendanceStatus> = buildMap {
        if (slot.enabled) data.studentsForSlot(slot).filter { it.enrolled }.forEach {
            put(it.id, PrototypeAttendanceStatus.PRESENT)
        }
        putAll(data.attendance[slot.sessionKey]?.statuses.orEmpty())
    }

    private fun prepareAttendanceScreen(slot: ScheduleSlot, fromSchedule: Boolean) {
        if (!slot.ownClass) return
        attendanceBase = academic
        lastQueuedAttendance = null
        if (slot.assignment == null) return
        _uiState.update { state ->
            val existing = state.savedAttendance[slot.sessionKey]
            val initialDraft = attendanceStatuses(academic, slot)
            val initialNotes = existing?.notes ?: emptyMap()
            val updatedStack = if (state.currentScreen != AppScreen.ASISTENCIA) {
                (state.navBackStack + (state.currentScreen to state.activeNavTab)).takeLast(12)
            } else state.navBackStack
            state.copy(
                navBackStack = updatedStack,
                currentScreen = AppScreen.ASISTENCIA,
                activeNavTab = NavTab.ASISTENCIA,
                attendanceOpenedFromSchedule = fromSchedule,
                attendanceViewTab = AttendanceViewTab.REGISTER,
                attendanceSearchQuery = "",
                attendanceDateLabel = humanDate(slot.date),
                attendanceDate = LocalDate.parse(slot.date),
                attendanceTrimester = trimesterFor(slot.trimesterNumber),
                activeAttendanceSlot = slot,
                attendanceDraft = initialDraft,
                attendanceNotesDraft = initialNotes,
                showDetailSheet = false
            )
        }
    }

    fun selectAttendanceViewTab(tab: AttendanceViewTab) {
        _uiState.update { it.copy(attendanceViewTab = tab) }
    }

    fun updateAttendanceSearch(query: String) {
        _uiState.update { it.copy(attendanceSearchQuery = query) }
    }

    fun selectAttendanceTrimester(trimester: Trimester) {
        _uiState.update { it.copy(attendanceTrimester = trimester) }
    }

    fun selectAttendanceAssignment(assignmentId: String) {
        val state = _uiState.value
        val date = state.attendanceDate ?: todayInEcuador()
        val matchSlot = academic.attendanceClasses(date).firstOrNull { it.assignment?.id == assignmentId }
            ?: academic.scheduleSlotsByWeek.values.flatten().lastOrNull {
                it.ownClass && it.assignment?.id == assignmentId && it.date <= todayInEcuador().toString()
            } ?: run {
            showMessage("No hay sesiones de esta asignatura en el horario descargado. Consulta otra fecha con Ir.")
            return
        }
        selectAttendanceSlot(matchSlot)
        selectAttendanceViewTab(state.attendanceViewTab)
    }

    fun setStudentAttendance(studentId: String, status: PrototypeAttendanceStatus) {
        _uiState.update { state ->
            val slot = state.activeAttendanceSlot ?: return@update state
            if (!slot.enabled || hasPendingAttendance(slot) || (attendanceBase ?: academic).studentsForSlot(slot).none { it.id == studentId && it.enrolled }) return@update state
            val updated = state.attendanceDraft.toMutableMap()
            updated[studentId] = status
            state.copy(attendanceDraft = updated)
        }
    }

    fun setStudentAttendanceNote(studentId: String, note: String) {
        _uiState.update { state ->
            val slot = state.activeAttendanceSlot ?: return@update state
            if (!slot.enabled || hasPendingAttendance(slot) || (attendanceBase ?: academic).studentsForSlot(slot).none { it.id == studentId && it.enrolled }) return@update state
            val updated = state.attendanceNotesDraft.toMutableMap()
            if (note.isBlank()) updated.remove(studentId) else updated[studentId] = note.trim()
            state.copy(attendanceNotesDraft = updated)
        }
    }

    fun markAllPresent() {
        _uiState.update { state ->
            val slot = state.activeAttendanceSlot ?: return@update state
            if (!slot.enabled || hasPendingAttendance(slot)) return@update state
            val reset = (attendanceBase ?: academic).studentsForSlot(slot).filter { it.enrolled }.associate { it.id to PrototypeAttendanceStatus.PRESENT }
            state.copy(attendanceDraft = reset)
        }
    }

    fun saveAttendance() {
        val state = _uiState.value
        val slot = state.activeAttendanceSlot ?: return
        if (!slot.enabled || academic.slot(slot.sessionKey)?.enabled != true)
            return showMessage(academic.slot(slot.sessionKey)?.attendanceBlockReason
                ?: "La clase ya no está habilitada. Actualiza la fecha con Ir.")
        if (hasPendingAttendance(slot)) return showMessage("Revisa el guardado pendiente de esta clase en Sincronización.")
        viewModelScope.launch {
            try {
                repository.queueAttendance(attendanceBase ?: academic, slot, state.attendanceDraft, state.attendanceNotesDraft)
                if (_uiState.value.activeAttendanceSlot?.sessionKey == slot.sessionKey) {
                    lastQueuedAttendance = AttendanceRecord(slot.sessionKey, state.attendanceDraft, state.attendanceNotesDraft,
                        savedAtLabel = state.attendanceDateLabel, trimester = state.attendanceTrimester)
                }
                if (state.attendanceOpenedFromSchedule) navigateBack()
                showMessage("Asistencia guardada en el dispositivo, pendiente de sincronizar.")
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: AccessDenied) {
                showMessage(failure.message.orEmpty())
            } catch (_: Exception) {
                showMessage("No se pudo guardar la asistencia en el dispositivo.")
            }
        }
    }

    fun slotStatus(slot: ScheduleSlot, savedMap: Map<String, AttendanceRecord>): SlotStatus {
        return when {
            slot.officialHasMarks || savedMap[slot.sessionKey]?.statuses?.isNotEmpty() == true -> SlotStatus.REGISTERED
            slot.isCurrentSession && slot.enabled -> SlotStatus.PENDING_CURRENT
            else -> SlotStatus.UPCOMING
        }
    }

    private fun pendingAttendancePayload(slot: ScheduleSlot): JSONObject? =
        pending.firstOrNull { (_, record) -> record.text("rpc") == CLASS_ATTENDANCE_RPC &&
            (record.text("target") == slot.sessionKey ||
                record.text("attendance_identity") == academic.classAttendanceIdentity(slot)) }
            ?.second?.optJSONObject("payload")?.optJSONObject("p_marcas")

    fun hasPendingAttendance(slot: ScheduleSlot) = pendingAttendancePayload(slot) != null

    fun displayAttendanceStatuses(slot: ScheduleSlot): Map<String, PrototypeAttendanceStatus> {
        val local = pendingAttendancePayload(slot) ?: return _uiState.value.attendanceDraft
        return buildMap {
            putAll(attendanceStatuses(academic, slot))
            for (id in local.keys()) {
                val mark = local.getJSONObject(id).text("estado")
                PrototypeAttendanceStatus.entries.firstOrNull { it.code == mark }?.let { put(id, it) }
            }
        }
    }

    fun displayAttendanceNotes(slot: ScheduleSlot): Map<String, String> {
        val local = pendingAttendancePayload(slot) ?: return _uiState.value.attendanceNotesDraft
        return academic.attendance[slot.sessionKey]?.notes.orEmpty() + local.keys().asSequence().associateWith {
            local.getJSONObject(it).optString("observacion")
        }
    }

    fun openDayAbsence(group: String? = null, date: String? = null) {
        val state = _uiState.value
        if (state.currentScreen == AppScreen.ASISTENCIA && attendanceHasEdits(state))
            return showMessage("Guarda los cambios de la clase antes de abrir Ausencia por jornada.")
        pushScreen(AppScreen.ASISTENCIA, NavTab.ASISTENCIA)
        _uiState.update { it.copy(absenceGroup = group, attendanceCourseId = group, activeAttendanceSlot = null,
            attendanceByJourney = true, attendanceOpenedFromSchedule = false,
            attendanceLookupError = null, attendanceDate = date?.let(LocalDate::parse) ?: todayInEcuador()) }
    }

    fun showClassAttendance() {
        val state = _uiState.value
        if (!state.attendanceByJourney) return
        val date = state.attendanceDate ?: todayInEcuador()
        _uiState.update { it.copy(attendanceByJourney = false, attendanceOpenedFromSchedule = false) }
        consultAttendanceDate(date, refresh = false)
    }

    suspend fun journeyRoster(group: AttendanceGroup, date: LocalDate) = repository.journeyRoster(academic, group, date)
    suspend fun dayAbsenceDetails(selection: DayAbsenceSelection) = repository.dayAbsenceDetails(academic, selection)
    suspend fun confirmDayAbsence(preview: DayAbsencePreview, mark: DayAttendanceMark, replace: Boolean): Int =
        repository.confirmDayAbsence(academic, preview, mark, replace).also { refreshSchedule() }
    suspend fun reverseDayAbsence(selection: DayAbsenceSelection, event: DayAbsenceEvent): Int =
        repository.reverseDayAbsence(academic, selection, event).also { refreshSchedule() }

    // --------------------------------------------------------
    // Calificaciones (numérico + perfiles cualitativos)
    // --------------------------------------------------------
    fun selectGradeAssignment(assignmentId: String) {
        if (_uiState.value.let { it.selectedGradeAssignmentId == assignmentId && !it.showAnnualGradeSummary }) return
        _uiState.update { state ->
            if (state.hasUnsavedGradeChanges) state.copy(gradeNotice = "Guarda el borrador antes de cambiar de curso o asignatura.")
            else state.copy(selectedGradeAssignmentId = assignmentId, showAnnualGradeSummary = false,
                gradeNotice = null, annualGradeError = null, selectedGradeProfile = academic.contract(assignmentId).profile)
        }
        if (!_uiState.value.showAnnualGradeSummary) annualJob?.cancel()
    }

    fun selectGradeTrimester(trimester: Trimester) {
        val state = _uiState.value
        if (state.selectedGradeTrimester == trimester && !state.showAnnualGradeSummary) return
        _uiState.update {
            if (it.hasUnsavedGradeChanges) it.copy(gradeNotice = "Guarda el borrador antes de cambiar de trimestre.")
            else it.copy(selectedGradeTrimester = trimester, showAnnualGradeSummary = false, gradeNotice = null, annualGradeError = null)
        }
        if (!_uiState.value.showAnnualGradeSummary) annualJob?.cancel()
    }

    private val annual = MutableStateFlow<AnnualGradebook?>(null)
    private val savingAnnual = MutableStateFlow(false)
    val annualSaving = savingAnnual.asStateFlow()
    val annualGrades = annual.asStateFlow()
    private var annualJob: kotlinx.coroutines.Job? = null

    fun toggleAnnualGradeSummary(show: Boolean) {
        if (savingAnnual.value) return
        if (_uiState.value.hasUnsavedGradeChanges) {
            _uiState.update { it.copy(gradeNotice = "Guarda el borrador antes de consultar el cierre anual.") }
            return
        }
        if (_uiState.value.showAnnualGradeSummary == show && annualJob?.isActive == true) return
        _uiState.update { it.copy(showAnnualGradeSummary = show, annualGradeError = null, gradeNotice = null) }
        annualJob?.cancel()
        annual.value = null
        if (!show) return
        val assignment = _uiState.value.selectedGradeAssignmentId
        annualJob = viewModelScope.launch {
            try {
                annual.value = repository.annualGrades(academic, assignment)
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: AccessDenied) {
                _uiState.update { it.copy(annualGradeError = failure.message ?: "Tu sesión no tiene acceso al cierre anual.") }
            } catch (_: Exception) {
                _uiState.update { it.copy(annualGradeError = "No se pudo cargar el cierre anual. Comprueba tu conexión y vuelve a intentarlo.") }
            }
        }
    }

    fun saveRemedialGrade(student: String, value: String, onResult: (String?) -> Unit) {
        val book = annual.value ?: return
        val state = _uiState.value
        if (savingAnnual.value || !state.showAnnualGradeSummary || !book.allowsRemedial ||
            book.grades.none { it.id == student && it.eligible }) return
        val data = academic
        savingAnnual.value = true
        viewModelScope.launch {
            val message = try {
                val result = repository.saveRemedialGrade(data, state.selectedGradeAssignmentId, book.revision, student, value)
                if (academic.owner == data.owner && academic.periodId == data.periodId && _uiState.value.showAnnualGradeSummary &&
                    _uiState.value.selectedGradeAssignmentId == state.selectedGradeAssignmentId) annual.value = result
                null
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: SupabaseFailure) {
                when (failure.code) {
                    "40001" -> "El cierre cambió. Cierra este cuadro y actualiza el cuaderno antes de volver a editar."
                    "42501" -> "Tu cuenta ya no puede guardar supletorios para esta asignatura."
                    "P0001" -> "El período, el cierre o el estudiante ya no permite esta operación. Actualiza el cuaderno."
                    else -> "El servidor no confirmó el guardado. Actualiza el cuaderno antes de volver a intentarlo."
                }
            } catch (_: Exception) {
                "No se pudo confirmar el guardado. Comprueba tu conexión y actualiza el cuaderno."
            } finally {
                savingAnnual.value = false
            }
            onResult(message)
        }
    }

    fun selectGradeProfile(profile: GradebookProfileType) {
        _uiState.update { it.copy(selectedGradeProfile = profile) }
    }

    fun updateNumericGradeCell(studentId: String, columnId: String, value: Double?) {
        if (gradeBase == null) gradeBase = academic
        _uiState.update { state ->
            val key = NotebookKeys.notebookKey(state.selectedGradeAssignmentId, state.selectedGradeTrimester)
            val currentNotebook = state.draftNumericGrades[key].orEmpty().toMutableMap()
            val cellKey = GradeCalculator.cellKey(studentId, columnId)
            currentNotebook[cellKey] = value
            val updatedDraft = state.draftNumericGrades.toMutableMap()
            updatedDraft[key] = currentNotebook
            state.copy(
                draftNumericGrades = updatedDraft,
                hasUnsavedGradeChanges = true
            )
        }
    }

    fun addGradeColumn(title: String, category: AssessmentCategory) {
        val cleanTitle = title.trim()
        if (cleanTitle.isEmpty()) return
        _uiState.update { state ->
            val key = NotebookKeys.notebookKey(state.selectedGradeAssignmentId, state.selectedGradeTrimester)
            val currentCols = state.gradeColumnsByKey[key].orEmpty()
            val newCol = GradeColumn(
                id = "col_${System.currentTimeMillis()}",
                title = cleanTitle,
                shortTitle = "${category.shortLabel} ${currentCols.count { it.category == category } + 1}",
                category = category,
                isProtected = false
            )
            val updatedCols = state.gradeColumnsByKey.toMutableMap()
            updatedCols[key] = currentCols + newCol
            state.copy(
                gradeColumnsByKey = updatedCols,
                hasUnsavedGradeChanges = true,
                snackbarMessage = "Insumo «$cleanTitle» agregado al borrador"
            )
        }
    }

    fun renameGradeColumn(columnId: String, newTitle: String) {
        val clean = newTitle.trim()
        if (clean.isEmpty()) return
        _uiState.update { state ->
            val key = NotebookKeys.notebookKey(state.selectedGradeAssignmentId, state.selectedGradeTrimester)
            val updatedList = state.gradeColumnsByKey[key].orEmpty().map { col ->
                if (col.id == columnId && !col.isProtected) col.copy(title = clean) else col
            }
            val updatedMap = state.gradeColumnsByKey.toMutableMap()
            updatedMap[key] = updatedList
            state.copy(
                gradeColumnsByKey = updatedMap,
                hasUnsavedGradeChanges = true,
                snackbarMessage = "Actividad renombrada en borrador"
            )
        }
    }

    fun updateQualitativeEntry(studentId: String, code: String, skillNote: String, observation: String) {
        _uiState.update { state ->
            val assignment = academic.assignments.firstOrNull { it.id == state.selectedGradeAssignmentId }
                ?: academic.assignments.first()
            val key = NotebookKeys.qualitativeKey(
                state.selectedGradeProfile,
                assignment.courseId,
                state.selectedGradeTrimester
            )
            val currentMap = state.draftQualitativeEntries[key].orEmpty().toMutableMap()
            currentMap[studentId] = QualitativeEntry(code, skillNote, observation)
            val updatedDraft = state.draftQualitativeEntries.toMutableMap()
            updatedDraft[key] = currentMap
            state.copy(
                draftQualitativeEntries = updatedDraft,
                hasUnsavedGradeChanges = true
            )
        }
    }

    fun updateCostaGrade(notebook: CostaNotebook, body: JSONObject) {
        if (savingGrade || notebook.target in costaQueued.value) return
        val originalRevision = costaDraft.value?.arguments?.optInt("p_revision")
        if (originalRevision != null && originalRevision != body.optInt("p_revision")) return
        val changed = body.toString() != notebook.initial.toString()
        costaDraft.value = if (changed) GradeWrite(notebook.target, notebook.rpc, body) else null
        _uiState.update { it.copy(hasUnsavedGradeChanges = changed) }
    }

    fun saveGrades() = persistGrades {}

    private fun persistGrades(onSaved: () -> Unit) {
        val state = _uiState.value
        if (!state.hasUnsavedGradeChanges || savingGrade) return
        val modern = costaDraft.value
        savingGrade = true
        viewModelScope.launch {
            try {
                val key = NotebookKeys.notebookKey(state.selectedGradeAssignmentId, state.selectedGradeTrimester)
                val write = modern ?: (gradeBase ?: academic).prepareGradeWrite(state.selectedGradeAssignmentId, state.selectedGradeTrimester,
                    state.draftNumericGrades[key].orEmpty()) ?: throw AccessDenied("Este cuaderno todavía está en consulta.")
                repository.enqueue(academic.owner, "calificaciones", write.target, write.rpc, write.arguments)
                gradeBase = null
                if (modern != null) costaDraft.value = null
                _uiState.update { it.copy(hasUnsavedGradeChanges = false,
                    gradeNotice = if (modern == null) "Calificaciones guardadas en el dispositivo, pendientes de sincronizar." else null) }
                onSaved()
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: AccessDenied) {
                _uiState.update { it.copy(gradeNotice = failure.message) }
            } catch (failure: IllegalArgumentException) {
                _uiState.update { it.copy(gradeNotice = failure.message) }
            } catch (_: Exception) {
                _uiState.update { it.copy(gradeNotice = "No se pudieron guardar las calificaciones en el dispositivo.") }
            } finally {
                savingGrade = false
            }
        }
    }

    // --------------------------------------------------------
    // Estudiantes (solo consulta)
    // --------------------------------------------------------
    fun selectCourseFilter(courseId: String) {
        _uiState.update { state ->
            val firstStudent = academic.studentsForCourse(courseId).firstOrNull()?.id
            state.copy(
                selectedCourseFilterId = courseId,
                detailStudentId = firstStudent ?: state.detailStudentId
            )
        }
    }

    fun updateStudentSearch(query: String) {
        _uiState.update { it.copy(studentSearchQuery = query) }
    }

    fun selectStudentDossier(studentId: String?) {
        _uiState.update { it.copy(selectedStudentId = studentId) }
    }

    fun openStudentDocument(courseId: String, studentId: String, type: DocumentType) {
        academic.studentDocumentIssue(courseId, studentId, type)?.let { return showMessage(it) }
        val group = academic.attendanceGroups.first { it.key == courseId }
        val assignment = if (type.tutoringOnly) academic.assignments.firstOrNull { it.courseId == courseId }?.id
            else academic.documentSubjects(group, type).firstOrNull()?.id
        val screen = if (type.tutoringOnly) AppScreen.CERTIFICADOS else AppScreen.REPORTE_NOTAS
        requestNavigation(screen, NavTab.MAS) {
            _uiState.update { it.copy(detailAssignmentId = assignment.orEmpty(), detailStudentId = studentId,
                studentDocumentCourseId = courseId) }
            pushScreen(screen, NavTab.MAS)
        }
    }

    fun openDetailNotesForStudent(courseId: String, studentId: String) {
        val assignmentId = academic.assignments.firstOrNull { it.courseId == courseId }?.id ?: ""
        _uiState.update { state ->
            state.copy(
                selectedCourseFilterId = courseId,
                detailAssignmentId = assignmentId,
                detailStudentId = studentId
            )
        }
        openScreen(AppScreen.DETALLE_NOTAS, NavTab.MAS)
    }

    // --------------------------------------------------------
    // Vista previa autorizada y enlaces de la web
    // --------------------------------------------------------
    private val detail = MutableStateFlow<GradeReport?>(null)
    val gradeReport = detail.asStateFlow()
    private var reportJob: kotlinx.coroutines.Job? = null
    private var shareJob: kotlinx.coroutines.Job? = null

    fun selectDetailAssignment(assignmentId: String) {
        val courseId = academic.assignments.firstOrNull { it.id == assignmentId }?.courseId ?: return
        val firstStudent = academic.studentsForCourse(courseId).firstOrNull { it.enrolled }?.id
        _uiState.update { it.copy(detailAssignmentId = assignmentId, detailStudentId = firstStudent) }
    }

    fun selectDetailTrimester(trimester: Trimester) {
        _uiState.update { it.copy(detailTrimester = trimester) }
    }

    fun selectDetailStudent(studentId: String) {
        _uiState.update { it.copy(detailStudentId = studentId) }
    }

    fun loadGradeReport(assignment: String, student: String, term: Trimester) {
        reportJob?.cancel()
        shareJob?.cancel()
        detail.value = null
        _uiState.update { it.copy(shareLinkState = ShareLinkState()) }
        if (assignment.isEmpty() || student.isEmpty()) return
        reportJob = viewModelScope.launch {
            try {
                detail.value = repository.gradeReport(academic, assignment, student, term)
            } catch (failure: CancellationException) {
                throw failure
            } catch (_: Exception) {
                showMessage("No se pudo cargar el detalle autorizado. Comprueba tu conexión y la selección.")
            }
        }
    }

    fun generateShareLink(assignment: String, student: String, term: Trimester) {
        val version = detail.value?.version ?: return
        if (shareJob?.isActive == true) return
        shareJob = viewModelScope.launch {
            try {
                val (url, expires) = repository.shareGradeReport(academic, assignment, student, term, version)
                _uiState.update { it.copy(shareLinkState = ShareLinkState(isActive = true, url = url,
                    createdAtLabel = "Vence el ${expires.take(10)}")) }
            } catch (failure: CancellationException) {
                throw failure
            } catch (failure: SupabaseFailure) {
                showMessage(when (failure.code) {
                    "40001", "PT409" -> "Las notas cambiaron. Actualiza la vista previa."
                    "PT412" -> "Los enlaces públicos de notas aún no están habilitados para este período de QA."
                    "42501" -> "Tu cuenta no puede compartir las notas de esta matrícula y asignatura."
                    else -> "No se pudo crear el enlace."
                })
            } catch (_: Exception) {
                showMessage("No se pudo crear el enlace.")
            }
        }
    }

    fun markShareLinkCopied() = showMessage("Enlace copiado al portapapeles.")

    fun deactivateShareLink(assignment: String, student: String, term: Trimester) {
        if (shareJob?.isActive == true) return
        shareJob = viewModelScope.launch {
            try {
                repository.revokeGradeReport(academic, assignment, student, term)
                _uiState.update { it.copy(shareLinkState = ShareLinkState()) }
                detail.value = detail.value?.copy(expires = null)
                showMessage("Enlace revocado.")
            } catch (failure: CancellationException) {
                throw failure
            } catch (_: Exception) {
                showMessage("No se pudo revocar el enlace.")
            }
        }
    }

    // --------------------------------------------------------
    // Boletines PDF, Certificados e Historial Documental
    // --------------------------------------------------------
    fun selectReportType(type: ReportType) {
        _uiState.update { it.copy(selectedReportType = type) }
    }

    fun selectReportPeriod(period: ReportPeriod) {
        _uiState.update { it.copy(selectedReportPeriod = period) }
    }

    fun addDocumentHistoryRecord(record: GeneratedDocumentRecord) {
        _uiState.update { state ->
            state.copy(
                documentHistory = listOf(record) + state.documentHistory.take(29),
                snackbarMessage = "${record.typeLabel} registrado en esta sesión"
            )
        }
    }

    fun updateHistorySearch(query: String) {
        _uiState.update { it.copy(historySearchQuery = query) }
    }

    fun selectHistoryFilter(filter: HistoryFilter) {
        _uiState.update { it.copy(historyFilter = filter) }
    }

    fun reopenDocumentInBoletines(record: GeneratedDocumentRecord) {
        if (record.pdfFilePath == null) {
            showMessage("El historial conserva el evento. El archivo original no está disponible para descarga.")
            return
        }
        _uiState.update { it.copy(selectedCourseFilterId = record.courseId, detailStudentId = record.studentId,
            selectedReportType = record.reportType, selectedReportPeriod = record.reportPeriod) }
        openScreen(AppScreen.CONSULTA_BOLETIN_LOCAL, NavTab.MAS)
    }

    suspend fun documentRoster(type: DocumentType, group: AttendanceGroup, subject: DocumentSubject?): List<com.example.model.Student> {
        val data = academic
        val period = data.periodId ?: throw AccessDenied("Selecciona el período lectivo.")
        if (group !in data.attendanceGroups || (type.tutoringOnly && !group.tutor) ||
            (!type.tutoringOnly && subject !in data.documentSubjects(group, type))) {
            throw AccessDenied("No tienes acceso al grupo seleccionado.")
        }
        val access = documentAccess(data)
        return repository.documentos.roster(access.token, period, group, type.tutoringOnly, subject?.code)
    }

    suspend fun documentSignatures(type: DocumentType, group: AttendanceGroup, subject: DocumentSubject?) =
        academic.let { data ->
            val period = data.periodId ?: throw AccessDenied("Selecciona el período lectivo.")
            val access = documentAccess(data)
            repository.documentos.signatures(access.token, period, type, group, subject?.code)
        }

    suspend fun documentSnapshot(selection: DocumentSelection): DocumentSnapshot {
        val data = academic
        validateDocument(data, selection)
        val access = documentAccess(data)
        return repository.documentos.snapshot(access.token, selection,
            Trimester.entries.mapNotNull(data::termId))
    }

    suspend fun documentParents(snapshot: DocumentSnapshot): List<DocumentParent> {
        val data = academic
        validateDocument(data, snapshot.selection)
        if (!snapshot.selection.type.isLearning) return emptyList()
        return repository.documentos.parents(documentAccess(data).token, checkNotNull(snapshot.selection.student))
    }

    suspend fun documentLink(snapshot: DocumentSnapshot, action: DocumentLinkAction, parent: DocumentParent?) =
        repository.documentos.link(documentAccess(academic.also { validateDocument(it, snapshot.selection) }).token,
            snapshot, action, parent)

    private fun validateDocument(data: AcademicData, selection: DocumentSelection) {
        val group = selection.group
        val type = selection.type
        if (selection.period != data.periodId || group !in data.attendanceGroups ||
            selection.cut !in data.documentCuts(type, group) || (type.roster && selection.student.isNullOrEmpty()) ||
            (type.tutoringOnly && !group.tutor) || (!type.tutoringOnly && data.documentSubjects(group, type).none {
                it.id == selection.assignment && it.code == selection.subject
            })) {
            throw AccessDenied("La selección documental ya no está disponible.")
        }
    }

    private suspend fun documentAccess(data: AcademicData) =
        repository.auth.access(data.owner, recheck = true)?.takeIf { it.scoped }
            ?: throw AccessDenied("Ingresa con OAuth institucional para consultar y emitir documentos.")

    // --------------------------------------------------------
    // Sincronización y cuenta
    // --------------------------------------------------------
    fun retrySync() = refreshSchedule()

    fun resolveConflict(target: String) {
        viewModelScope.launch {
            try {
                repository.resolveWithServer(academic.owner, target)
                showMessage("Se conservó el registro del servidor.")
            } catch (failure: CancellationException) {
                throw failure
            } catch (_: Exception) {
                showMessage("No se pudo recuperar la versión del servidor.")
            }
        }
    }

    fun updatePreferences(transform: (PersonalPreferences) -> PersonalPreferences) {
        val next = transform(_uiState.value.personalPreferences)
        viewModelScope.launch { repository.savePreferences(academic.owner, next) }
    }

    fun signOut() = onSignOut()

    // --------------------------------------------------------
    // Hojas modales y Snackbar
    // --------------------------------------------------------
    fun toggleSyncSheet(show: Boolean) {
        _uiState.update { it.copy(showSyncSheet = show) }
    }

    fun toggleProfileSheet(show: Boolean) {
        _uiState.update { it.copy(showProfileSheet = show) }
    }

    fun toggleWorkloadSheet(show: Boolean) {
        _uiState.update { it.copy(showWorkloadSheet = show) }
    }

    fun openStudentsSheet(courseId: String? = null) {
        _uiState.update { state ->
            state.copy(
                showStudentsSheet = true,
                showDetailSheet = false,
                studentsSheetAttendanceSlot = state.selectedDetailSlot?.takeIf { slot ->
                    state.currentScreen == AppScreen.HORARIO && slot.ownClass && slot.assignment?.courseId == courseId
                },
                selectedCourseFilterId = courseId ?: state.selectedCourseFilterId
            )
        }
    }

    fun dismissStudentsSheet() {
        _uiState.update { it.copy(showStudentsSheet = false, studentsSheetAttendanceSlot = null) }
    }

    fun showMessage(message: String) {
        _uiState.update { it.copy(snackbarMessage = message) }
    }

    fun consumeSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    init {
        viewModelScope.launch {
            repository.preferences(data.owner).collect { preferences ->
                _uiState.update { it.copy(personalPreferences = preferences) }
            }
        }
        viewModelScope.launch {
            repository.updates(data.owner).collect { operations ->
                pending = operations
                outboxLoaded = true
                costaQueued.value = operations.mapNotNull { (_, op) ->
                    val target = op.getString("target")
                    if (target.startsWith("costa:")) target to op.getJSONObject("payload") else null
                }.toMap()
                repository.cached(data.owner, academic.periodId)?.let { cached ->
                    if (!_uiState.value.isPeriodLoading && !hasLocalEdits() && cached.periodId == academic.periodId &&
                        cached.updatedAt > academic.updatedAt) applySnapshot(cached)
                }
                refreshOutbox()
            }
        }
    }
}
