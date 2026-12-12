package com.knowza.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.Locale;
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
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsShowOptions;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String INTERSTITIAL_PLACEMENT = "Interstitial_Android";
    private static final String INTERSTITIAL_FALLBACK = "video";
    private static final String REWARDED_PLACEMENT = "Rewarded_Android";
    private static final String REWARDED_FALLBACK = "rewardedVideo";
    private static final int REQ_RECORD_AUDIO = 902;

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
                            boolean isInterstitial = INTERSTITIAL_PLACEMENT.equals(placementId) || INTERSTITIAL_FALLBACK.equals(placementId);
                            notifyJs(callbackId, true, isInterstitial ? (completed || state == UnityAds.UnityAdsShowCompletionState.SKIPPED) : completed);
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
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .setListener(this)
                .build();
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

        private void ensureConnected(Runnable onReady, Runnable onUnavailable) {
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
                        onUnavailable.run();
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
            }, () -> {});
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
                        notifyPurchaseJs(callbackId, "UNAVAILABLE", productId, "", "Play Console SKU not yet active: " + productId);
                        return;
                    }
                    ProductDetails details = list.get(0);
                    productCache.put(productId, details);
                    startFlowWithDetails(details, callbackId, productId);
                });
            }, () -> notifyPurchaseJs(callbackId, "UNAVAILABLE", productId, "", "Google Play Billing unavailable on this device."));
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
            int code = billingResult.getResponseCode();
            if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                notifyPurchaseJs(pendingCallbackId, "CANCELED", pendingProductId, "", "Satın alma iptal edildi.");
                return;
            }
            if (code != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
                notifyPurchaseJs(pendingCallbackId, "ERROR", pendingProductId, "", billingResult.getDebugMessage());
                return;
            }

            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    String sku = p.getProducts().isEmpty() ? pendingProductId : p.getProducts().get(0);
                    String token = p.getPurchaseToken();
                    if (pendingConsumable) {
                        ConsumeParams consumeParams = ConsumeParams.newBuilder()
                            .setPurchaseToken(token)
                            .build();
                        billingClient.consumeAsync(consumeParams, (res, t) ->
                            notifyPurchaseJs(pendingCallbackId, "PURCHASED", sku, token, "Play Store satın alma onaylandı."));
                    } else if (!p.isAcknowledged()) {
                        AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                            .setPurchaseToken(token)
                            .build();
                        billingClient.acknowledgePurchase(ackParams, res ->
                            notifyPurchaseJs(pendingCallbackId, "PURCHASED", sku, token, "Play Store satın alma onaylandı."));
                    } else {
                        notifyPurchaseJs(pendingCallbackId, "PURCHASED", sku, token, "Play Store satın alma onaylandı.");
                    }
                }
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
            }, () -> notifyRestoreJs(callbackId, Collections.emptyList(), Collections.emptyMap()));
        }
    }

    /**
     * Native Android SpeechRecognizer + TextToSpeech bridge for reliable hands-free AI tutoring.
     */
    public class KnowzaVoiceBridge implements TextToSpeech.OnInitListener {
        private final Activity activity;
        private final WebView webView;
        private TextToSpeech tts;
        private volatile boolean ttsReady = false;
        private SpeechRecognizer speechRecognizer;

        public KnowzaVoiceBridge(Activity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
            this.tts = new TextToSpeech(activity.getApplicationContext(), this);
        }

        private String escapeJs(String value) {
            if (value == null) return "";
            return value.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
        }

        @Override
        public void onInit(int status) {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                tts.setLanguage(new Locale("tr", "TR"));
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

        @JavascriptInterface
        public void speak(String text, String langCode, float pitch, float rate, String callbackId) {
            activity.runOnUiThread(() -> {
                if (!ttsReady || tts == null) {
                    notifyTtsDone(callbackId);
                    return;
                }
                Locale targetLocale = "en".equalsIgnoreCase(langCode) ? Locale.US : new Locale("tr", "TR");
                int langRes = tts.setLanguage(targetLocale);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(Locale.getDefault());
                }
                tts.setPitch(Math.max(0.6f, Math.min(1.5f, pitch)));
                tts.setSpeechRate(Math.max(0.75f, Math.min(1.4f, rate)));
                Bundle params = new Bundle();
                params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, callbackId);
                tts.speak(text != null ? text : "", TextToSpeech.QUEUE_FLUSH, params, callbackId);
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            activity.runOnUiThread(() -> {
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
