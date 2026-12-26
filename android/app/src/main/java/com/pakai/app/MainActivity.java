package com.pakai.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.util.Collections;
import java.util.Map;

/** Shows the PAKAI interface from files inside the app. Clothes and outfits are saved on this phone only. */
public final class MainActivity extends Activity {
    /** A fixed local address, so saved clothes stay with the app after every update. No page is loaded from the internet. */
    private static final String HOST = "app.pakai.localhost", HOME = "https://" + HOST + "/index.html";
    private static final int PICK = 1, CAMERA = 2;
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json", "webp", "image/webp", "jpg", "image/jpeg", "woff2", "font/woff2",
        "mjs", "text/javascript", "wasm", "application/wasm", "onnx", "application/octet-stream");

    private WebView web;
    private Online online;
    private ValueCallback<Uri[]> chosen;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.paper));
        frame.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(frame);
        keepClearOfSystemBars(frame);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        web.setBackgroundColor(getColor(R.color.paper));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        online = new Online(web);
        web.addJavascriptInterface(online, "pakaiOnline");
        web.addJavascriptInterface(new Touch(web), "pakaiTouch");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Files());

        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    }

    /** Keeps the header and the tabs away from the status bar, the gesture bar and the keyboard. */
    private void keepClearOfSystemBars(View frame) {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        WindowInsetsController bars = getWindow().getInsetsController();
        int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        if (bars != null) bars.setSystemBarsAppearance(light, light);
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    /** Back closes the open sheet or page first, then returns to Home, then leaves the app. */
    private void back() {
        web.evaluateJavascript("window.pakaiBack ? pakaiBack() : false", handled -> { if (!"true".equals(handled)) moveTaskToBack(true); });
    }
    @Override @SuppressWarnings("deprecation") public void onBackPressed() { back(); }
    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); web.saveState(state); }
    @Override protected void onDestroy() { online.close(); web.destroy(); super.onDestroy(); }

    private final class Pages extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!HOST.equals(uri.getHost())) return null;
            String path = uri.getPath() == null ? "" : uri.getPath(), type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                if (type == null) throw new IOException("Not part of the app");
                WebResourceResponse file = new WebResourceResponse(type, type.startsWith("image/") ? null : "utf-8", getAssets().open("www" + path));
                file.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-cache"));
                return file;
            } catch (IOException missing) {
                return new WebResourceResponse("application/json", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (HOST.equals(uri.getHost())) return false;
            if ("https".equals(uri.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (ActivityNotFoundException noBrowser) { /* Nothing can open it. */ }
            return true;
        }
    }

    private final class Files extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            finish(null);
            chosen = callback;
            try {
                if (params.isCaptureEnabled()) {
                    File photo = PhotoProvider.file(getCacheDir());
                    photo.delete();
                    photo.createNewFile();
                    startActivityForResult(new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, PhotoProvider.PHOTO)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION), CAMERA);
                } else if (Build.VERSION.SDK_INT >= 33) startActivityForResult(new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"), PICK);
                else startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
            } catch (ActivityNotFoundException | IOException noApp) { finish(null); }
            return true;
        }
    }
    private void finish(Uri[] result) {
        if (chosen != null) chosen.onReceiveValue(result);
        chosen = null;
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK) finish(null);
        else if (request == CAMERA) finish(PhotoProvider.file(getCacheDir()).length() > 0 ? new Uri[] {PhotoProvider.PHOTO} : null);
        else finish(data != null && data.getData() != null ? new Uri[] {data.getData()} : null);
    }
}
