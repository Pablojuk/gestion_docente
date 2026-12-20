package com.example

import com.example.data.remote.attendanceWasSaved
import com.example.data.remote.notebookWasSaved
import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class WriteReceiptTest {
    @Test fun `attendance confirms only the authenticated writer and exact expected marks`() {
        val write = JSONObject("""{"p_revision":2,"p_id":"session","p_fecha":"2026-12-15",
            "p_marcas":{"mat-1":{"estado":"FJ","observacion":"Aviso"}}}""")
        val server = JSONObject("""{"revision":3,"id":"session","fecha":"2026-12-15","actualizado_por":"docente-1",
            "marcas_asistencia":[{"matricula_id":"mat-1","estado":"FJ","observacion":"Aviso"},
              {"matricula_id":"mat-2","estado":"P","observacion":""}]}""")
        assertTrue(attendanceWasSaved("docente-1", write, server))
        assertFalse(attendanceWasSaved("docente-2", write, server))
        assertFalse(attendanceWasSaved("docente-1", write, JSONObject(server.toString()).put("revision", 4)))
        assertFalse(attendanceWasSaved("docente-1", write, JSONObject(server.toString()).put("id", "different")))
        server.getJSONArray("marcas_asistencia").getJSONObject(0).put("observacion", "Otra")
        assertFalse(attendanceWasSaved("docente-1", write, server))
    }

    @Test fun `notebook confirmation compares all submitted fields ignoring JSON property order`() {
        val write = JSONObject("""{"p_revision":1,"p_insumos":[{"id":"a","tipo":"aporte"}],
          "p_notas":{"m1":{"a":800}},"p_mejoras":{},"p_proyecto_individual":{"m1":900}}""")
        val server = JSONObject("""{"revision":2,"actualizado_por":"docente-1","insumos":[{"tipo":"aporte","id":"a"}],
          "notas":{"m1":{"a":800}},"mejoras":{},"proyecto_individual":{"m1":900}}""")
        assertTrue(notebookWasSaved("docente-1", write, server))
        assertFalse(notebookWasSaved("docente-2", write, server))
        server.getJSONObject("proyecto_individual").put("m1", 899)
        assertFalse(notebookWasSaved("docente-1", write, server))
    }
}
