package ec.gestiondocente.piloto;

import static org.junit.Assert.*;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.matcher.RootMatchers.isDialog;
import static androidx.test.espresso.matcher.ViewMatchers.withText;
import static androidx.test.espresso.matcher.ViewMatchers.isDisplayed;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.assertion.ViewAssertions.doesNotExist;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@RunWith(AndroidJUnit4.class)
public final class PilotDocumentOutputTest {
    @Test public void paginatesAndRendersLongDocumentsWithHeaders() throws Exception {
        Context context = PilotAuthSessionTest.context();
        JSONArray rows = new JSONArray().put(row(true, "Matrícula", "Promedio anual"));
        for (int i = 1; i <= 200; i++) rows.put(row(false, "Estudiante sintético Ñ " + i, "8,75"));
        JSONArray blocks = new JSONArray().put(new JSONObject().put("kind", "text")
            .put("text", "Educación básica · calificaciones verificadas").put("heading", true))
            .put(new JSONObject().put("kind", "table").put("columns", 2).put("rows", rows));
        File file = File.createTempFile("m7-doc-test", ".pdf", context.getCacheDir());
        try {
            try (PilotPdfDocument pdf = new PilotPdfDocument("Boletín anual", true, () -> true);
                    FileOutputStream target = new FileOutputStream(file)) {
                pdf.write(blocks, target);
            }
            try (PdfRenderer renderer = new PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY))) {
                assertTrue(renderer.getPageCount() >= 3);
                for (int i : new int[]{0, 1, renderer.getPageCount() - 1}) {
                    try (PdfRenderer.Page page = renderer.openPage(i)) {
                        assertEquals(842, page.getWidth());
                        assertEquals(595, page.getHeight());
                        Bitmap bitmap = Bitmap.createBitmap(page.getWidth(), page.getHeight(), Bitmap.Config.ARGB_8888);
                        try {
                            bitmap.eraseColor(Color.WHITE);
                            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            int ink = 0;
                            for (int y = 80; y < 160; y++) {
                                for (int x = 32; x < page.getWidth() - 32; x++) {
                                    if (bitmap.getPixel(x, y) != Color.WHITE) ink++;
                                }
                            }
                            assertTrue("Page contains academic rows", ink > 500);
                        } finally {
                            bitmap.recycle();
                        }
                    }
                }
            }
        } finally {
            file.delete();
        }
    }

    @Test public void xlsxRetainsUserTextWithoutAcceptingActiveParts() throws Exception {
        byte[] workbook = workbook("<worksheet><sheetData><row><c t='inlineStr'><is><t>=Literal Ñ</t></is></c>" +
            "<c><v>8.75</v></c></row></sheetData></worksheet>", "", false);
        assertArrayEquals(workbook, PilotExcelDocument.decode(encode(workbook)));
        byte[] formula = workbook("<worksheet><sheetData><row><c><f>1+1</f></c></row></sheetData></worksheet>", "", false);
        assertThrows(IOException.class, () -> PilotExcelDocument.decode(encode(formula)));
        byte[] extra = workbook("<worksheet/>", "", true);
        assertThrows(IOException.class, () -> PilotExcelDocument.decode(encode(extra)));
        byte[] external = workbook("<worksheet/>",
            "<Relationship TargetMode='External' Target='https://example.invalid/file'/>", false);
        assertThrows(IOException.class, () -> PilotExcelDocument.decode(encode(external)));
    }

    @Test public void temporaryProviderOnlyOpensFreshReadOnlyDocuments() throws Exception {
        Context context = PilotAuthSessionTest.context();
        File directory = new File(context.getCacheDir(), PilotDocumentProvider.DIRECTORY);
        assertTrue(directory.exists() || directory.mkdir());
        File file = new File(directory, java.util.UUID.randomUUID() + ".pdf");
        try {
            try (FileOutputStream out = new FileOutputStream(file)) { out.write('%'); }
            var authority = context.getPackageName() + PilotDocumentProvider.AUTHORITY;
            var uri = FileProvider.getUriForFile(context, authority, file, "Boletín.pdf");
            try (var read = context.getContentResolver().openFileDescriptor(uri, "r")) { assertNotNull(read); }
            assertThrows(FileNotFoundException.class, () -> context.getContentResolver().openFileDescriptor(uri, "rw"));
            assertTrue(file.setLastModified(System.currentTimeMillis() - PilotDocumentProvider.SHARE_MS));
            assertThrows(FileNotFoundException.class, () -> context.getContentResolver().openFileDescriptor(uri, "r"));
            assertFalse(file.exists());
        } finally {
            file.delete();
        }
    }

    @Test public void testAuthorizedPreviewIsAvailableAndClosesOnLock() throws Exception {
        String title = "Vista sintética de asistencia";
        var opened = new CompletableFuture<String>();
        var transfer = new java.util.concurrent.atomic.AtomicReference<PilotDocumentTransfer>();
        JSObject payload = new JSObject().put("action", "preview").put("title", title)
            .put("html", "<!doctype html><html lang='es'><h1>Asistencia anual</h1><p>Estudiante Ñ</p></html>");
        PluginCall call = new PluginCall(null, "PilotAuthorizedAttendance", "test", "nativeDocumentOutput", payload) {
            @Override public void resolve(JSObject result) { opened.complete(result.getString("status")); }
            @Override public void reject(String message, String code) { opened.completeExceptionally(new AssertionError(code)); }
        };
        try (ActivityScenario<MainActivity> activity = ActivityScenario.launch(MainActivity.class)) {
            activity.onActivity(screen -> {
                var controller = new PilotDocumentTransfer(screen);
                transfer.set(controller);
                controller.output(call, () -> true, () -> true, (pending, intent) -> fail("Unexpected picker"));
            });
            assertEquals("opened", opened.get(20, TimeUnit.SECONDS));
            onView(withText(title)).inRoot(isDialog()).check(matches(isDisplayed()));
            activity.onActivity(screen -> transfer.get().relock());
            onView(withText(title)).check(doesNotExist());
            activity.onActivity(screen -> transfer.get().close());
        }
    }

    private static JSONObject row(boolean header, String first, String second) throws Exception {
        return new JSONObject().put("header", header).put("cells", new JSONArray()
            .put(new JSONObject().put("start", 0).put("span", 1).put("text", first))
            .put(new JSONObject().put("start", 1).put("span", 1).put("text", second)));
    }

    private static String encode(byte[] bytes) { return Base64.encodeToString(bytes, Base64.NO_WRAP); }

    private static byte[] workbook(String sheet, String relationship, boolean extra) throws IOException {
        var bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            entry(zip, "[Content_Types].xml", "<Types/>");
            entry(zip, "_rels/.rels", "<Relationships/>");
            entry(zip, "xl/workbook.xml", "<workbook/>");
            entry(zip, "xl/_rels/workbook.xml.rels", "<Relationships>" + relationship + "</Relationships>");
            entry(zip, "xl/styles.xml", "<styleSheet/>");
            entry(zip, "xl/sharedStrings.xml", "<sst/>");
            entry(zip, "xl/worksheets/sheet1.xml", sheet);
            if (extra) entry(zip, "xl/unsupported.bin", "<x/>");
        }
        return bytes.toByteArray();
    }

    private static void entry(ZipOutputStream zip, String path, String value) throws IOException {
        zip.putNextEntry(new ZipEntry(path));
        zip.write(value.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }
}
