package com.pakai.app;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/** Light touch vibration. It uses the phone's touch feedback, so it needs no permission and stays off when the owner turned that off. */
final class Touch {
    private final WebView web;

    Touch(WebView web) { this.web = web; }

    @JavascriptInterface public void buzz(String kind) {
        int feel = feel(kind);
        web.post(() -> web.performHapticFeedback(feel));
    }

    private static int feel(String kind) {
        switch (kind) {
            case "hold": return HapticFeedbackConstants.LONG_PRESS;
            case "done": return Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
            case "edge": return Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE : HapticFeedbackConstants.CLOCK_TICK;
            default: return Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
        }
    }
}
