package ec.gestiondocente.piloto;

import android.util.Base64;
import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** The current exporter emits literal values and internal relationships only. */
final class PilotExcelDocument {
    static final int MAX_BASE64 = 3 * 1024 * 1024;
    private static final int MAX_EXPANDED = 16 * 1024 * 1024;
    private static final Set<String> PARTS = Set.of("[Content_Types].xml", "_rels/.rels",
        "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/sharedStrings.xml", "xl/styles.xml");
    private static final Pattern SHEET = Pattern.compile("xl/worksheets/sheet[1-9]\\d*\\.xml");
    private static final Pattern SHEET_RELS = Pattern.compile("xl/worksheets/_rels/sheet[1-9]\\d*\\.xml\\.rels");
    private static final Pattern TARGET = Pattern.compile("xl/workbook\\.xml|worksheets/sheet[1-9]\\d*\\.xml|sharedStrings\\.xml|styles\\.xml");
    private static final Set<String> UNSUPPORTED = Set.of("f", "definedName", "oleObject", "externalLink",
        "externalReference", "queryTable", "connection", "hyperlink");

    static byte[] decode(String input) throws IOException {
        if (input.isEmpty() || input.length() > MAX_BASE64) throw new IOException("Invalid workbook size");
        byte[] bytes = Base64.decode(input, Base64.NO_WRAP);
        Set<String> names = new HashSet<>();
        int expanded = 0;
        boolean sheet = false;
        byte[] buffer = new byte[8192];
        try (var zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                String path = entry.getName();
                boolean worksheet = SHEET.matcher(path).matches();
                if ((!PARTS.contains(path) && !worksheet && !SHEET_RELS.matcher(path).matches()) ||
                    !names.add(path) || names.size() > 128) throw new IOException("Unexpected workbook part");
                sheet |= worksheet;
                var xml = new ByteArrayOutputStream();
                int count;
                while ((count = zip.read(buffer)) != -1) {
                    expanded += count;
                    if (expanded > MAX_EXPANDED) throw new IOException("Workbook is too large");
                    xml.write(buffer, 0, count);
                }
                validateXml(xml.toByteArray(), path.endsWith(".rels"));
            }
        }
        if (!sheet || !names.containsAll(PARTS)) throw new IOException("Incomplete workbook");
        return bytes;
    }

    private static void validateXml(byte[] xml, boolean relationships) throws IOException {
        try {
            XmlPullParser parser = android.util.Xml.newPullParser();
            parser.setFeature(XmlPullParser.FEATURE_PROCESS_DOCDECL, false);
            parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, true);
            parser.setInput(new ByteArrayInputStream(xml), null);
            int event;
            while ((event = parser.nextToken()) != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.DOCDECL) throw new IOException("Unsupported workbook markup");
                if (event != XmlPullParser.START_TAG) continue;
                String tag = parser.getName();
                if (UNSUPPORTED.contains(tag)) throw new IOException("Unsupported workbook element");
                if (relationships && "Relationship".equals(tag)) {
                    String mode = parser.getAttributeValue(null, "TargetMode");
                    String target = parser.getAttributeValue(null, "Target");
                    if ((mode != null && !"Internal".equals(mode)) || target == null || !TARGET.matcher(target).matches()) {
                        throw new IOException("Unsupported workbook relationship");
                    }
                }
            }
        } catch (XmlPullParserException malformed) {
            throw new IOException("Invalid workbook markup");
        }
    }

    private PilotExcelDocument() {}
}
