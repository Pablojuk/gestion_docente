package com.example

import android.print.PrintAttributes
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.example.data.AttendanceGroup
import com.example.data.DocumentCut
import com.example.data.DocumentSelection
import com.example.data.DocumentSnapshot
import com.example.data.DocumentType
import com.example.ui.screens.DocumentPreview
import com.example.ui.screens.PrintableDocument
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DocumentPreviewA6Test {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    @Test fun rendersPackagedHtmlAndOpensTheA4PrintJob() {
        val selection = DocumentSelection("p", DocumentType.SUBJECT,
            AttendanceGroup("CUR-001", "A", "5.º A", false), "a", "ASIG-001", "m",
            DocumentCut("t1", "Trimestre 1", 1))
        val snapshot = DocumentSnapshot(selection, "asignatura-parcial", JSONObject("""
            {"clase":"asignatura","alumno":"Estudiante de prueba","curso":"5.º EGB","paralelo":"A","asignatura":"Matemáticas",
              "docentes":"Docente de prueba","institucion":"Institución de prueba","anio_inicio":2027,"anio_fin":2028,
              "trimestre":"Trimestre 1","parcial":1,"elemental":false,"cualitativa":false,"editable":false,
              "insumos":[{"id":"a","titulo":"Actividad real de prueba","tipo":"aporte","parcial":1}],
              "notas":{"a":850},"mejoras":{},"textos":null}
        """), true, "revision", listOf(null,null))
        val ready = AtomicReference<PrintableDocument?>()
        compose.setContent { DocumentPreview(snapshot, { ready.set(it) }, Modifier.fillMaxSize()) }
        compose.waitUntil(timeoutMillis = 20_000) { ready.get() != null }
        val job = compose.runOnUiThread { checkNotNull(ready.get()).print(compose.activity) }
        try {
            assertNotNull(job.id)
            assertTrue(job.info.label.contains("reporte", ignoreCase = true))
            job.info.attributes?.mediaSize?.let { assertEquals(PrintAttributes.MediaSize.ISO_A4, it) }
        } finally {
            job.cancel()
        }
    }
}
