package com.example.data

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import androidx.core.content.FileProvider
import androidx.core.content.ContextCompat
import com.example.R
import java.io.File
import java.io.FileOutputStream

/**
 * Generador local real de PDFs de consulta docente utilizando [PdfDocument] nativo de Android.
 * Guarda únicamente en `cacheDir/teacher_pdfs/` (sin permisos amplios de almacenamiento)
 * y siempre estampa de forma visible: "RESUMEN DE CONSULTA DOCENTE".
 */
object TeacherPdf {

    fun generate(
        context: Context,
        fileName: String,
        title: String,
        subtitle: String,
        metaLines: List<String>,
        tableHeaders: List<String>,
        tableRows: List<List<String>>,
        footerNote: String
    ): File {
        val dir = File(context.cacheDir, "teacher_pdfs").apply { mkdirs() }
        val safeName = fileName.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(48)
        val outFile = File(dir, "${safeName}_${java.util.UUID.randomUUID()}.pdf")

        require(tableRows.size <= 26)
        val pdf = PdfDocument()
        try {
            val pageInfo = PdfDocument.PageInfo.Builder(595, 842, 1).create() // A4 aprox. 72dpi
            val page = pdf.startPage(pageInfo)
            val canvas: Canvas = page.canvas

            val bgPaint = Paint().apply { color = Color.WHITE }
            canvas.drawRect(0f, 0f, 595f, 842f, bgPaint)

            val bannerPaint = Paint().apply { color = Color.parseColor("#FEF3DC") }
            val bannerBorder = Paint().apply {
                color = Color.parseColor("#F4D595")
                style = Paint.Style.STROKE
                strokeWidth = 1.2f
            }
            val primaryPaint = Paint().apply { color = Color.parseColor("#1B4F9C") }
            val textDark = Paint().apply {
                color = Color.parseColor("#142136")
                textSize = 10.5f
                isAntiAlias = true
            }
            val textBold = Paint().apply {
                color = Color.parseColor("#142136")
                textSize = 11f
                isFakeBoldText = true
                isAntiAlias = true
            }
            val textMuted = Paint().apply {
                color = Color.parseColor("#4C607A")
                textSize = 9.5f
                isAntiAlias = true
            }
            val warnText = Paint().apply {
                color = Color.parseColor("#7D4D00")
                textSize = 10.5f
                isFakeBoldText = true
                isAntiAlias = true
                textAlign = Paint.Align.CENTER
            }
            val linePaint = Paint().apply {
                color = Color.parseColor("#D7E2F1")
                strokeWidth = 0.8f
            }

            // Banda superior de advertencia
            canvas.drawRoundRect(36f, 26f, 559f, 52f, 6f, 6f, bannerPaint)
            canvas.drawRoundRect(36f, 26f, 559f, 52f, 6f, 6f, bannerBorder)
            canvas.drawText("RESUMEN DE CONSULTA DOCENTE", 297.5f, 43f, warnText)

            // Cabecera institucional
            canvas.drawRoundRect(36f, 66f, 559f, 128f, 8f, 8f, primaryPaint)
            val headerTitle = Paint().apply {
                color = Color.WHITE
                textSize = 14f
                isFakeBoldText = true
                isAntiAlias = true
            }
            val headerSub = Paint().apply {
                color = Color.parseColor("#DCE9FB")
                textSize = 10f
                isAntiAlias = true
            }
            ContextCompat.getDrawable(context, R.drawable.escudo_ueeh)?.let { shield ->
                val maxSize = 46
                val scale = maxSize.toFloat() / maxOf(shield.intrinsicWidth, shield.intrinsicHeight)
                val width = (shield.intrinsicWidth * scale).toInt()
                val height = (shield.intrinsicHeight * scale).toInt()
                val left = 49 + (maxSize - width) / 2
                val top = 74 + (maxSize - height) / 2
                shield.setBounds(left, top, left + width, top + height)
                shield.draw(canvas)
            }
            canvas.drawText("Unidad Educativa Emiliano Hinostroza", 108f, 90f, headerTitle)
            canvas.drawText("AMIE 01H01289 · San Salvador de Cañaribamba, Santa Isabel, Azuay", 108f, 108f, headerSub)
            canvas.drawText(title, 108f, 122f, headerSub)

            var y = 152f
            canvas.drawText(subtitle, 36f, y, textBold)
            y += 18f
            metaLines.forEach { line ->
                canvas.drawText(line, 36f, y, textMuted)
                y += 14f
            }
            y += 10f

            // Tabla de datos
            val colCount = tableHeaders.size.coerceAtLeast(1)
            val tableWidth = 523f
            val colWidth = tableWidth / colCount
            val headerBg = Paint().apply { color = Color.parseColor("#EAF2FC") }
            canvas.drawRect(36f, y - 14f, 559f, y + 8f, headerBg)
            tableHeaders.forEachIndexed { idx, header ->
                canvas.drawText(header.take(18), 42f + idx * colWidth, y, textBold)
            }
            y += 22f

            val maxRows = tableRows.take(26)
            maxRows.forEachIndexed { rIdx, row ->
                if (rIdx % 2 == 1) {
                    val stripe = Paint().apply { color = Color.parseColor("#F7F9FC") }
                    canvas.drawRect(36f, y - 12f, 559f, y + 7f, stripe)
                }
                row.forEachIndexed { cIdx, cell ->
                    canvas.drawText(cell.take(22), 42f + cIdx * colWidth, y, textDark)
                }
                canvas.drawLine(36f, y + 7f, 559f, y + 7f, linePaint)
                y += 20f
            }

            // Pie de página
            canvas.drawLine(36f, 782f, 559f, 782f, linePaint)
            canvas.drawText(footerNote, 36f, 800f, textMuted)
            canvas.drawText("Resumen de trabajo docente · Sin firma institucional.", 36f, 814f, textMuted)

            pdf.finishPage(page)
            FileOutputStream(outFile).use { stream ->
                pdf.writeTo(stream)
            }
            return outFile
        } finally {
            pdf.close()
        }
    }

    fun preview(context: Context, file: File): Boolean = try {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/pdf")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        context.startActivity(intent)
        true
    } catch (_: Exception) {
        false
    }

    fun sharePdf(context: Context, file: File, subject: String): Boolean {
        return try {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )
            val chooser = pdfShareChooser(uri, subject).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(chooser)
            true
        } catch (_: Exception) {
            false
        }
    }
}


internal fun pdfShareChooser(uri: android.net.Uri, subject: String? = null): Intent {
    require(uri.scheme == "content")
    val send = Intent(Intent.ACTION_SEND).apply {
        type = "application/pdf"
        subject?.let { putExtra(Intent.EXTRA_SUBJECT, it) }
        putExtra(Intent.EXTRA_STREAM, uri)
        clipData = android.content.ClipData.newRawUri("Documento PDF", uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    return Intent.createChooser(send, "Compartir PDF").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
}
