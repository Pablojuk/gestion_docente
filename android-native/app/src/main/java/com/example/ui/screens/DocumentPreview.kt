package com.example.ui.screens

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.print.PrintAttributes
import android.print.PrintManager
import android.print.PrintJob
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.example.data.DocumentLogo
import com.example.data.DocumentSnapshot
import java.io.ByteArrayInputStream
import java.io.IOException
import java.util.concurrent.atomic.AtomicReference
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import kotlin.coroutines.resume

private const val documentAssets = "https://appassets.androidplatform.net/a6/"
private const val enginePage = documentAssets + "engine.html"
private const val previewPage = documentAssets + "documento"

internal class PrintableDocument(private val view: WebView, val title: String, private val landscape: Boolean) {
    fun print(context: Context): PrintJob {
        val media = PrintAttributes.MediaSize.ISO_A4
        val attributes = PrintAttributes.Builder().setMediaSize(if (landscape) media.asLandscape() else media.asPortrait())
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS).setColorMode(PrintAttributes.COLOR_MODE_COLOR).build()
        val service = context.getSystemService(PrintManager::class.java)
        return checkNotNull(service).print(title.take(120), view.createPrintDocumentAdapter(title.take(120)), attributes)
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
internal fun DocumentPreview(
    snapshot: DocumentSnapshot, onReady: (PrintableDocument?) -> Unit, modifier: Modifier = Modifier,
) {
    var engine by remember(snapshot) { mutableStateOf<WebView?>(null) }
    var preview by remember(snapshot) { mutableStateOf<JSONObject?>(null) }
    var error by remember(snapshot) { mutableStateOf(false) }
    val documentHtml = remember(snapshot) { AtomicReference<String?>() }
    Box(modifier) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { context ->
                WebView(context).apply {
                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = false
                        allowFileAccess = false
                        allowContentAccess = false
                        javaScriptCanOpenWindowsAutomatically = false
                        setSupportMultipleWindows(false)
                        setSupportZoom(true)
                        builtInZoomControls = true
                        displayZoomControls = false
                        cacheMode = android.webkit.WebSettings.LOAD_NO_CACHE
                    }
                    importantForAutofill = WebView.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
                    webViewClient = object : DocumentAssets(context, snapshot.logos, documentHtml) {
                        override fun onPageFinished(view: WebView, url: String) {
                            when (url) {
                                enginePage -> engine = view
                                previewPage -> preview?.let {
                                    val title = it.getString("nombrePdf")
                                    val horizontal = it.getBoolean("horizontal")
                                    view.postVisualStateCallback(0, object : WebView.VisualStateCallback() {
                                        override fun onComplete(requestId: Long) {
                                            if (documentHtml.get() != null) onReady(PrintableDocument(view, title, horizontal))
                                        }
                                    })
                                }
                            }
                        }
                    }
                    loadUrl(enginePage)
                }
            },
            onRelease = { view ->
                documentHtml.set(null)
                onReady(null)
                view.stopLoading()
                view.removeAllViews()
                view.destroy()
            },
        )
        if (error) Text("No se pudo mostrar el documento. Actualiza la vista previa.", Modifier.align(Alignment.Center))
        else if (preview == null) Text("Preparando documento…", Modifier.align(Alignment.Center))
    }
    LaunchedEffect(engine, snapshot) {
        val web = engine ?: return@LaunchedEffect
        try {
            val data = JSONObject.quote(snapshot.data.toString())
            val logos = JSONArray(snapshot.logos.map { it != null })
            val kind = JSONObject.quote(snapshot.kind)
            web.eval("window.a6Document = null; GestionDocumentos.render($kind, JSON.parse($data), $logos)" +
                ".then(result => { window.a6Document = result }, () => { window.a6Document = {error:true} }); void 0")
            val result = withTimeoutOrNull(12_000) {
                var content: JSONObject? = null
                while (content == null) {
                    content = JSONTokener(web.eval("window.a6Document")).nextValue() as? JSONObject
                    if (content == null) delay(50)
                }
                content
            }
            if (result == null || result.optBoolean("error")) {
                error = true
            } else {
                preview = result
                documentHtml.set(result.getString("html"))
                web.settings.javaScriptEnabled = false
                web.loadUrl(previewPage)
            }
        } catch (failure: CancellationException) {
            throw failure
        } catch (_: Exception) {
            error = true
        }
    }
}

private suspend fun WebView.eval(source: String): String = suspendCancellableCoroutine { cont ->
    evaluateJavascript(source) { value -> if (cont.isActive) cont.resume(value ?: "null") }
}

/** Only the trusted, bundled renderer and institution images can load in this WebView. */
private open class DocumentAssets(
    context: Context, private val logos: List<DocumentLogo?>, private val documentHtml: AtomicReference<String?>,
) : WebViewClient() {
    private val assets = context.assets
    private val headers = mapOf("Cache-Control" to "no-store", "X-Content-Type-Options" to "nosniff")

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        if (url != enginePage && url != previewPage) view.stopLoading()
    }

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
        val url = request.url.toString()
        if (request.method == "GET" && url.startsWith(documentAssets)) {
            if (url == previewPage && request.isForMainFrame) {
                documentHtml.get()?.let { html ->
                    return WebResourceResponse("text/html", "UTF-8", 200, "OK",
                        headers, ByteArrayInputStream(html.toByteArray(Charsets.UTF_8)))
                }
            }
            when (val name = url.removePrefix(documentAssets)) {
                "engine.html", "renderer.js", "ueeh-logo.webp", "ministerio-logo.png" -> {
                    val mime = when (name) {
                        "engine.html" -> "text/html"
                        "renderer.js" -> "application/javascript"
                        "ueeh-logo.webp" -> "image/webp"
                        else -> "image/png"
                    }
                    // AAPT packages renderer.js.gz as the decompressed renderer.js asset.
                    val stream = try { assets.open("documentos/$name") } catch (_: IOException) { null }
                    if (stream != null) return WebResourceResponse(mime, if (mime.startsWith("image")) null else "UTF-8",
                        200, "OK", headers, stream)
                }
                "logo-institucional", "logo-mineduc" -> {
                    val logo = logos.getOrNull(if (name == "logo-institucional") 0 else 1)
                    if (logo != null) return WebResourceResponse(logo.mime, null, 200, "OK", headers, ByteArrayInputStream(logo.bytes))
                }
            }
        }
        return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, ByteArrayInputStream(byteArrayOf()))
    }
}
