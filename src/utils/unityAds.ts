// Native Unity Ads Bridge for Android Play Store App
// Falls back cleanly to false on web browsers so AdInterstitialModal handles web preview.

type UnityCallback = (shown: boolean, rewarded: boolean) => void;

const pendingCallbacks = new Map<string, UnityCallback>();

declare global {
  interface Window {
    KnowzaNativeAds?: {
      isAvailable: () => boolean;
      showInterstitial: (callbackId: string) => void;
      showRewarded: (callbackId: string) => void;
    };
    __knowzaUnityAdResult?: (callbackId: string, shown: boolean, rewarded: boolean) => void;
    __knowzaUnityAdStarted?: (callbackId: string) => void;
  }
}

if (typeof window !== 'undefined') {
  window.__knowzaUnityAdResult = (callbackId: string, shown: boolean, rewarded: boolean) => {
    const cb = pendingCallbacks.get(callbackId);
    if (cb) {
      pendingCallbacks.delete(callbackId);
      cb(shown, rewarded);
    }
  };
}

const INTERSTITIAL_STORAGE_KEY = 'knowza_last_interstitial_ms';
let lastInterstitialShownMs = 0;

function readLastInterstitialMs(): number {
  if (lastInterstitialShownMs > 0) return lastInterstitialShownMs;
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.sessionStorage.getItem(INTERSTITIAL_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    if (Number.isFinite(parsed) && parsed > 0) {
      lastInterstitialShownMs = parsed;
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

export function markInterstitialShown(): void {
  const now = Date.now();
  lastInterstitialShownMs = now;
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(INTERSTITIAL_STORAGE_KEY, String(now));
    } catch {
      // ignore storage errors
    }
  }
}

export function canShowTimedInterstitial(cooldownMs = 120_000): boolean {
  const last = readLastInterstitialMs();
  if (last <= 0) return true;
  return Date.now() - last >= cooldownMs;
}

export function isNativeUnityAdsAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.KnowzaNativeAds?.isAvailable?.());
}

export function showUnityInterstitial(): Promise<boolean> {
  if (!isNativeUnityAdsAvailable()) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const id = 'int_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const timeout = window.setTimeout(() => {
      pendingCallbacks.delete(id);
      resolve(false);
    }, 60000);

    pendingCallbacks.set(id, (shown) => {
      window.clearTimeout(timeout);
      resolve(shown);
    });

    try {
      window.KnowzaNativeAds?.showInterstitial(id);
    } catch {
      window.clearTimeout(timeout);
      pendingCallbacks.delete(id);
      resolve(false);
    }
  });
}

export function showUnityRewarded(): Promise<boolean> {
  if (!isNativeUnityAdsAvailable()) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const id = 'rew_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const timeout = window.setTimeout(() => {
      pendingCallbacks.delete(id);
      resolve(false);
    }, 90000);

    pendingCallbacks.set(id, (shown, rewarded) => {
      window.clearTimeout(timeout);
      resolve(shown && rewarded);
    });

    try {
      window.KnowzaNativeAds?.showRewarded(id);
    } catch {
      window.clearTimeout(timeout);
      pendingCallbacks.delete(id);
      resolve(false);
    }
  });
}
