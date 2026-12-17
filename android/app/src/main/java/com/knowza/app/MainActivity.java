package com.knowza.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Locale;
import java.util.Set;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String TAG_ADMOB = "KnowzaAdMob";
    private static final int REQ_RECORD_AUDIO = 902;

    private static volatile boolean adsSdkInitialized = false;
    private KnowzaAdsBridge adsBridge;
    private KnowzaVoiceBridge voiceBridge;
    private String pendingMicCallbackId = null;
    private String pendingMicLang = "tr-TR";
    private boolean pendingMicAutoStart = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Enforce proper edge-to-edge system bar insets so status bar & nav bar never overlap UI
        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(Color.parseColor("#FFF8E7"));
            window.setNavigationBarColor(Color.parseColor("#FFFFFF"));
            WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (insetsController != null) {
                insetsController.setAppearanceLightStatusBars(true);
                insetsController.setAppearanceLightNavigationBars(true);
            }
        }
        View rootContent = findViewById(android.R.id.content);
        if (rootContent != null) {
            rootContent.setBackgroundColor(Color.parseColor("#FFF8E7"));
            ViewCompat.setOnApplyWindowInsetsListener(rootContent, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                        | WindowInsetsCompat.Type.displayCutout()
                        | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootContent);
        }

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
                adsBridge = new KnowzaAdsBridge(this, webView);
                webView.addJavascriptInterface(
                    adsBridge,
                    "KnowzaNativeAds"
                );
                webView.addJavascriptInterface(
                    new KnowzaPlayBillingBridge(this, webView),
                    "KnowzaPlayBilling"
                );
                webView.addJavascriptInterface(
                    new KnowzaNotificationBridge(getApplicationContext()),
                    "KnowzaNativeNotifications"
                );
                voiceBridge = new KnowzaVoiceBridge(this, webView);
                webView.addJavascriptInterface(
                    voiceBridge,
                    "KnowzaNativeVoice"
                );
            }
        }

        RequestConfiguration adConfig = new RequestConfiguration.Builder()
            .setTestDeviceIds(Collections.singletonList("7B15B14352D5F2E8450B72D8CD2FD0B9"))
            .build();
        MobileAds.setRequestConfiguration(adConfig);

        MobileAds.initialize(getApplicationContext(), initializationStatus -> {
            adsSdkInitialized = true;
            Log.i(TAG_ADMOB, "Google Mobile Ads initialized.");
            if (adsBridge != null) {
                adsBridge.preloadAds();
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            String cbId = pendingMicCallbackId;
            String lang = pendingMicLang;
            boolean autoStart = pendingMicAutoStart;
            pendingMicCallbackId = null;
            pendingMicAutoStart = false;
            if (voiceBridge != null) {
                voiceBridge.notifyMicPermission(granted);
                if (autoStart && cbId != null) {
                    if (granted) {
                        voiceBridge.startListening(lang, cbId);
                    } else {
                        voiceBridge.notifyVoiceResult(cbId, false, "", "permission_denied");
                    }
                }
            }
        }
    }

    @Override
    public void onDestroy() {
        if (voiceBridge != null) {
            voiceBridge.shutdown();
        }
        super.onDestroy();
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
     * Native Google AdMob JavaScript bridge for Interstitial and Rewarded Android app ads.
     */
    public static class KnowzaAdsBridge {
        private final Activity activity;
        private final WebView webView;
        private final String interstitialUnitId;
        private final String rewardedUnitId;
        private InterstitialAd cachedInterstitial;
        private RewardedAd cachedRewarded;
        private boolean loadingInterstitial = false;
        private boolean loadingRewarded = false;

        public KnowzaAdsBridge(Activity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
            this.interstitialUnitId = activity.getString(R.string.admob_interstitial_id);
            this.rewardedUnitId = activity.getString(R.string.admob_rewarded_id);
        }

        private void notifyJs(String callbackId, boolean shown, boolean rewarded) {
            activity.runOnUiThread(() -> {
                String safeId = callbackId.replace("'", "");
                String js = "if (window.__knowzaUnityAdResult) window.__knowzaUnityAdResult('"
                    + safeId + "', " + shown + ", " + rewarded + ");";
                webView.evaluateJavascript(js, null);
            });
        }

        private void notifyStarted(String callbackId) {
            activity.runOnUiThread(() -> {
                String safeId = callbackId.replace("'", "");
                String js = "if (window.__knowzaUnityAdStarted) window.__knowzaUnityAdStarted('"
                    + safeId + "');";
                webView.evaluateJavascript(js, null);
            });
        }

        public void preloadAds() {
            activity.runOnUiThread(() -> {
                loadInterstitialInternal(null);
                loadRewardedInternal(null);
            });
        }

        private void loadInterstitialInternal(String showOnReadyCallbackId) {
            if (cachedInterstitial != null) {
                if (showOnReadyCallbackId != null) {
                    InterstitialAd ad = cachedInterstitial;
                    cachedInterstitial = null;
                    presentInterstitial(ad, showOnReadyCallbackId);
                }
                return;
            }
            if (loadingInterstitial && showOnReadyCallbackId == null) {
                return;
            }
            loadingInterstitial = true;
            AdRequest request = new AdRequest.Builder().build();
            InterstitialAd.load(activity, interstitialUnitId, request, new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(InterstitialAd ad) {
                    loadingInterstitial = false;
                    Log.i(TAG_ADMOB, "Interstitial ad loaded.");
                    if (showOnReadyCallbackId != null) {
                        presentInterstitial(ad, showOnReadyCallbackId);
                    } else {
                        cachedInterstitial = ad;
                    }
                }

                @Override
                public void onAdFailedToLoad(LoadAdError err) {
                    loadingInterstitial = false;
                    cachedInterstitial = null;
                    Log.w(TAG_ADMOB, "Interstitial failed to load (" + err.getCode() + "): " + err.getMessage());
                    if (showOnReadyCallbackId != null) {
                        notifyJs(showOnReadyCallbackId, false, false);
                    }
                }
            });
        }

        private void presentInterstitial(InterstitialAd ad, String callbackId) {
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdShowedFullScreenContent() {
                    notifyStarted(callbackId);
                }

                @Override
                public void onAdDismissedFullScreenContent() {
                    notifyJs(callbackId, true, true);
                    loadInterstitialInternal(null);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError err) {
                    Log.w(TAG_ADMOB, "Interstitial failed to show: " + err.getMessage());
                    notifyJs(callbackId, false, false);
                    loadInterstitialInternal(null);
                }
            });
            ad.show(activity);
        }

        private void loadRewardedInternal(String showOnReadyCallbackId) {
            if (cachedRewarded != null) {
                if (showOnReadyCallbackId != null) {
                    RewardedAd ad = cachedRewarded;
                    cachedRewarded = null;
                    presentRewarded(ad, showOnReadyCallbackId);
                }
                return;
            }
            if (loadingRewarded && showOnReadyCallbackId == null) {
                return;
            }
            loadingRewarded = true;
            AdRequest request = new AdRequest.Builder().build();
            RewardedAd.load(activity, rewardedUnitId, request, new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(RewardedAd ad) {
                    loadingRewarded = false;
                    Log.i(TAG_ADMOB, "Rewarded ad loaded.");
                    if (showOnReadyCallbackId != null) {
                        presentRewarded(ad, showOnReadyCallbackId);
                    } else {
                        cachedRewarded = ad;
                    }
                }

                @Override
                public void onAdFailedToLoad(LoadAdError err) {
                    loadingRewarded = false;
                    cachedRewarded = null;
                    Log.w(TAG_ADMOB, "Rewarded failed to load (" + err.getCode() + "): " + err.getMessage());
                    if (showOnReadyCallbackId != null) {
                        notifyJs(showOnReadyCallbackId, false, false);
                    }
                }
            });
        }

        private void presentRewarded(RewardedAd ad, String callbackId) {
            final boolean[] earned = { false };
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdShowedFullScreenContent() {
                    notifyStarted(callbackId);
                }

                @Override
                public void onAdDismissedFullScreenContent() {
                    notifyJs(callbackId, true, earned[0]);
                    loadRewardedInternal(null);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(AdError err) {
                    Log.w(TAG_ADMOB, "Rewarded failed to show: " + err.getMessage());
                    notifyJs(callbackId, false, false);
                    loadRewardedInternal(null);
                }
            });
            ad.show(activity, rewardItem -> {
                earned[0] = true;
            });
        }

        @JavascriptInterface
        public boolean isAvailable() {
            return adsSdkInitialized || interstitialUnitId != null;
        }

        @JavascriptInterface
        public void showInterstitial(String callbackId) {
            activity.runOnUiThread(() -> loadInterstitialInternal(callbackId));
        }

        @JavascriptInterface
        public void showRewarded(String callbackId) {
            activity.runOnUiThread(() -> loadRewardedInternal(callbackId));
        }
    }

    /**
     * Google Play Billing Library v8 bridge for INAPP packages, Gem top-ups, and SUBS VIP plans.
     */
    public static class KnowzaPlayBillingBridge implements PurchasesUpdatedListener {
        private final Activity activity;
        private final WebView webView;
        private final BillingClient billingClient;
        private final Map<String, ProductDetails> productCache = new HashMap<>();
        private String pendingCallbackId = "";
        private String pendingProductId = "";
        private boolean pendingConsumable = false;

        public KnowzaPlayBillingBridge(Activity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
            this.billingClient = BillingClient.newBuilder(activity.getApplicationContext())
                .enablePendingPurchases(
                    PendingPurchasesParams.newBuilder()
                        .enableOneTimeProducts()
                        .enablePrepaidPlans()
                        .build()
                )
                .enableAutoServiceReconnection()
                .setListener(this)
                .build();
            // Pre-warm Play Billing connection on startup
            ensureConnected(() -> {}, null);
        }

        private String escapeJs(String value) {
            if (value == null) return "";
            return value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ");
        }

        private void notifyPurchaseJs(String callbackId, String status, String productId, String token, String message) {
            activity.runOnUiThread(() -> {
                String js = "if (window.__knowzaPlayBillingResult) window.__knowzaPlayBillingResult('"
                    + escapeJs(callbackId) + "', '"
                    + escapeJs(status) + "', '"
                    + escapeJs(productId) + "', '"
                    + escapeJs(token) + "', '"
                    + escapeJs(message) + "');";
                webView.evaluateJavascript(js, null);
            });
        }

        private void notifyRestoreJs(String callbackId, List<String> productIds, Map<String, String> tokens) {
            activity.runOnUiThread(() -> {
                JSONArray idsJson = new JSONArray(productIds);
                JSONObject tokensJson = new JSONObject(tokens);
                String js = "if (window.__knowzaPlayRestoreResult) window.__knowzaPlayRestoreResult('"
                    + escapeJs(callbackId) + "', "
                    + idsJson.toString() + ", "
                    + tokensJson.toString() + ");";
                webView.evaluateJavascript(js, null);
            });
        }

        private void ensureConnected(Runnable onReady, java.util.function.Consumer<String> onUnavailable) {
            if (billingClient.isReady()) {
                onReady.run();
                return;
            }
            billingClient.startConnection(new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(BillingResult result) {
                    if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                        onReady.run();
                    } else if (onUnavailable != null) {
                        String msg = "Play Billing bağlantı hatası (" + result.getResponseCode() + "): "
                            + (result.getDebugMessage() != null ? result.getDebugMessage() : "");
                        onUnavailable.accept(msg);
                    }
                }

                @Override
                public void onBillingServiceDisconnected() {
                    // Client will reconnect automatically on next ensureConnected call
                }
            });
        }

        @JavascriptInterface
        public boolean isPlayStoreInstalled() {
            try {
                activity.getPackageManager().getPackageInfo("com.android.vending", 0);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void queryProducts(String productsJson) {
            ensureConnected(() -> {
                try {
                    JSONArray arr = new JSONArray(productsJson);
                    List<QueryProductDetailsParams.Product> inappList = new ArrayList<>();
                    List<QueryProductDetailsParams.Product> subsList = new ArrayList<>();
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject obj = arr.getJSONObject(i);
                        String id = obj.optString("id", "");
                        String type = obj.optString("type", "inapp");
                        if (id.isEmpty()) continue;
                        if ("subs".equals(type)) {
                            subsList.add(QueryProductDetailsParams.Product.newBuilder()
                                .setProductId(id)
                                .setProductType(BillingClient.ProductType.SUBS)
                                .build());
                        } else {
                            inappList.add(QueryProductDetailsParams.Product.newBuilder()
                                .setProductId(id)
                                .setProductType(BillingClient.ProductType.INAPP)
                                .build());
                        }
                    }

                    JSONObject priceMap = new JSONObject();
                    Runnable emit = () -> activity.runOnUiThread(() -> {
                        String js = "if (window.__knowzaPlayProductsResult) window.__knowzaPlayProductsResult("
                            + priceMap.toString() + ");";
                        webView.evaluateJavascript(js, null);
                    });

                    Runnable querySubs = () -> {
                        if (subsList.isEmpty()) {
                            emit.run();
                            return;
                        }
                        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                            .setProductList(subsList)
                            .build();
                        billingClient.queryProductDetailsAsync(params, (res, productDetailsResult) -> {
                            List<ProductDetails> detailsList = productDetailsResult != null ? productDetailsResult.getProductDetailsList() : null;
                            if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                                for (ProductDetails d : detailsList) {
                                    productCache.put(d.getProductId(), d);
                                    try {
                                        List<ProductDetails.SubscriptionOfferDetails> offers = d.getSubscriptionOfferDetails();
                                        if (offers != null && !offers.isEmpty() && !offers.get(0).getPricingPhases().getPricingPhaseList().isEmpty()) {
                                            priceMap.put(d.getProductId(), offers.get(0).getPricingPhases().getPricingPhaseList().get(0).getFormattedPrice());
                                        }
                                    } catch (Exception ignored) {}
                                }
                            }
                            emit.run();
                        });
                    };

                    if (inappList.isEmpty()) {
                        querySubs.run();
                    } else {
                        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                            .setProductList(inappList)
                            .build();
                        billingClient.queryProductDetailsAsync(params, (res, productDetailsResult) -> {
                            List<ProductDetails> detailsList = productDetailsResult != null ? productDetailsResult.getProductDetailsList() : null;
                            if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                                for (ProductDetails d : detailsList) {
                                    productCache.put(d.getProductId(), d);
                                    try {
                                        List<ProductDetails.OneTimePurchaseOfferDetails> otpOffers = d.getOneTimePurchaseOfferDetailsList();
                                        if (otpOffers != null && !otpOffers.isEmpty()) {
                                            priceMap.put(d.getProductId(), otpOffers.get(0).getFormattedPrice());
                                        } else {
                                            ProductDetails.OneTimePurchaseOfferDetails offer = d.getOneTimePurchaseOfferDetails();
                                            if (offer != null) {
                                                priceMap.put(d.getProductId(), offer.getFormattedPrice());
                                            }
                                        }
                                    } catch (Exception ignored) {}
                                }
                            }
                            querySubs.run();
                        });
                    }
                } catch (Exception e) {
                    // ignore invalid payload
                }
            }, err -> {});
        }

        @JavascriptInterface
        public void launchPurchase(String callbackId, String productId, String productType, boolean isConsumable) {
            pendingCallbackId = callbackId;
            pendingProductId = productId;
            pendingConsumable = isConsumable;

            ensureConnected(() -> {
                String playType = "subs".equals(productType)
                    ? BillingClient.ProductType.SUBS
                    : BillingClient.ProductType.INAPP;

                ProductDetails cached = productCache.get(productId);
                if (cached != null && playType.equals(cached.getProductType())) {
                    startFlowWithDetails(cached, callbackId, productId);
                    return;
                }

                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(Collections.singletonList(
                        QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(productId)
                            .setProductType(playType)
                            .build()
                    ))
                    .build();

                billingClient.queryProductDetailsAsync(params, (res, productDetailsResult) -> {
                    List<ProductDetails> list = productDetailsResult != null ? productDetailsResult.getProductDetailsList() : null;
                    if (res.getResponseCode() != BillingClient.BillingResponseCode.OK || list == null || list.isEmpty()) {
                        String detail = "Play Billing (" + res.getResponseCode() + "): "
                            + (res.getDebugMessage() != null && !res.getDebugMessage().isEmpty()
                                ? res.getDebugMessage()
                                : "SKU bulunamadı/aktif değil: " + productId);
                        notifyPurchaseJs(callbackId, "UNAVAILABLE", productId, "", detail);
                        return;
                    }
                    ProductDetails details = list.get(0);
                    productCache.put(productId, details);
                    startFlowWithDetails(details, callbackId, productId);
                });
            }, errMsg -> notifyPurchaseJs(callbackId, "UNAVAILABLE", productId, "", errMsg));
        }

        private void startFlowWithDetails(ProductDetails details, String callbackId, String productId) {
            activity.runOnUiThread(() -> {
                try {
                    BillingFlowParams.ProductDetailsParams.Builder prodBuilder =
                        BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);

                    if (BillingClient.ProductType.SUBS.equals(details.getProductType())) {
                        List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
                        if (offers == null || offers.isEmpty()) {
                            notifyPurchaseJs(callbackId, "UNAVAILABLE", productId, "", "No active subscription offer in Play Console.");
                            return;
                        }
                        prodBuilder.setOfferToken(offers.get(0).getOfferToken());
                    }

                    BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                        .setProductDetailsParamsList(Collections.singletonList(prodBuilder.build()))
                        .build();

                    BillingResult launchRes = billingClient.launchBillingFlow(activity, flowParams);
                    if (launchRes.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        notifyPurchaseJs(callbackId, "ERROR", productId, "", launchRes.getDebugMessage());
                    }
                } catch (Exception e) {
                    notifyPurchaseJs(callbackId, "ERROR", productId, "", e.getMessage());
                }
            });
        }

        @Override
        public void onPurchasesUpdated(BillingResult billingResult, List<Purchase> purchases) {
            final String cbId = pendingCallbackId != null ? pendingCallbackId : "";
            final String prodId = pendingProductId != null ? pendingProductId : "";
            final boolean isConsumable = pendingConsumable;
            pendingCallbackId = "";
            pendingProductId = "";

            int code = billingResult.getResponseCode();
            if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                notifyPurchaseJs(cbId, "CANCELED", prodId, "", "Satın alma iptal edildi.");
                return;
            }
            if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                notifyPurchaseJs(cbId, "PURCHASED", prodId, "already_owned_play_store", "Bu ürün Google Play hesabında zaten aktif.");
                return;
            }
            if (code != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
                String dbg = billingResult.getDebugMessage() != null ? billingResult.getDebugMessage() : "";
                String status = (code == BillingClient.BillingResponseCode.ITEM_UNAVAILABLE
                    || code == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE
                    || code == BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE
                    || code == BillingClient.BillingResponseCode.DEVELOPER_ERROR)
                    ? "UNAVAILABLE"
                    : "ERROR";
                String errMsg = "Play Ödeme (" + code + "): " + dbg;
                notifyPurchaseJs(cbId, status, prodId, "", errMsg);
                return;
            }

            boolean delivered = false;
            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    delivered = true;
                    String sku = p.getProducts().isEmpty() ? prodId : p.getProducts().get(0);
                    String token = p.getPurchaseToken();
                    if (isConsumable) {
                        ConsumeParams consumeParams = ConsumeParams.newBuilder()
                            .setPurchaseToken(token)
                            .build();
                        billingClient.consumeAsync(consumeParams, (res, t) ->
                            notifyPurchaseJs(cbId, "PURCHASED", sku, token, "Play Store satın alma onaylandı."));
                    } else if (!p.isAcknowledged()) {
                        AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                            .setPurchaseToken(token)
                            .build();
                        billingClient.acknowledgePurchase(ackParams, res ->
                            notifyPurchaseJs(cbId, "PURCHASED", sku, token, "Play Store satın alma onaylandı."));
                    } else {
                        notifyPurchaseJs(cbId, "PURCHASED", sku, token, "Play Store satın alma onaylandı.");
                    }
                    break;
                }
            }
            if (!delivered && !cbId.isEmpty()) {
                notifyPurchaseJs(cbId, "ERROR", prodId, "", "Satın alma beklemede veya tamamlanmadı.");
            }
        }

        @JavascriptInterface
        public void restorePurchases(String callbackId) {
            ensureConnected(() -> {
                List<String> ownedIds = new ArrayList<>();
                Map<String, String> tokenMap = new HashMap<>();

                QueryPurchasesParams inappParams = QueryPurchasesParams.newBuilder()
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build();
                billingClient.queryPurchasesAsync(inappParams, (res1, inappPurchases) -> {
                    if (res1.getResponseCode() == BillingClient.BillingResponseCode.OK && inappPurchases != null) {
                        for (Purchase p : inappPurchases) {
                            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                for (String pid : p.getProducts()) {
                                    ownedIds.add(pid);
                                    tokenMap.put(pid, p.getPurchaseToken());
                                }
                                if (!p.isAcknowledged()) {
                                    billingClient.acknowledgePurchase(
                                        AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
                                        r -> {}
                                    );
                                }
                            }
                        }
                    }

                    QueryPurchasesParams subsParams = QueryPurchasesParams.newBuilder()
                        .setProductType(BillingClient.ProductType.SUBS)
                        .build();
                    billingClient.queryPurchasesAsync(subsParams, (res2, subsPurchases) -> {
                        if (res2.getResponseCode() == BillingClient.BillingResponseCode.OK && subsPurchases != null) {
                            for (Purchase p : subsPurchases) {
                                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                    for (String pid : p.getProducts()) {
                                        if (!ownedIds.contains(pid)) ownedIds.add(pid);
                                        tokenMap.put(pid, p.getPurchaseToken());
                                    }
                                    if (!p.isAcknowledged()) {
                                        billingClient.acknowledgePurchase(
                                            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
                                            r -> {}
                                        );
                                    }
                                }
                            }
                        }
                        notifyRestoreJs(callbackId, ownedIds, tokenMap);
                    });
                });
            }, err -> notifyRestoreJs(callbackId, Collections.emptyList(), Collections.emptyMap()));
        }
    }

    /**
     * Native Android SpeechRecognizer + TextToSpeech bridge for reliable hands-free AI tutoring.
     */
    public class KnowzaVoiceBridge implements TextToSpeech.OnInitListener {
        private final Activity activity;
        private final WebView webView;
        private TextToSpeech tts;
        private MediaPlayer mediaPlayer;
        private String activeMediaCallbackId = "";
        private volatile boolean ttsReady = false;
        private SpeechRecognizer speechRecognizer;
        private boolean triedGoogleEngine = false;

        public KnowzaVoiceBridge(Activity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
            Context appCtx = activity.getApplicationContext();
            if (isPackageInstalled(appCtx, "com.google.android.tts")) {
                triedGoogleEngine = true;
                this.tts = new TextToSpeech(appCtx, this, "com.google.android.tts");
            } else {
                this.tts = new TextToSpeech(appCtx, this);
            }
        }

        private boolean isPackageInstalled(Context ctx, String pkgName) {
            try {
                ctx.getPackageManager().getPackageInfo(pkgName, 0);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        private String escapeJs(String value) {
            if (value == null) return "";
            return value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
        }

        private void selectBestVoice(Locale targetLocale, boolean preferMale) {
            if (tts == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
            try {
                Set<Voice> voices = tts.getVoices();
                if (voices == null || voices.isEmpty()) return;
                String targetLang = targetLocale.getLanguage();
                Voice bestVoice = null;
                int bestScore = -1;
                for (Voice v : voices) {
                    if (v == null || v.getLocale() == null) continue;
                    if (!targetLang.equalsIgnoreCase(v.getLocale().getLanguage())) continue;
                    int score = v.getQuality();
                    String name = v.getName() != null ? v.getName().toLowerCase(Locale.ROOT) : "";
                    if (name.contains("network") || name.contains("neural") || name.contains("wavenet")) score += 250;
                    if (v.getQuality() >= Voice.QUALITY_HIGH) score += 150;
                    if (targetLocale.getCountry().equalsIgnoreCase(v.getLocale().getCountry())) score += 80;
                    boolean soundsMale = name.contains("mfb") || name.contains("mfk") || name.contains("male") || name.contains("tpd") || name.contains("iom");
                    if (preferMale && soundsMale) score += 60;
                    if (!preferMale && !soundsMale) score += 60;
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
                        score -= 500;
                    }
                    if (score > bestScore) {
                        bestScore = score;
                        bestVoice = v;
                    }
                }
                if (bestVoice != null) {
                    tts.setVoice(bestVoice);
                }
            } catch (Exception ignored) {}
        }

        @Override
        public void onInit(int status) {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                Locale trLocale = new Locale("tr", "TR");
                tts.setLanguage(trLocale);
                selectBestVoice(trLocale, false);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        notifyTtsDone(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        notifyTtsDone(utteranceId);
                    }
                });
            } else if (triedGoogleEngine) {
                triedGoogleEngine = false;
                try {
                    if (tts != null) tts.shutdown();
                } catch (Exception ignored) {}
                tts = new TextToSpeech(activity.getApplicationContext(), this);
            }
        }

        private void notifyTtsDone(String callbackId) {
            activity.runOnUiThread(() -> {
                String js = "if (window.__knowzaNativeTtsDone) window.__knowzaNativeTtsDone('" + escapeJs(callbackId) + "');";
                webView.evaluateJavascript(js, null);
            });
        }

        void notifyMicPermission(boolean granted) {
            activity.runOnUiThread(() -> {
                String js = "if (window.__knowzaMicPermissionResult) window.__knowzaMicPermissionResult(" + granted + ");";
                webView.evaluateJavascript(js, null);
            });
        }

        void notifyVoicePartial(String callbackId, String text) {
            activity.runOnUiThread(() -> {
                String js = "if (window.__knowzaNativeVoicePartial) window.__knowzaNativeVoicePartial('"
                    + escapeJs(callbackId) + "', '" + escapeJs(text) + "');";
                webView.evaluateJavascript(js, null);
            });
        }

        void notifyVoiceResult(String callbackId, boolean ok, String text, String error) {
            activity.runOnUiThread(() -> {
                String js = "if (window.__knowzaNativeVoiceResult) window.__knowzaNativeVoiceResult('"
                    + escapeJs(callbackId) + "', " + ok + ", '" + escapeJs(text) + "', '" + escapeJs(error) + "');";
                webView.evaluateJavascript(js, null);
            });
        }

        @JavascriptInterface
        public boolean isTtsAvailable() {
            return ttsReady;
        }

        @JavascriptInterface
        public boolean isSpeechRecognitionAvailable() {
            return SpeechRecognizer.isRecognitionAvailable(activity.getApplicationContext());
        }

        @JavascriptInterface
        public boolean hasMicPermission() {
            return ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void ensureMicPermission() {
            if (hasMicPermission()) {
                notifyMicPermission(true);
                return;
            }
            pendingMicAutoStart = false;
            ActivityCompat.requestPermissions(activity, new String[] { Manifest.permission.RECORD_AUDIO }, REQ_RECORD_AUDIO);
        }

        private void releaseMediaPlayer(boolean notifyPrev) {
            if (mediaPlayer != null) {
                try {
                    if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                } catch (Exception ignored) {}
                try {
                    mediaPlayer.release();
                } catch (Exception ignored) {}
                mediaPlayer = null;
            }
            if (notifyPrev && !activeMediaCallbackId.isEmpty()) {
                String cb = activeMediaCallbackId;
                activeMediaCallbackId = "";
                notifyTtsDone(cb);
            } else {
                activeMediaCallbackId = "";
            }
        }

        @JavascriptInterface
        public void playAudioBase64(String base64Audio, String callbackId) {
            activity.runOnUiThread(() -> {
                releaseMediaPlayer(true);
                if (tts != null) {
                    try {
                        tts.stop();
                    } catch (Exception ignored) {}
                }
                if (base64Audio == null || base64Audio.isEmpty()) {
                    notifyTtsDone(callbackId);
                    return;
                }
                try {
                    byte[] audioBytes = Base64.decode(base64Audio, Base64.DEFAULT);
                    File outFile = new File(activity.getCacheDir(), "knowza_gemini_tts.wav");
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(audioBytes);
                    }
                    MediaPlayer mp = new MediaPlayer();
                    mediaPlayer = mp;
                    activeMediaCallbackId = callbackId != null ? callbackId : "";
                    mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                    );
                    mp.setDataSource(outFile.getAbsolutePath());
                    mp.setOnCompletionListener(player -> releaseMediaPlayer(true));
                    mp.setOnErrorListener((player, what, extra) -> {
                        releaseMediaPlayer(true);
                        return true;
                    });
                    mp.prepareAsync();
                    mp.setOnPreparedListener(MediaPlayer::start);
                } catch (Exception e) {
                    releaseMediaPlayer(false);
                    notifyTtsDone(callbackId);
                }
            });
        }

        @JavascriptInterface
        public void speak(String text, String langCode, float pitch, float rate, String callbackId) {
            activity.runOnUiThread(() -> {
                releaseMediaPlayer(false);
                if (!ttsReady || tts == null) {
                    notifyTtsDone(callbackId);
                    return;
                }
                Locale targetLocale = "en".equalsIgnoreCase(langCode) ? Locale.US : new Locale("tr", "TR");
                int langRes = tts.setLanguage(targetLocale);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(Locale.getDefault());
                }
                selectBestVoice(targetLocale, pitch < 0.96f);
                tts.setPitch(Math.max(0.75f, Math.min(1.25f, pitch)));
                tts.setSpeechRate(Math.max(0.85f, Math.min(1.18f, rate)));
                Bundle params = new Bundle();
                params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, callbackId);
                tts.speak(text != null ? text : "", TextToSpeech.QUEUE_FLUSH, params, callbackId);
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            activity.runOnUiThread(() -> {
                releaseMediaPlayer(true);
                if (tts != null) {
                    tts.stop();
                }
            });
        }

        @JavascriptInterface
        public void startListening(String langTag, String callbackId) {
            if (!hasMicPermission()) {
                pendingMicCallbackId = callbackId;
                pendingMicLang = langTag != null ? langTag : "tr-TR";
                pendingMicAutoStart = true;
                ActivityCompat.requestPermissions(activity, new String[] { Manifest.permission.RECORD_AUDIO }, REQ_RECORD_AUDIO);
                return;
            }
            activity.runOnUiThread(() -> {
                try {
                    if (speechRecognizer != null) {
                        speechRecognizer.destroy();
                        speechRecognizer = null;
                    }
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(activity.getApplicationContext());
                    final String[] lastPartial = { "" };
                    final boolean[] settled = { false };

                    speechRecognizer.setRecognitionListener(new RecognitionListener() {
                        @Override public void onReadyForSpeech(Bundle params) {}
                        @Override public void onBeginningOfSpeech() {}
                        @Override public void onRmsChanged(float rmsdB) {}
                        @Override public void onBufferReceived(byte[] buffer) {}
                        @Override public void onEndOfSpeech() {}
                        @Override public void onEvent(int eventType, Bundle params) {}

                        @Override
                        public void onPartialResults(Bundle partialResults) {
                            ArrayList<String> matches = partialResults != null
                                ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            if (matches != null && !matches.isEmpty()) {
                                lastPartial[0] = matches.get(0);
                                notifyVoicePartial(callbackId, lastPartial[0]);
                            }
                        }

                        @Override
                        public void onResults(Bundle results) {
                            if (settled[0]) return;
                            settled[0] = true;
                            ArrayList<String> matches = results != null
                                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            String best = (matches != null && !matches.isEmpty()) ? matches.get(0) : lastPartial[0];
                            if (best != null && !best.trim().isEmpty()) {
                                notifyVoiceResult(callbackId, true, best.trim(), "");
                            } else {
                                notifyVoiceResult(callbackId, false, "", "no_speech");
                            }
                        }

                        @Override
                        public void onError(int error) {
                            if (settled[0]) return;
                            settled[0] = true;
                            if (lastPartial[0] != null && !lastPartial[0].trim().isEmpty()) {
                                notifyVoiceResult(callbackId, true, lastPartial[0].trim(), "");
                                return;
                            }
                            String errTag = error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS
                                ? "permission_denied"
                                : (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)
                                    ? "no_speech"
                                    : "recognizer_error_" + error;
                            notifyVoiceResult(callbackId, false, "", errTag);
                        }
                    });

                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag != null && !langTag.isEmpty() ? langTag : "tr-TR");
                    intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                    intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                    speechRecognizer.startListening(intent);
                } catch (Exception e) {
                    notifyVoiceResult(callbackId, false, "", "start_failed");
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            activity.runOnUiThread(() -> {
                if (speechRecognizer != null) {
                    speechRecognizer.stopListening();
                }
            });
        }

        public void shutdown() {
            try {
                releaseMediaPlayer(false);
                if (tts != null) {
                    tts.stop();
                    tts.shutdown();
                    tts = null;
                }
                if (speechRecognizer != null) {
                    speechRecognizer.destroy();
                    speechRecognizer = null;
                }
            } catch (Exception ignored) {}
        }
    }
}
