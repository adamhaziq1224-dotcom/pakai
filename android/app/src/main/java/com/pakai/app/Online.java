package com.pakai.app;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** The only way out of the app: PAKAI's own website, which holds the Gemini key. No other address can be reached. */
final class Online {
    private static final String SERVER = "https://pakai-bjcm.onrender.com";
    private static final Set<String> PATHS = Set.of("/api/status", "/api/style", "/api/shopping", "/api/classify", "/api/tryon");
    private static final int CONNECT_MS = 20_000, READ_MS = 100_000, MAX_BYTES = 20_000_000;

    private final WebView web;
    private final ExecutorService threads = Executors.newCachedThreadPool();
    private final Map<Integer, HttpURLConnection> open = new ConcurrentHashMap<>();
    private volatile boolean closed;

    Online(WebView web) { this.web = web; }

    @JavascriptInterface public void send(int id, String path, String body) {
        if (closed) return;
        threads.execute(() -> {
            int status = 0;
            String text = "";
            HttpURLConnection link = null;
            try {
                if (!PATHS.contains(path)) throw new IOException("Unknown request");
                link = (HttpURLConnection) new URL(SERVER + path).openConnection();
                open.put(id, link);
                link.setConnectTimeout(CONNECT_MS);
                link.setReadTimeout(READ_MS);
                link.setInstanceFollowRedirects(false);
                link.setUseCaches(false);
                if (body != null) {
                    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                    link.setRequestMethod("POST");
                    link.setDoOutput(true);
                    link.setFixedLengthStreamingMode(bytes.length);
                    link.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream out = link.getOutputStream()) { out.write(bytes); }
                }
                int code = link.getResponseCode();
                text = read(code < 400 ? link.getInputStream() : link.getErrorStream());
                status = code;
            } catch (IOException | RuntimeException noConnection) {
                status = 0;
                text = "";
            } finally {
                open.remove(id);
                if (link != null) link.disconnect();
            }
            String reply = "pakaiReply(" + id + "," + status + "," + JSONObject.quote(text) + ")";
            web.post(() -> { if (!closed) web.evaluateJavascript(reply, null); });
        });
    }

    @JavascriptInterface public void cancel(int id) {
        HttpURLConnection link = open.remove(id);
        if (link != null) threads.execute(link::disconnect);
    }

    void close() {
        closed = true;
        threads.shutdownNow();
    }

    private static String read(InputStream in) throws IOException {
        if (in == null) return "";
        try (InputStream source = in) {
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] part = new byte[16_384];
            for (int n; (n = source.read(part)) > 0; ) {
                all.write(part, 0, n);
                if (all.size() > MAX_BYTES) throw new IOException("Too large");
            }
            return new String(all.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
