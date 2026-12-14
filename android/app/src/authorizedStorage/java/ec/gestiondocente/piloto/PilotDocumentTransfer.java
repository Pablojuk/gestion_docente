package ec.gestiondocente.piloto;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.os.Process;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;

/** UI-owned transfer. System activities have only the specific handoff explicitly authorized before the lock. */
final class PilotDocumentTransfer implements AutoCloseable {
    private static final String PDF = "application/pdf";
    private static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final String BASE = "https://documentos.invalid/";
    private static final String POLICY = "<meta http-equiv=\"Content-Security-Policy\" "
        + "content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">";
    private static final int MAX_REPORT = 2 * 1024 * 1024;
    private static final int MAX_ARTIFACT = 24 * 1024 * 1024;
    private static final long PREPARE_MS = 25_000;
    private static final long HANDOFF_MS = 180_000;

    private final Activity activity;
    private final Context app;
    private final File cache;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Operation current;

    interface Picker {
        void start(PluginCall call, Intent intent);
    }

    private static final class Operation {
        final PluginCall call;
        final String action, title, mime, extension;
        final BooleanSupplier open, samePermit;
        final AtomicBoolean cancelled = new AtomicBoolean();
        File file;
        AlertDialog dialog;
        WebView web;
        PrintJob printJob;
        Runnable timeout;
        boolean handedOff, copying, replied;

        Operation(PluginCall call, String action, boolean excel, BooleanSupplier open, BooleanSupplier samePermit) {
            this.call = call;
            this.action = action;
            this.title = fileTitle(call.getString("title", ""));
            this.mime = excel ? XLSX : PDF;
            this.extension = excel ? ".xlsx" : ".pdf";
            this.open = open;
            this.samePermit = samePermit;
        }
    }

    PilotDocumentTransfer(Activity activity) {
        this.activity = activity;
        app = activity.getApplicationContext();
        cache = new File(app.getCacheDir(), PilotDocumentProvider.DIRECTORY);
        worker.execute(() -> PilotDocumentProvider.clean(cache, System.currentTimeMillis()));
    }

    void output(PluginCall call, BooleanSupplier open, BooleanSupplier samePermit, Picker picker) {
        if (current != null) {
            call.reject("Finaliza la vista o la exportación anterior.", "DOCUMENT_BUSY");
            return;
        }
        String action = call.getString("action", "");
        boolean excel = "saveExcel".equals(action) || "shareExcel".equals(action);
        Operation op = new Operation(call, action, excel, open, samePermit);
        switch (action) {
            case "preview", "print" -> {
                String html = call.getString("html");
                if (html == null || html.isEmpty() || html.length() > MAX_REPORT) { error(call); return; }
                current = op;
                view(op, html);
            }
            case "savePdf", "sharePdf", "saveExcel", "shareExcel" -> {
                JSONObject pdf = call.getObject("pdf");
                String workbook = call.getString("base64");
                if (excel ? workbook == null || workbook.length() > PilotExcelDocument.MAX_BASE64
                        : pdf == null || pdf.toString().length() > MAX_REPORT) {
                    error(call);
                    return;
                }
                current = op;
                timeout(op, PREPARE_MS);
                worker.execute(() -> {
                    File file = null;
                    try { file = create(op, excel ? null : pdf, workbook); }
                    catch (IOException | JSONException | RuntimeException ignored) { /* No document payload in logs. */ }
                    File prepared = file;
                    handler.post(() -> handOff(op, prepared, picker));
                });
            }
            default -> error(call);
        }
    }

    private File create(Operation op, JSONObject pdf, String workbook) throws IOException, JSONException {
        if (op.cancelled.get() || (!cache.exists() && !cache.mkdir())) throw new IOException("Export unavailable");
        PilotDocumentProvider.clean(cache, System.currentTimeMillis());
        File file = new File(cache, UUID.randomUUID() + op.extension);
        boolean prepared = false;
        try (FileOutputStream target = new FileOutputStream(file)) {
            if (pdf == null) target.write(PilotExcelDocument.decode(workbook));
            else try (PilotPdfDocument writer = new PilotPdfDocument(op.title, pdf.getBoolean("landscape"),
                    () -> !op.cancelled.get())) {
                writer.write(pdf.getJSONArray("blocks"), target);
            }
            prepared = !op.cancelled.get() && file.length() > 0 && file.length() <= MAX_ARTIFACT;
            if (!prepared) throw new IOException("Export unavailable");
            return file;
        } finally {
            if (!prepared) file.delete();
        }
    }

    private void view(Operation op, String html) {
        try {
            String safeHtml = "<!doctype html>" + POLICY + html;
            WebView web = new WebView(activity);
            op.web = web;
            WebSettings settings = web.getSettings();
            settings.setJavaScriptEnabled(false);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setBlockNetworkLoads(true);
            settings.setDomStorageEnabled(false);
            settings.setSupportMultipleWindows(false);
            settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(true);
            settings.setBuiltInZoomControls(true);
            settings.setDisplayZoomControls(false);
            web.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView ignored, WebResourceRequest request) {
                    return true;
                }

                @Override public WebResourceResponse shouldInterceptRequest(WebView ignored, WebResourceRequest request) {
                    // The document CSP allows embedded images only. The WebView has no native bridge.
                    if (request.isForMainFrame() && BASE.equals(request.getUrl().toString())) {
                        return new WebResourceResponse("text/html", "UTF-8",
                            new ByteArrayInputStream(safeHtml.getBytes(StandardCharsets.UTF_8)));
                    }
                    if ("data".equals(request.getUrl().getScheme())) return null;
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", null,
                        new ByteArrayInputStream(new byte[0]));
                }

                @Override public void onPageFinished(WebView source, String url) {
                    if (!BASE.equals(url) || current != op || op.replied || op.handedOff) return;
                    if (!active(op)) abort(op);
                    else if ("print".equals(op.action)) print(op);
                    else {
                        clearTimeout(op);
                        resolve(op, "opened");
                    }
                }

                @Override public boolean onRenderProcessGone(WebView source, RenderProcessGoneDetail detail) {
                    abort(op);
                    return true;
                }
            });
            if ("preview".equals(op.action)) {
                op.dialog = new AlertDialog.Builder(activity).setTitle(op.title).setView(web)
                    .setPositiveButton("Cerrar", (dialog, which) -> {}).create();
                op.dialog.setOnDismissListener(dialog -> dispose(op));
                op.dialog.show();
                if (op.dialog.getWindow() != null) op.dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            } else {
                web.measure(View.MeasureSpec.makeMeasureSpec(1024, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(768, View.MeasureSpec.EXACTLY));
                web.layout(0, 0, 1024, 768);
            }
            timeout(op, PREPARE_MS);
            web.loadDataWithBaseURL(BASE, safeHtml, "text/html", "UTF-8", null);
        } catch (RuntimeException failure) {
            abort(op);
        }
    }

    private void print(Operation op) {
        PrintManager manager = activity.getSystemService(PrintManager.class);
        if (manager == null) { abort(op); return; }
        try {
            PrintDocumentAdapter adapter = op.web.createPrintDocumentAdapter(op.title);
            op.handedOff = true;
            timeout(op, HANDOFF_MS);
            PrintAttributes.MediaSize paper = PrintAttributes.MediaSize.ISO_A4;
            op.printJob = manager.print(op.title, new PrintDocumentAdapter() {
                @Override public void onStart() { if (!op.cancelled.get()) adapter.onStart(); }

                @Override public void onLayout(PrintAttributes old, PrintAttributes updated, CancellationSignal cancel,
                        LayoutResultCallback callback, Bundle options) {
                    if (op.cancelled.get() || !op.samePermit.getAsBoolean()) callback.onLayoutCancelled();
                    else adapter.onLayout(old, updated, cancel, callback, options);
                }

                @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor target, CancellationSignal cancel,
                        WriteResultCallback callback) {
                    if (op.cancelled.get() || !op.samePermit.getAsBoolean()) callback.onWriteCancelled();
                    else adapter.onWrite(pages, target, cancel, callback);
                }

                @Override public void onFinish() {
                    if (!op.cancelled.get()) {
                        adapter.onFinish();
                        op.printJob = null;
                        dispose(op);
                    }
                }
            }, new PrintAttributes.Builder().setMediaSize(op.call.getBoolean("landscape", false)
                ? paper.asLandscape() : paper).build());
            if (op.printJob == null) abort(op);
            else resolve(op, "opened");
        } catch (RuntimeException failure) {
            abort(op);
        }
    }

    private void handOff(Operation op, File file, Picker picker) {
        if (file == null || !active(op)) {
            if (file != null) file.delete();
            abort(op);
            return;
        }
        op.file = file;
        op.handedOff = true;
        try {
            if (op.action.startsWith("save")) {
                timeout(op, HANDOFF_MS);
                picker.start(op.call, new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(op.mime)
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, op.title + op.extension));
                return;
            }
            Uri uri = FileProvider.getUriForFile(app, app.getPackageName() + PilotDocumentProvider.AUTHORITY,
                file, op.title + op.extension);
            Intent send = new Intent(Intent.ACTION_SEND).setType(op.mime).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri("Documento", uri));
            activity.startActivity(Intent.createChooser(send, "Compartir documento"));
            op.file = null;
            handler.postDelayed(() -> {
                app.revokeUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                file.delete();
            }, PilotDocumentProvider.SHARE_MS);
            resolve(op, "chooser");
            dispose(op);
        } catch (RuntimeException failure) {
            abort(op);
        }
    }

    void picked(PluginCall call, ActivityResult result) {
        Operation op = current;
        if (op == null || call == null || !op.call.getCallbackId().equals(call.getCallbackId()) ||
            !op.handedOff || !op.action.startsWith("save") || op.copying) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            resolve(op, "cancelled");
            dispose(op);
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        KeyguardManager keyguard = activity.getSystemService(KeyguardManager.class);
        if (uri == null || !"content".equals(uri.getScheme()) || (keyguard != null && keyguard.isDeviceLocked()) ||
            app.checkUriPermission(uri, Process.myPid(), Process.myUid(), Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                != PackageManager.PERMISSION_GRANTED || !op.samePermit.getAsBoolean()) {
            abort(op);
            return;
        }
        op.copying = true;
        File prepared = op.file;
        worker.execute(() -> {
            boolean success = copy(op, prepared, uri);
            handler.post(() -> {
                if (success) {
                    resolve(op, "saved");
                    dispose(op);
                } else abort(op);
            });
        });
    }

    private boolean copy(Operation op, File prepared, Uri uri) {
        if (op.cancelled.get()) return false;
        try (FileInputStream source = new FileInputStream(prepared);
                OutputStream target = app.getContentResolver().openOutputStream(uri, "wt")) {
            if (target == null) return false;
            byte[] buffer = new byte[8192];
            int size;
            while ((size = source.read(buffer)) != -1) {
                if (op.cancelled.get()) return false;
                target.write(buffer, 0, size);
            }
            target.flush();
            return true;
        } catch (IOException | RuntimeException failure) {
            return false;
        }
    }

    private boolean active(Operation op) {
        return current == op && !op.cancelled.get() && op.open.getAsBoolean() && current == op;
    }

    void relock() {
        if (current != null && (!current.handedOff || !current.samePermit.getAsBoolean())) abort(current);
    }

    private void timeout(Operation op, long millis) {
        clearTimeout(op);
        op.timeout = () -> abort(op);
        handler.postDelayed(op.timeout, millis);
    }

    private void clearTimeout(Operation op) {
        if (op.timeout != null) handler.removeCallbacks(op.timeout);
        op.timeout = null;
    }

    private void abort(Operation op) {
        if (current != op) return;
        if (!op.replied) {
            op.replied = true;
            error(op.call);
        }
        if (op.printJob != null) {
            PrintJob pending = op.printJob;
            op.printJob = null;
            try { pending.cancel(); }
            catch (RuntimeException ignored) { /* Android owns an already dispatched job. */ }
        }
        dispose(op);
    }

    private void dispose(Operation op) {
        if (current != op) return;
        current = null;
        op.cancelled.set(true);
        clearTimeout(op);
        if (!op.replied) resolve(op, "cancelled");
        if (op.dialog != null) op.dialog.dismiss();
        if (op.web != null) {
            if (op.web.getParent() instanceof ViewGroup parent) parent.removeView(op.web);
            op.web.stopLoading();
            op.web.destroy();
        }
        if (op.file != null) op.file.delete();
    }

    private static void resolve(Operation op, String status) {
        if (!op.replied) {
            op.replied = true;
            op.call.resolve(new JSObject().put("status", status));
        }
    }

    private static void error(PluginCall call) {
        call.reject("No se pudo abrir o exportar el documento. Comprueba el acceso y el destino.", "DOCUMENT_OUTPUT");
    }

    static String fileTitle(String title) {
        String clean = title.replaceAll("[^\\p{L}\\p{N} ._-]", " ").replaceAll("[ .]+$", "").trim();
        return clean.isEmpty() ? "Documento" : clean.substring(0, clean.offsetByCodePoints(0,
            Math.min(96, clean.codePointCount(0, clean.length()))));
    }

    @Override public void close() {
        if (current != null) abort(current);
        worker.shutdownNow();
    }
}
