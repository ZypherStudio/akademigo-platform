package com.knowza.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;

public class MainActivity extends BridgeActivity {

    private static final String INTERSTITIAL_PLACEMENT = "Interstitial_Android";
    private static final String INTERSTITIAL_FALLBACK = "video";
    private static final String REWARDED_PLACEMENT = "Rewarded_Android";
    private static final String REWARDED_FALLBACK = "rewardedVideo";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        String unityGameId = getString(R.string.unity_game_id);
        boolean testMode = getResources().getBoolean(R.bool.unity_test_mode);
        UnityAds.initialize(getApplicationContext(), unityGameId, testMode, new IUnityAdsInitializationListener() {
            @Override
            public void onInitializationComplete() {
                UnityAds.load(INTERSTITIAL_PLACEMENT, new IUnityAdsLoadListener() {
                    @Override public void onUnityAdsAdLoaded(String placementId) {}
                    @Override public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {}
                });
                UnityAds.load(REWARDED_PLACEMENT, new IUnityAdsLoadListener() {
                    @Override public void onUnityAdsAdLoaded(String placementId) {}
                    @Override public void onUnityAdsFailedToLoad(String placementId, UnityAds.UnityAdsLoadError error, String message) {}
                });
            }

            @Override
            public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {}
        });

        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                    this,
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    901
                );
            }
        }
        KnowzaStreakReminderReceiver.scheduleDailyReminders(getApplicationContext());

        if (getBridge() != null) {
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.addJavascriptInterface(
                    new KnowzaWidgetBridge(getApplicationContext()),
                    "KnowzaNativeWidget"
                );
                webView.addJavascriptInterface(
                    new KnowzaAdsBridge(this, webView),
                    "KnowzaNativeAds"
                );
                webView.addJavascriptInterface(
                    new KnowzaNotificationBridge(getApplicationContext()),
                    "KnowzaNativeNotifications"
                );
            }
        }
    }

    /**
     * JavaScript bridge invoked by GameContext when user stats change,
     * keeping the Android home screen widget synced with real user data.
     */
    public static class KnowzaWidgetBridge {
        private final Context appContext;

        public KnowzaWidgetBridge(Context appContext) {
            this.appContext = appContext;
        }

        @JavascriptInterface
        public void updateWidget(
            int streak,
            int xp,
            int level,
            String courseTitle,
            int progressPct,
            int completedCount,
            int totalCount,
            boolean todayDone,
            int streakFreeze
        ) {
            SharedPreferences prefs = appContext.getSharedPreferences(
                KnowzaWidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            prefs
                .edit()
                .putInt(KnowzaWidgetProvider.KEY_STREAK, Math.max(0, streak))
                .putInt(KnowzaWidgetProvider.KEY_XP, Math.max(0, xp))
                .putInt(KnowzaWidgetProvider.KEY_LEVEL, Math.max(1, level))
                .putString(
                    KnowzaWidgetProvider.KEY_COURSE_TITLE,
                    courseTitle != null ? courseTitle : "Knowza"
                )
                .putInt(KnowzaWidgetProvider.KEY_PROGRESS_PCT, Math.max(0, Math.min(100, progressPct)))
                .putInt(KnowzaWidgetProvider.KEY_COMPLETED_COUNT, Math.max(0, completedCount))
                .putInt(KnowzaWidgetProvider.KEY_TOTAL_COUNT, Math.max(0, totalCount))
                .putBoolean(KnowzaWidgetProvider.KEY_TODAY_DONE, todayDone)
                .putInt(KnowzaWidgetProvider.KEY_STREAK_FREEZE, Math.max(0, streakFreeze))
                .apply();

            KnowzaWidgetProvider.updateAllWidgets(appContext);
            KnowzaStreakReminderReceiver.scheduleDailyReminders(appContext);
        }
    }

    public static class KnowzaNotificationBridge {
        private final Context appContext;

        public KnowzaNotificationBridge(Context appContext) {
            this.appContext = appContext;
        }

        @JavascriptInterface
        public void sendPreviewNotification(String mood, int streak) {
            if ("melting".equals(mood)) {
                KnowzaStreakReminderReceiver.postBearNotification(
                    appContext,
                    1002,
                    "\uD83E\uDEE0 Seri eriyor! Gece yar\u0131s\u0131na az kald\u0131!",
                    "\uD83D\uDD25 " + Math.max(1, streak) + " g\u00fcnl\u00fck serini kurtarmak i\u00e7in dokun ve 1 h\u0131zl\u0131 test \u00e7\u00f6z!",
                    R.drawable.knowza_widget_melting
                );
            } else {
                KnowzaStreakReminderReceiver.postBearNotification(
                    appContext,
                    1001,
                    "\uD83D\uDE20 Ay\u0131c\u0131\u011f\u0131n kollar\u0131n\u0131 ba\u011flad\u0131 bekliyor...",
                    "3 dakikan yok mu? \uD83D\uDD25 " + Math.max(1, streak) + " g\u00fcnl\u00fck serini korumak i\u00e7in tek 1 test yeter!",
                    R.drawable.knowza_widget_angry
                );
            }
        }
    }

    /**
     * Native Unity Ads JavaScript bridge for Interstitial and Rewarded mobile app ads.
     */
    public static class KnowzaAdsBridge {
        private final Activity activity;
        private final WebView webView;

        public KnowzaAdsBridge(Activity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
        }

        private void notifyJs(String callbackId, boolean shown, boolean rewarded) {
            activity.runOnUiThread(() -> {
                String safeId = callbackId.replace("'", "");
                String js = "if (window.__knowzaUnityAdResult) window.__knowzaUnityAdResult('"
                    + safeId + "', " + shown + ", " + rewarded + ");";
                webView.evaluateJavascript(js, null);
            });
        }

        @JavascriptInterface
        public boolean isAvailable() {
            return UnityAds.isInitialized();
        }

        @JavascriptInterface
        public void showInterstitial(String callbackId) {
            showPlacementWithFallback(INTERSTITIAL_PLACEMENT, INTERSTITIAL_FALLBACK, callbackId);
        }

        @JavascriptInterface
        public void showRewarded(String callbackId) {
            showPlacementWithFallback(REWARDED_PLACEMENT, REWARDED_FALLBACK, callbackId);
        }

        private void showPlacementWithFallback(String primaryPlacement, String fallbackPlacement, String callbackId) {
            activity.runOnUiThread(() -> {
                if (!UnityAds.isInitialized()) {
                    notifyJs(callbackId, false, false);
                    return;
                }
                loadAndShow(primaryPlacement, fallbackPlacement, callbackId);
            });
        }

        private void loadAndShow(String placementId, String fallbackPlacement, String callbackId) {
            UnityAds.load(placementId, new IUnityAdsLoadListener() {
                @Override
                public void onUnityAdsAdLoaded(String pid) {
                    UnityAds.show(activity, pid, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                        @Override
                        public void onUnityAdsShowFailure(String p, UnityAds.UnityAdsShowError err, String msg) {
                            if (fallbackPlacement != null && !fallbackPlacement.equals(placementId)) {
                                loadAndShow(fallbackPlacement, null, callbackId);
                            } else {
                                notifyJs(callbackId, false, false);
                            }
                        }

                        @Override
                        public void onUnityAdsShowStart(String p) {}

                        @Override
                        public void onUnityAdsShowClick(String p) {}

                        @Override
                        public void onUnityAdsShowComplete(String p, UnityAds.UnityAdsShowCompletionState state) {
                            boolean completed = state == UnityAds.UnityAdsShowCompletionState.COMPLETED;
                            notifyJs(callbackId, true, completed || state == UnityAds.UnityAdsShowCompletionState.SKIPPED);
                        }
                    });
                }

                @Override
                public void onUnityAdsFailedToLoad(String pid, UnityAds.UnityAdsLoadError err, String msg) {
                    if (fallbackPlacement != null && !fallbackPlacement.equals(placementId)) {
                        loadAndShow(fallbackPlacement, null, callbackId);
                    } else {
                        notifyJs(callbackId, false, false);
                    }
                }
            });
        }
    }
}
