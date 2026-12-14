package ec.gestiondocente.piloto;

import android.net.Uri;
import android.os.ParcelFileDescriptor;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.Objects;
import java.util.regex.Pattern;

public final class PilotDocumentProvider extends FileProvider {
    static final String DIRECTORY = "pilot-documents";
    static final String AUTHORITY = ".documents";
    static final long SHARE_MS = 10 * 60_000;
    private static final Pattern NAME = Pattern.compile("[a-f0-9-]{36}\\.(pdf|xlsx)");

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        var path = uri.getPathSegments();
        if (!"r".equals(mode) || path.size() != 2 || !"documents".equals(path.get(0)) ||
            !NAME.matcher(path.get(1)).matches()) throw new FileNotFoundException("Export unavailable");
        File parent = new File(Objects.requireNonNull(getContext()).getCacheDir(), DIRECTORY);
        File file = new File(parent, path.get(1));
        if (!current(file, System.currentTimeMillis())) {
            file.delete();
            throw new FileNotFoundException("Export unavailable");
        }
        return super.openFile(uri, mode);
    }

    static boolean current(File file, long now) {
        long changed = file.lastModified();
        return changed > 0 && changed <= now && now - changed < SHARE_MS;
    }

    static void clean(File parent, long now) {
        File[] files = parent.listFiles();
        if (files == null) return;
        for (File entry : files) {
            if (NAME.matcher(entry.getName()).matches() && !current(entry, now)) entry.delete();
        }
    }
}
