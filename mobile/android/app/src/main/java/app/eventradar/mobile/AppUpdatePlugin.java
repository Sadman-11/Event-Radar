package app.eventradar.mobile;

import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Downloads a new version from the project's GitHub releases, checks it, and hands it to Android's installer. */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String RELEASES = "https://github.com/Sadman-11/Event-Radar/releases/download/";
    /** Only accepted by debug builds, to test an update from a computer. */
    private static final String TEST_SERVER = "http://localhost:";
    private static final long MAX_SIZE = 80L * 1024 * 1024;

    private final ExecutorService network = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        network.shutdownNow();
        super.handleOnDestroy();
    }

    /** Rejects with the code "network", "changed" or "unsuitable", and never leaves a bad file behind. */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", "");
        String sha256 = call.getString("sha256", "");
        if (url == null || !allowed(url) || sha256 == null || !sha256.matches("[0-9a-f]{64}")) {
            call.reject("Not a release of this app", "unsuitable");
            return;
        }
        network.execute(() -> {
            File apk = file();
            try {
                String actual = fetch(url, apk);
                if (!sha256.equals(actual)) {
                    apk.delete();
                    call.reject("The file does not match the release", "changed");
                } else if (!suitable(apk)) {
                    apk.delete();
                    call.reject("The file cannot update this app", "unsuitable");
                } else {
                    call.resolve();
                }
            } catch (IOException | NoSuchAlgorithmException | RuntimeException error) {
                apk.delete();
                call.reject("The download did not finish", "network", error);
            }
        });
    }

    /** Opens Android's installer, or first the setting that lets this app start it. */
    @PluginMethod
    public void install(PluginCall call) {
        File apk = file();
        if (!apk.isFile()) {
            call.reject("Nothing has been downloaded", "network");
            return;
        }
        boolean mayInstall = getContext().getPackageManager().canRequestPackageInstalls();
        Intent intent;
        if (mayInstall) {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } else {
            intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
        }
        try {
            getActivity().startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", mayInstall ? "installer" : "permission");
            call.resolve(result);
        } catch (RuntimeException error) {
            call.reject("Android could not open the installer", "unsuitable", error);
        }
    }

    private boolean allowed(String url) {
        boolean debug = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return url.startsWith(RELEASES) || (debug && url.startsWith(TEST_SERVER));
    }

    private File file() {
        return new File(getContext().getCacheDir(), "updates/event-radar.apk");
    }

    /** Returns the SHA-256 of what was saved. */
    private String fetch(String url, File target) throws IOException, NoSuchAlgorithmException {
        File folder = target.getParentFile();
        if (folder != null && !folder.isDirectory() && !folder.mkdirs()) throw new IOException("No room for the file");
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(20_000);
        try {
            if (connection.getResponseCode() != 200) throw new IOException("Status " + connection.getResponseCode());
            long total = connection.getContentLengthLong();
            long done = 0;
            int shown = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(target)) {
                byte[] buffer = new byte[64 * 1024];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    done += read;
                    if (done > MAX_SIZE) throw new IOException("Too large");
                    out.write(buffer, 0, read);
                    digest.update(buffer, 0, read);
                    int percent = total > 0 ? (int) (done * 100 / total) : 0;
                    if (percent != shown) {
                        shown = percent;
                        JSObject progress = new JSObject();
                        progress.put("percent", percent);
                        notifyListeners("progress", progress);
                    }
                }
            }
        } finally {
            connection.disconnect();
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format(Locale.ROOT, "%02x", b));
        return hex.toString();
    }

    /** The same app, a higher version, and signed with the same key. Android checks this again when it installs. */
    private boolean suitable(File apk) {
        PackageManager packages = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? PackageManager.GET_SIGNING_CERTIFICATES : 0;
        PackageInfo next = packages.getPackageArchiveInfo(apk.getPath(), flags);
        if (next == null || !getContext().getPackageName().equals(next.packageName)) return false;
        try {
            PackageInfo now = packages.getPackageInfo(getContext().getPackageName(), flags);
            if (PackageInfoCompat.getLongVersionCode(next) <= PackageInfoCompat.getLongVersionCode(now)) return false;
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P || next.signingInfo == null || now.signingInfo == null) return true;
            Signature[] a = next.signingInfo.getApkContentsSigners();
            Signature[] b = now.signingInfo.getApkContentsSigners();
            return new HashSet<>(Arrays.asList(a)).equals(new HashSet<>(Arrays.asList(b)));
        } catch (PackageManager.NameNotFoundException impossible) {
            return false;
        }
    }
}
