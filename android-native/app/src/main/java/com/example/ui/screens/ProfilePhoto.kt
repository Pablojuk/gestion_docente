package com.example.ui.screens

import android.content.ContentResolver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.example.ui.AcademicViewModel
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.roundToInt

@Composable
internal fun ProfilePhoto(viewModel: AcademicViewModel, initials: String) {
    val resolver = LocalContext.current.contentResolver
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val scope = rememberCoroutineScope()
    var image by remember(viewModel) { mutableStateOf<Bitmap?>(null) }
    var etag by remember(viewModel) { mutableStateOf<String?>(null) }
    var busy by remember(viewModel) { mutableStateOf(false) }
    var revision by remember(viewModel) { mutableStateOf(0) }
    var message by remember(viewModel) { mutableStateOf("") }

    LaunchedEffect(viewModel, lifecycle, revision) {
        if (busy) return@LaunchedEffect
        image = decodePhoto(viewModel.cachedProfilePhoto())
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (true) {
                try {
                    val remote = viewModel.profilePhoto(etag)
                    if (!remote.unchanged) image = decodePhoto(remote.bytes)
                    etag = remote.etag
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    // Offline use retains the last confirmed, encrypted photograph.
                }
                delay(30_000)
            }
        }
    }

    fun change(uri: Uri?) {
        if (busy) return
        busy = true
        message = ""
        revision++
        scope.launch {
            try {
                val bytes = uri?.let { optimizePhoto(resolver, it) }
                viewModel.setProfilePhoto(bytes)
                etag = null
                image = decodePhoto(bytes)
                message = if (bytes == null) "Fotografía eliminada." else "Fotografía actualizada."
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: InvalidPhoto) {
                message = error.message.orEmpty()
            } catch (_: Exception) {
                message = "No se pudo guardar el cambio de fotografía. Verifica la conexión."
            } finally {
                busy = false
                revision++
            }
        }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) change(uri)
    }
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            val avatar = Modifier.size(48.dp).clip(CircleShape)
            val photo = image
            if (photo != null) {
                Image(photo.asImageBitmap(), contentDescription = "Fotografía de perfil", modifier = avatar, contentScale = ContentScale.Crop)
            } else {
                Box(avatar.background(MaterialTheme.colorScheme.primaryContainer), contentAlignment = Alignment.Center) {
                    Text(initials, color = MaterialTheme.colorScheme.onPrimaryContainer)
                }
            }
            Text("Fotografía de perfil", style = MaterialTheme.typography.bodyMedium)
        }
        Row {
            TextButton(enabled = !busy, onClick = {
                picker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
            }) { Text(if (image == null) "Cargar fotografía" else "Cambiar fotografía") }
            if (image != null) TextButton(enabled = !busy, onClick = { change(null) }) { Text("Eliminar") }
        }
        if (message.isNotEmpty()) Text(message, style = MaterialTheme.typography.bodySmall)
    }
}

private class InvalidPhoto(message: String) : Exception(message)

private suspend fun decodePhoto(bytes: ByteArray?): Bitmap? = withContext(Dispatchers.Default) {
    bytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
}

private suspend fun optimizePhoto(resolver: ContentResolver, uri: Uri): ByteArray = withContext(Dispatchers.IO) {
    val inputLimit = 12 * 1024 * 1024
    val acceptedFormats = setOf("image/jpeg", "image/png", "image/webp")
    val invalid = "Selecciona una imagen JPEG, PNG o WebP válida de hasta 12 MB."
    val source = resolver.openInputStream(uri)?.use { stream ->
        val output = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        while (true) {
            val read = stream.read(buffer)
            if (read < 0) break
            if (read + output.size() > inputLimit) throw InvalidPhoto(invalid)
            output.write(buffer, 0, read)
        }
        output.toByteArray()
    } ?: throw InvalidPhoto(invalid)
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(source, 0, source.size, bounds)
    if (bounds.outMimeType !in acceptedFormats || bounds.outWidth <= 0 || bounds.outHeight <= 0) throw InvalidPhoto(invalid)
    if (bounds.outWidth.toLong() * bounds.outHeight > 40_000_000) throw InvalidPhoto("La imagen tiene demasiados píxeles.")
    val decoded = if (Build.VERSION.SDK_INT >= 28) {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(source))) { decoder, info, _ ->
            val ratio = minOf(1.0, 512.0 / maxOf(info.size.width, info.size.height))
            decoder.setTargetSize((info.size.width * ratio).roundToInt().coerceAtLeast(1),
                (info.size.height * ratio).roundToInt().coerceAtLeast(1))
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
    } else {
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 1024) sample *= 2
        val bitmap = BitmapFactory.decodeByteArray(source, 0, source.size,
            BitmapFactory.Options().apply { inSampleSize = sample }) ?: throw InvalidPhoto(invalid)
        val orientation = runCatching {
            ExifInterface(ByteArrayInputStream(source)).getAttributeInt(
                ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL,
            )
        }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)
        val matrix = Matrix().apply {
            val ratio = minOf(1f, 512f / maxOf(bitmap.width, bitmap.height))
            val flipped = orientation in setOf(ExifInterface.ORIENTATION_FLIP_HORIZONTAL,
                ExifInterface.ORIENTATION_FLIP_VERTICAL, ExifInterface.ORIENTATION_TRANSPOSE, ExifInterface.ORIENTATION_TRANSVERSE)
            setScale(if (flipped) -ratio else ratio, ratio)
            postRotate(when (orientation) {
                ExifInterface.ORIENTATION_TRANSPOSE, ExifInterface.ORIENTATION_ROTATE_90 -> 90f
                ExifInterface.ORIENTATION_FLIP_VERTICAL, ExifInterface.ORIENTATION_ROTATE_180 -> 180f
                ExifInterface.ORIENTATION_TRANSVERSE, ExifInterface.ORIENTATION_ROTATE_270 -> 270f
                else -> 0f
            })
        }
        Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true).also {
            if (it !== bitmap) bitmap.recycle()
        }
    }
    val jpeg = Bitmap.createBitmap(decoded.width, decoded.height, Bitmap.Config.ARGB_8888)
    Canvas(jpeg).apply { drawColor(Color.WHITE); drawBitmap(decoded, 0f, 0f, null) }
    decoded.recycle()
    try {
        for (quality in listOf(82, 65, 50)) {
            val output = ByteArrayOutputStream()
            if (jpeg.compress(Bitmap.CompressFormat.JPEG, quality, output) && output.size() <= 256 * 1024) {
                return@withContext output.toByteArray()
            }
        }
        throw InvalidPhoto("No se pudo reducir la imagen al tamaño permitido.")
    } finally {
        jpeg.recycle()
    }
}
