package com.example

import com.example.auth.AccessDenied
import com.example.data.AcademicData
import com.example.data.AgendaEvent
import com.example.data.DayAbsencePreview
import com.example.data.DayAbsenceSelection
import com.example.data.DayAttendanceMark
import com.example.data.agendaEvents
import com.example.data.classAttendanceIdentity
import com.example.data.classAttendanceWrite
import com.example.data.remote.attendanceWasSaved
import com.example.data.scheduleTime
import com.example.model.PrototypeAttendanceStatus
import com.example.data.ecuador
import java.time.LocalDate
import java.time.Clock
import java.time.Instant
import java.time.ZoneId
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AttendanceA5Test {
    @Test fun keepsIdenticalOrdinalsAndTheRecessForEachShift() {
        val book = snapshot()
        val slots = book.scheduleSlotsByWeek.getValue("2026-05-04")
        val events = agendaEvents(slots, 0)
        val classes = events.filterIsInstance<AgendaEvent.Class>()
        val recesses = events.filterIsInstance<AgendaEvent.Pause>()
        assertEquals(listOf(1, 1, 2, 3), classes.map { it.slot.periodNumber })
        assertEquals(listOf("09:45–10:15", "10:30–11:30"), recesses.map {
            "${scheduleTime(it.pause.startMinute)}–${scheduleTime(it.pause.endMinute)}"
        })
        assertEquals(listOf("a1", "a-other", "a2", "a1"), classes.map { it.slot.assignment!!.id })
        val tutor = classes.first { it.slot.assignment!!.id == "a-other" }.slot
        assertTrue(tutor.tutorClass)
        assertFalse(tutor.enabled)
        assertFalse(tutor.ownClass)
        assertFalse(book.assignments.any { it.id == "a-other" })
        assertEquals(events.size, events.distinctBy(AgendaEvent::key).size)
    }

    @Test fun usesTheSessionIdInsteadOfGuessingFromOneHourAndRetainsTheOriginalIdentity() {
        val data = snapshot()
        val slot = data.slot("b1/2026-05-04")!!
        val body = data.classAttendanceWrite(slot, mapOf(
            "m1" to PrototypeAttendanceStatus.LATE, "m2" to PrototypeAttendanceStatus.PRESENT,
            "moved" to PrototypeAttendanceStatus.JUSTIFIED_ABSENT,
        ), mapOf("m1" to " Retardo "))
        assertEquals("oficial", body.getString("p_id"))
        assertEquals("marcar", body.getString("p_accion"))
        assertEquals(2, body.getInt("p_revision"))
        assertEquals(1, body.getJSONObject("p_marcas").length())
        assertEquals("AT", body.getJSONObject("p_marcas").getJSONObject("m1").getString("estado"))
        assertEquals("Retardo", body.getJSONObject("p_marcas").getJSONObject("m1").getString("observacion"))
        assertEquals(data.classAttendanceIdentity(slot), data.classAttendanceIdentity(slot.copy(blockId = "nuevo-bloque")))
        assertNotEquals(data.classAttendanceIdentity(slot), data.classAttendanceIdentity(slot.copy(periodNumber = 3)))
        assertTrue(attendanceWasSaved("teacher", body, JSONObject("""{"id":"oficial","fecha":"2026-05-04","revision":3,
            "actualizado_por":"teacher","marcas_asistencia":[{"matricula_id":"m1","estado":"AT","observacion":"Retardo"}]}""")))
        assertThrows(AccessDenied::class.java) {
            data.classAttendanceWrite(slot.copy(sessionId = "desconocida"),
                mapOf("m1" to PrototypeAttendanceStatus.LATE), emptyMap())
        }
    }

    @Test fun excludesSuspendedClassesAndDatesOutsideThePeriod() {
        val data = snapshot()
        val slots = data.scheduleSlotsByWeek.getValue("2026-05-11")
        val events = agendaEvents(slots, 0)
        val suspended = events.filterIsInstance<AgendaEvent.Class>().first { it.slot.suspended }.slot
        assertEquals("Suspensión escolar", suspended.exceptionReason)
        assertFalse(suspended.enabled)
        assertEquals(listOf(645), events.filterIsInstance<AgendaEvent.Pause>().map(AgendaEvent.Pause::start))
        assertFalse(data.includesAcademicWeek(LocalDate.parse("2026-04-20")))
        assertTrue(data.includesAcademicWeek(LocalDate.parse("2026-05-11")))
        assertEquals(listOf("m1", "m2"), data.ownAttendanceRoster(data.attendanceGroups.first { it.tutor },
            LocalDate.parse("2026-05-04")).map { it.id })
        assertEquals(listOf("m1"), data.ownAttendanceRoster(data.attendanceGroups.first { it.tutor },
            LocalDate.parse("2026-05-18")).map { it.id })
    }

    @Test fun requiresAcknowledgementAndKeepsTheServerPreviewRevisionUnchanged() {
        val book = snapshot()
        val selected = DayAbsenceSelection(book.attendanceGroups.first { it.tutor }, "m1", LocalDate.parse("2026-05-04"))
        val preview = DayAbsencePreview.from(selected, JSONObject("""{"revision":"opaque-revision","alcance":"Tutoría","sesiones":[
            {"sesion":"1","hora":1,"asignatura":"Matemática","anterior":{"estado":"P","observacion":""}},
            {"sesion":"2","hora":2,"asignatura":"Lengua","anterior":null}]}"""))
        val mark = DayAttendanceMark("FJ", "Solicitud de prueba")
        assertEquals(1, preview.replacements(mark))
        assertTrue(preview.changes(mark))
        assertThrows(IllegalArgumentException::class.java) { preview.confirmation(mark, replace = false) }
        val arguments = preview.confirmation(mark, replace = true)
        assertEquals("opaque-revision", arguments.getString("p_revision"))
        assertEquals("2026-05-04", arguments.getString("p_fecha"))
        assertEquals("m1", arguments.getString("p_matricula"))
        assertTrue(arguments.getBoolean("p_confirmar"))
        assertThrows(IllegalArgumentException::class.java) {
            preview.confirmation(DayAttendanceMark("AT", ""), replace = true)
        }
    }

    @Test fun plannedCostaAllowsAuthorizedHistoricalSessionsAndExplainsTheOtherClasses() {
        val data = snapshot().raw
        data.getJSONObject("period").put("estado", "planificado").put("modelo_evaluacion", "costa_2027")
        val costa = AcademicData(data)
        val date = LocalDate.parse("2026-05-04")
        val classes = costa.attendanceClasses(date, "CUR-001/A")
        assertEquals(listOf("b1", "b3"), classes.map { it.blockId })
        assertTrue(classes.first().enabled)
        assertNull(classes.first().attendanceBlockReason)
        assertFalse(classes.last().enabled)
        assertTrue(classes.last().attendanceBlockReason.orEmpty().contains("Rectorado"))
        assertTrue(costa.slot("b1/2026-05-11")!!.attendanceBlockReason.orEmpty().contains("suspendida"))
        assertEquals(null, costa.attendanceDateNotice(date))
        assertTrue(costa.attendanceDateNotice(date.minusDays(1)).orEmpty().contains("empieza"))
        val earlier = AcademicData(data, clock = Clock.fixed(Instant.parse("2026-05-03T19:00:00Z"), ecuador))
        assertNull(earlier.attendanceDateNotice(date))
        assertTrue(earlier.attendanceDateNotice(date, forJourney = true).orEmpty().contains("futura"))
        assertFalse(earlier.attendanceClasses(date, "CUR-001/A").first().enabled)

        data.getJSONObject("period").put("estado", "cerrado")
        val historical = AcademicData(data)
        assertFalse(historical.attendanceClasses(date, "CUR-001/A").first().enabled)
        assertNotNull(historical.attendance[classes.first().sessionKey])
    }

    @Test fun respectsTheCostaStartDateAndUsesTheOfficialSessionForAllFourMarks() {
        val raw = JSONObject(snapshot().raw.toString().replace("2026-05-04", "2027-05-03")
            .replace("2027-02-28", "2028-02-15"))
        raw.getJSONObject("period").put("anio_inicio", 2027).put("anio_fin", 2028)
            .put("estado", "planificado").put("modelo_evaluacion", "costa_2027")
        val date = LocalDate.parse("2027-05-03")
        fun at(time: String) = AcademicData(raw, clock = Clock.fixed(Instant.parse(time), ZoneId.of("America/Guayaquil")))
        assertTrue(at("2026-12-30T17:00:00Z").attendanceClasses(date).first()
            .attendanceBlockReason.orEmpty().contains("futura"))
        val current = at("2027-05-03T16:00:00Z")
        val classWithSession = current.attendanceClasses(date).first()
        assertTrue(classWithSession.enabled)
        assertTrue(current.attendanceClasses(date).last().attendanceBlockReason.orEmpty().contains("Rectorado"))
        PrototypeAttendanceStatus.entries.forEach { mark ->
            val write = current.classAttendanceWrite(classWithSession, mapOf("m1" to mark), mapOf("m1" to "QA"))
            assertEquals("oficial", write.getString("p_id"))
            assertEquals(2, write.getInt("p_revision"))
            assertEquals(mark.code, write.getJSONObject("p_marcas").getJSONObject("m1").getString("estado"))
        }
    }

    private fun snapshot(): AcademicData {
        val root = JSONObject("""
          {
            "identity":{"owner":"teacher","name":"Docente","email":"prof@example.test"},"updated":1,"scopedAgenda":true,
            "period":{"id_periodo":"costa","anio_inicio":2026,"anio_fin":2027,"fecha_inicio":"2026-05-04",
              "fecha_fin":"2027-02-28","estado":"activo","modelo_evaluacion":"vigente"},
            "firstWeek":"2026-05-04","terms":[{"id_trimestre":"t1","numero":1,"fecha_inicio":"2026-05-04","fecha_fin":"2026-08-08"}],
            "assignments":[
              {"id_asignacion":"a1","curso_id":"CUR-001","paralelo_id":"A","asignatura_id":"ASIG-001",
                "curso":{"nombre":"5.º EGB","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}},
              {"id_asignacion":"a2","curso_id":"CUR-004","paralelo_id":"A","asignatura_id":"ASIG-001",
                "curso":{"nombre":"8.º EGB","nivel":"EGB"},"paralelo":{"nombre":"A"},"materia":{"nombre":"Matemática"}}
            ],
            "attendanceTutors":[{"curso_id":"CUR-001","paralelo_id":"A","curso_nombre":"5.º EGB","paralelo_nombre":"A"}],
            "rosters":{"a1":[{"id":"m1","nombre":"Primera","editable":true,"vigencias":[{"desde":"2026-05-04","hasta":null}]},
              {"id":"m2","nombre":"Segunda","editable":true,"vigencias":[{"desde":"2026-05-04","hasta":"2026-05-12"}]},
              {"id":"moved","nombre":"Trasladada","editable":false,"vigencias":[{"desde":"2026-05-04","hasta":"2026-05-05"}]}]},
            "attendance":{"a1":[{"id":"oficial","fecha":"2026-05-04","hora":1,"revision":2,"trimestre_id":"t1",
               "marcas_asistencia":[{"matricula_id":"m1","estado":"FI","observacion":""},{"matricula_id":"m2","estado":"P","observacion":""}]}]}
          }
        """)
        val events = org.json.JSONArray()
        fun add(id: String, assignment: String, course: String, day: String, ordinal: Int, start: Int, pause: Int, stop: Int,
                own: Boolean = true, suspended: Boolean = false, session: String? = null) {
            val tutor = course == "CUR-001"
            val shift = if (tutor) "escolar" else "colegio"
            events.put(JSONObject("""{"fecha":"$day","ordinal":$ordinal,"inicio":$start,"fin":${start+45},"bloque_id":"$id",
                "propia":$own,"tutoria":$tutor,"asignacion_id":"$assignment","curso_id":"$course","paralelo_id":"A",
                "asignatura_id":"ASIG-001","curso_nombre":"EGB","paralelo_nombre":"A","asignatura_nombre":"Asignatura",
                "jornada_id":"$shift","jornada_nombre":"$shift","trimestre_id":"t1","habilitada":${!suspended},"suspendida":$suspended,
                "pausas":[{"nombre":"Recreo","tipo":"recreo","inicio":$pause,"fin":$stop}]}""").apply {
                if (session != null) put("sesion_id", session)
                if (suspended) put("motivo", "Suspensión escolar")
            })
        }
        add("b1", "a1", "CUR-001", "2026-05-04", 1, 450, 585, 615, session = "oficial")
        add("b3", "a1", "CUR-001", "2026-05-04", 3, 540, 585, 615)
        add("b2", "a2", "CUR-004", "2026-05-04", 2, 500, 630, 690)
        add("t1", "a-other", "CUR-001", "2026-05-04", 1, 460, 585, 615, own = false)
        add("b1", "a1", "CUR-001", "2026-05-11", 1, 450, 585, 615, suspended = true)
        add("b2", "a2", "CUR-004", "2026-05-11", 2, 515, 645, 705)
        root.put("classes", events)
        return AcademicData(root, offline = true)
    }
}
