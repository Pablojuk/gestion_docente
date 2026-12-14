package ec.gestiondocente.piloto;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import android.text.StaticLayout;
import android.text.TextPaint;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.function.BooleanSupplier;

final class PilotPdfDocument implements AutoCloseable {
    private static final int MARGIN = 32;
    private static final int PAD = 3;
    private static final int INK = 0xff1e293b;
    private static final int RULE = 0xffcbd5e1;
    private final PdfDocument document = new PdfDocument();
    private final TextPaint regular = font(10, false), small = font(8, false), bold = font(8, true), heading = font(12, true);
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final String title;
    private final BooleanSupplier allowed;
    private final int width, height;
    private PdfDocument.Page page;
    private Canvas canvas;
    private int y;
    private int pages;

    PilotPdfDocument(String title, boolean landscape, BooleanSupplier allowed) {
        this.title = title;
        this.allowed = allowed;
        width = landscape ? 842 : 595;
        height = landscape ? 595 : 842;
    }

    private static TextPaint font(int size, boolean bold) {
        TextPaint font = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        font.setTextSize(size);
        font.setColor(INK);
        font.setTypeface(bold ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        return font;
    }

    void write(JSONArray blocks, OutputStream output) throws IOException, JSONException {
        if (blocks.length() == 0 || blocks.length() > 4000) throw new IOException("Invalid report");
        nextPage();
        for (int i = 0; i < blocks.length(); i++) {
            checkAccess();
            JSONObject block = blocks.getJSONObject(i);
            switch (block.getString("kind")) {
                case "text" -> text(block.getString("text"), block.optBoolean("heading") ? heading : regular);
                case "table" -> table(block.getInt("columns"), block.getJSONArray("rows"));
                case "image" -> image(block.getString("image"));
                default -> throw new IOException("Invalid report block");
            }
        }
        checkAccess();
        finishPage();
        document.writeTo(output);
    }

    private int bottom() { return height - 38; }
    private int contentWidth() { return width - 2 * MARGIN; }

    private static StaticLayout layout(String value, TextPaint font, int width) {
        return StaticLayout.Builder.obtain(value, 0, value.length(), font, Math.max(width, 1))
            .setIncludePad(false).build();
    }

    private void text(String value, TextPaint font) throws IOException {
        if (value.length() > 32_000) throw new IOException("Oversized text");
        if (value.trim().isEmpty()) return;
        StaticLayout lines = layout(value, font, contentWidth());
        for (int i = 0; i < lines.getLineCount();) {
            int top = lines.getLineTop(i), end = i;
            while (end < lines.getLineCount() && y + lines.getLineBottom(end) - top <= bottom()) end++;
            if (i == end) { nextPage(); continue; }
            int h = lines.getLineBottom(end - 1) - top;
            slice(lines, MARGIN, top, contentWidth(), h);
            y += h;
            i = end;
        }
        y += 6;
    }

    private record Cell(int start, int span, String text) {}
    private record Row(boolean header, List<Cell> cells) {}
    private record Measure(int x, int width, StaticLayout text) {}

    private void table(int columns, JSONArray data) throws IOException, JSONException {
        if (data.length() == 0) return;
        if (columns < 1 || columns > 48 || data.length() > 7500) throw new IOException("Invalid report table");
        int[] weights = new int[columns];
        Arrays.fill(weights, 20);
        List<Row> rows = new ArrayList<>();
        for (int i = 0; i < data.length(); i++) {
            JSONObject value = data.getJSONObject(i);
            JSONArray parts = value.getJSONArray("cells");
            if (parts.length() > columns) throw new IOException("Invalid report row");
            List<Cell> cells = new ArrayList<>();
            int end = 0;
            for (int j = 0; j < parts.length(); j++) {
                JSONObject part = parts.getJSONObject(j);
                int start = part.getInt("start"), span = part.getInt("span");
                String text = part.getString("text");
                if (start < end || start >= columns || span < 1 || span > columns - start || text.length() > 24_000) {
                    throw new IOException("Invalid report cell");
                }
                end = start + span;
                cells.add(new Cell(start, span, text));
                if (span == 1) {
                    int w = (int) small.measureText(text, 0, Math.min(text.length(), 80)) + 2 * PAD;
                    weights[start] = Math.max(weights[start], Math.min(130, w));
                }
            }
            rows.add(new Row(value.getBoolean("header"), cells));
        }
        int[] edges = new int[columns + 1];
        int total = Arrays.stream(weights).sum();
        int accumulated = 0;
        for (int i = 0; i < columns; i++) {
            accumulated += weights[i];
            edges[i + 1] = contentWidth() * accumulated / total;
        }
        List<List<Measure>> headers = new ArrayList<>();
        for (Row row : rows) {
            if (!row.header() || headers.size() == 6) break;
            headers.add(measure(row, edges));
        }
        for (Row row : rows) {
            checkAccess();
            List<Measure> cells = measure(row, edges);
            int h = rowHeight(cells);
            List<List<Measure>> repeated = row.header() ? List.of() : headers;
            if (y + h > bottom() && h < bottom() - MARGIN - 80) nextTablePage(repeated);
            int start = 0;
            while (start < h) {
                int available = bottom() - y;
                if (available < 12) { nextTablePage(repeated); continue; }
                int size = Math.min(available, h - start);
                rowSlice(cells, row.header(), start, size);
                start += size;
            }
        }
        y += 8;
    }

    private List<Measure> measure(Row row, int[] edges) {
        List<Measure> measured = new ArrayList<>();
        for (Cell cell : row.cells()) {
            int left = edges[cell.start()];
            int w = edges[cell.start() + cell.span()] - left;
            measured.add(new Measure(MARGIN + left, w, layout(cell.text(), row.header() ? bold : small, w - 2 * PAD)));
        }
        return measured;
    }

    private static int rowHeight(List<Measure> cells) {
        return cells.stream().mapToInt(cell -> cell.text().getHeight()).max().orElse(10) + 2 * PAD;
    }

    private void nextTablePage(List<List<Measure>> headers) throws IOException {
        nextPage();
        int limit = y + (bottom() - y) / 3;
        for (List<Measure> header : headers) {
            int h = rowHeight(header);
            if (y + h > limit) break;
            rowSlice(header, true, 0, h);
        }
    }

    private void rowSlice(List<Measure> cells, boolean header, int offset, int visible) {
        if (header) {
            paint.setColor(0xffedf2fa);
            canvas.drawRect(MARGIN, y, width - MARGIN, y + visible, paint);
        }
        paint.setColor(RULE);
        canvas.drawLine(MARGIN, y, width - MARGIN, y, paint);
        for (Measure cell : cells) {
            canvas.drawLine(cell.x(), y, cell.x(), y + visible, paint);
            canvas.drawLine(cell.x() + cell.width(), y, cell.x() + cell.width(), y + visible, paint);
            slice(cell.text(), cell.x() + PAD, offset - PAD, cell.width() - 2 * PAD, visible);
        }
        y += visible;
        canvas.drawLine(MARGIN, y, width - MARGIN, y, paint);
    }

    private void slice(StaticLayout text, int x, int offset, int w, int h) {
        canvas.save();
        canvas.clipRect(x, y, x + Math.max(1, w), y + h);
        canvas.translate(x, y - offset);
        text.draw(canvas);
        canvas.restore();
    }

    private void image(String source) throws IOException {
        if (source.length() > 1_500_000 || !source.startsWith("data:image/")) throw new IOException("Invalid image");
        int comma = source.indexOf(',');
        if (comma < 0) throw new IOException("Invalid image");
        byte[] bytes = Base64.decode(source.substring(comma + 1), Base64.NO_WRAP);
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (options.outWidth <= 0 || options.outHeight <= 0 || options.outWidth > 4096 || options.outHeight > 4096) {
            throw new IOException("Invalid image dimensions");
        }
        options.inJustDecodeBounds = false;
        options.inSampleSize = Math.max(1, Math.max(options.outWidth, options.outHeight) / 640);
        Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        if (bitmap == null) throw new IOException("Unreadable image");
        double scale = Math.min(1, Math.min(132.0 / bitmap.getWidth(), 64.0 / bitmap.getHeight()));
        int w = Math.max(1, (int) (bitmap.getWidth() * scale));
        int h = Math.max(1, (int) (bitmap.getHeight() * scale));
        if (y + h + 8 > bottom()) nextPage();
        canvas.drawBitmap(bitmap, null, new Rect(MARGIN, y, MARGIN + w, y + h), paint);
        y += h + 8;
    }

    private void checkAccess() throws IOException {
        if (!allowed.getAsBoolean() || Thread.currentThread().isInterrupted()) throw new IOException("Cancelled");
    }

    private void nextPage() throws IOException {
        checkAccess();
        finishPage();
        if (pages >= 256) throw new IOException("Excessive page count");
        page = document.startPage(new PdfDocument.PageInfo.Builder(width, height, ++pages).create());
        canvas = page.getCanvas();
        y = MARGIN;
        canvas.drawText("Gestión Docente · Copia de lectura", MARGIN, y, bold);
        y += 6;
        StaticLayout layout = layout(title, heading, contentWidth());
        int h = Math.min(32, layout.getHeight());
        slice(layout, MARGIN, 0, contentWidth(), h);
        y += h + 13;
    }

    private void finishPage() {
        if (page == null) return;
        canvas.drawText("Página " + pages, MARGIN, height - 19, small);
        document.finishPage(page);
        page = null;
        canvas = null;
    }

    @Override public void close() {
        finishPage();
        document.close();
    }
}
