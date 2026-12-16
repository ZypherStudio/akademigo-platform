export type PlayBillingStatus = 'PURCHASED' | 'CANCELED' | 'UNAVAILABLE' | 'ERROR';

export interface PlayBillingPurchaseResult {
  status: PlayBillingStatus;
  productId: string;
  purchaseToken?: string;
  message: string;
}

export interface PlayRestoreResult {
  ownedProductIds: string[];
  tokens: Record<string, string>;
}

declare global {
  interface Window {
    KnowzaPlayBilling?: {
      isPlayStoreInstalled?: () => boolean;
      queryProducts?: (productsJson: string) => void;
      launchPurchase?: (
        callbackId: string,
        productId: string,
        productType: 'inapp' | 'subs',
        isConsumable: boolean
      ) => void;
      restorePurchases?: (callbackId: string) => void;
    };
    __knowzaPlayBillingResult?: (
      callbackId: string,
      status: PlayBillingStatus,
      productId: string,
      token: string,
      message: string
    ) => void;
    __knowzaPlayRestoreResult?: (
      callbackId: string,
      ownedProductIds: string[],
      tokens: Record<string, string>
    ) => void;
    __knowzaPlayProductsResult?: (priceMap: Record<string, string>) => void;
  }
}

const pendingPurchaseResolvers = new Map<string, (res: PlayBillingPurchaseResult) => void>();
const pendingRestoreResolvers = new Map<string, (res: PlayRestoreResult) => void>();
let livePriceMap: Record<string, string> = {};
const priceListeners = new Set<(prices: Record<string, string>) => void>();

function ensureGlobalBillingHooks() {
  if (typeof window === 'undefined') return;

  if (!window.__knowzaPlayBillingResult) {
    window.__knowzaPlayBillingResult = (callbackId, status, productId, purchaseToken, message) => {
      const resolver = pendingPurchaseResolvers.get(callbackId);
      if (resolver) {
        pendingPurchaseResolvers.delete(callbackId);
        resolver({ status, productId, purchaseToken, message });
      }
    };
  }

  if (!window.__knowzaPlayRestoreResult) {
    window.__knowzaPlayRestoreResult = (callbackId, ownedProductIds, tokens) => {
      const resolver = pendingRestoreResolvers.get(callbackId);
      if (resolver) {
        pendingRestoreResolvers.delete(callbackId);
        resolver({
          ownedProductIds: Array.isArray(ownedProductIds) ? ownedProductIds : [],
          tokens: tokens || {},
        });
      }
    };
  }

  if (!window.__knowzaPlayProductsResult) {
    window.__knowzaPlayProductsResult = (priceMap) => {
      livePriceMap = { ...livePriceMap, ...(priceMap || {}) };
      priceListeners.forEach((cb) => cb(livePriceMap));
    };
  }
}

export function isNativePlayBillingAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.KnowzaPlayBilling?.launchPurchase && window.KnowzaPlayBilling?.isPlayStoreInstalled?.());
}

export function queryPlayStoreProducts(
  products: { id: string; type: 'inapp' | 'subs' }[],
  onPrices?: (prices: Record<string, string>) => void
): () => void {
  ensureGlobalBillingHooks();
  if (onPrices) {
    priceListeners.add(onPrices);
    if (Object.keys(livePriceMap).length > 0) {
      onPrices(livePriceMap);
    }
  }
  try {
    if (window.KnowzaPlayBilling?.queryProducts) {
      window.KnowzaPlayBilling.queryProducts(JSON.stringify(products));
    }
  } catch {
    // ignore native query errors on web/emulator
  }
  return () => {
    if (onPrices) priceListeners.delete(onPrices);
  };
}

export function getPlayStoreFormattedPrice(productId: string, fallbackPrice: string): string {
  return livePriceMap[productId] || fallbackPrice;
}

export function launchPlayStorePurchase(
  productId: string,
  productType: 'inapp' | 'subs' = 'inapp',
  isConsumable = false
): Promise<PlayBillingPurchaseResult> {
  ensureGlobalBillingHooks();
  if (typeof window === 'undefined' || !window.KnowzaPlayBilling?.launchPurchase) {
    return Promise.resolve({
      status: 'UNAVAILABLE',
      productId,
      message: 'Web/Test önizleme ortamı: Google Play ödeme penceresi Android Play Store yüklemesinde açılır.',
    });
  }

  const callbackId = `pb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingPurchaseResolvers.has(callbackId)) {
        pendingPurchaseResolvers.delete(callbackId);
        resolve({
          status: 'UNAVAILABLE',
          productId,
          message: 'Google Play Billing zaman aşımına uğradı.',
        });
      }
    }, 300000);

    pendingPurchaseResolvers.set(callbackId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      window.KnowzaPlayBilling!.launchPurchase!(callbackId, productId, productType, isConsumable);
    } catch {
      window.clearTimeout(timer);
      pendingPurchaseResolvers.delete(callbackId);
      resolve({
        status: 'ERROR',
        productId,
        message: 'Google Play ödeme başlatılamadı.',
      });
    }
  });
}

export function restorePlayStorePurchases(): Promise<PlayRestoreResult> {
  ensureGlobalBillingHooks();
  if (typeof window === 'undefined' || !window.KnowzaPlayBilling?.restorePurchases) {
    return Promise.resolve({ ownedProductIds: [], tokens: {} });
  }

  const callbackId = `pr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      if (pendingRestoreResolvers.has(callbackId)) {
        pendingRestoreResolvers.delete(callbackId);
        resolve({ ownedProductIds: [], tokens: {} });
      }
    }, 10000);

    pendingRestoreResolvers.set(callbackId, (res) => {
      window.clearTimeout(timer);
      resolve(res);
    });

    try {
      window.KnowzaPlayBilling!.restorePurchases!(callbackId);
    } catch {
      window.clearTimeout(timer);
      pendingRestoreResolvers.delete(callbackId);
      resolve({ ownedProductIds: [], tokens: {} });
    }
  });
}
