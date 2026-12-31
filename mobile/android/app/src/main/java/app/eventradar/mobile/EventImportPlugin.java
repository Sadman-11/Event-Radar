package app.eventradar.mobile;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** What a page in a web view cannot do itself: receive shared text, share text, and read another site. */
@CapacitorPlugin(name = "EventImport")
public class EventImportPlugin extends Plugin {

    /** Far more than any post, and small enough to pass to the page. */
    private static final int MAX_TEXT = 20_000;

    /**
     * Event details sit near the top of a page. LinkedIn sends phones over 7 MB, so stop
     * reading early instead of using up someone's mobile data.
     */
    private static final int MAX_PAGE = 600_000;

    private static final Pattern CHARSET = Pattern.compile("charset=[\"']?([\\w-]+)", Pattern.CASE_INSENSITIVE);

    /** A slow site must not hold up the thread that sets reminders. */
    private final ExecutorService network = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        take(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        take(intent);
    }

    @Override
    protected void handleOnDestroy() {
        network.shutdownNow();
        super.handleOnDestroy();
    }

    private void take(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        // Opening the app again from recent apps repeats the old intent.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (shared == null || shared.toString().trim().isEmpty()) return;
        // Android rebuilds the activity now and then. The same text must not arrive twice.
        intent.setAction(Intent.ACTION_MAIN);

        String text = shared.toString();
        JSObject data = new JSObject();
        data.put("text", text.substring(0, Math.min(text.length(), MAX_TEXT)));
        // Kept until the page is ready to listen.
        notifyListeners("shared", data, true);
    }

    /** Opens Android's share menu with this text. */
    @PluginMethod
    public void share(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        getActivity().startActivity(Intent.createChooser(send, null));
        call.resolve();
    }

    /** Resolves with the status and the start of the page. Rejects when the site cannot be reached. */
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Only https links can be opened");
            return;
        }
        network.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(10_000);
                connection.setReadTimeout(12_000);
                connection.setRequestProperty("Accept", "text/html");
                // A generic name: other sites do not need to know which app is asking.
                connection.setRequestProperty("User-Agent", "Mozilla/5.0 (compatible; LinkPreview/1.0)");
                int status = connection.getResponseCode();
                JSObject result = new JSObject();
                result.put("status", status);
                result.put("html", status >= 200 && status < 300 ? readStart(connection) : "");
                call.resolve(result);
            } catch (IOException | RuntimeException error) {
                call.reject("The page could not be opened", error);
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private static String readStart(HttpURLConnection connection) throws IOException {
        ByteArrayOutputStream page = new ByteArrayOutputStream();
        try (InputStream in = connection.getInputStream()) {
            byte[] buffer = new byte[16_384];
            int read;
            while (page.size() < MAX_PAGE && (read = in.read(buffer)) != -1) page.write(buffer, 0, read);
        }
        return new String(page.toByteArray(), charsetOf(connection.getContentType()));
    }

    private static Charset charsetOf(String contentType) {
        Matcher named = CHARSET.matcher(contentType == null ? "" : contentType);
        try {
            return named.find() ? Charset.forName(named.group(1)) : StandardCharsets.UTF_8;
        } catch (IllegalArgumentException unknown) {
            return StandardCharsets.UTF_8;
        }
    }
}
