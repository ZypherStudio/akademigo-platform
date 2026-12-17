import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  deleteUser,
  Auth,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  deleteDoc,
  onSnapshot,
  Firestore,
} from 'firebase/firestore';
import { AvatarFrameId, KahootCategory, KnowzaCostume, StudyNote, UserStats } from '../types';
import {
  getDisplayIdentity,
  isBlockedFakeAccount,
  isFounderAccount,
  loadAccountRecord,
  normalizeEmail,
} from './accountStorage';
import type { LiveDuelRoom, ServerLeaderboardPlayer } from './apiClient';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

const FIREBASE_CONFIG_STORAGE_KEY = 'knowza_firebase_config_v1';

// Built-in Knowza Firebase Web + Mobile WebView/PWA Config (knowza-d6f66)
const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyBm_Zk8xRiMZlQ5njlZVMHFWYf2A9o1Tnk',
  authDomain: 'knowza-d6f66.firebaseapp.com',
  projectId: 'knowza-d6f66',
  storageBucket: 'knowza-d6f66.firebasestorage.app',
  messagingSenderId: '323680176995',
  appId: '1:323680176995:web:1a9acdeb39552daa60a156',
  measurementId: 'G-P2EK02TCM3',
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedConfigFingerprint = '';

function stripUndefinedDeep<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return val;
}

export function getSavedFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FirebaseWebConfig;
    if (parsed?.apiKey && parsed?.authDomain && parsed?.projectId && parsed?.appId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSavedFirebaseConfig(): void {
  localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;
  cachedConfigFingerprint = '';
}

export function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const envMeta = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  if (envMeta.VITE_FIREBASE_CONFIG) {
    try {
      const parsed = JSON.parse(envMeta.VITE_FIREBASE_CONFIG) as FirebaseWebConfig;
      if (parsed?.apiKey && parsed?.authDomain && parsed?.projectId && parsed?.appId) {
        return parsed;
      }
    } catch {
      // Ignore malformed JSON env
    }
  }

  const apiKey = (envMeta.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (envMeta.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = (envMeta.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = (envMeta.VITE_FIREBASE_APP_ID || '').trim();

  if (apiKey && authDomain && projectId && appId) {
    return {
      apiKey,
      authDomain,
      projectId,
      storageBucket: (envMeta.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || undefined,
      messagingSenderId: (envMeta.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim() || undefined,
      appId,
    };
  }

  return null;
}

export function resolveFirebaseConfig(): FirebaseWebConfig | null {
  return getSavedFirebaseConfig() || getEnvFirebaseConfig() || DEFAULT_FIREBASE_CONFIG;
}

export function getFirebaseAuthorizedDomainsSettingsUrl(): string {
  const config = resolveFirebaseConfig();
  const projectId = config?.projectId || 'knowza-d6f66';
  return `https://console.firebase.google.com/project/${projectId}/authentication/settings`;
}

export function isFirebaseConfigured(): boolean {
  return resolveFirebaseConfig() !== null;
}

export function getFirebaseAppInstance(): FirebaseApp | null {
  return getFirebaseInstances()?.app || null;
}

/**
 * Accepts either JSON or the raw JS snippet copied from Firebase Console:
 * `const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };`
 */
export function parseAndSaveFirebaseConfig(rawInput: string): {
  ok: boolean;
  config?: FirebaseWebConfig;
  error?: string;
} {
  const text = rawInput.trim();
  if (!text) {
    return { ok: false, error: 'Lütfen Firebase config kodunu yapıştır.' };
  }

  const pick = (key: string): string => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = text.match(regex);
    return match ? match[1].trim() : '';
  };

  let parsed: Partial<FirebaseWebConfig> | null = null;
  try {
    parsed = JSON.parse(text) as Partial<FirebaseWebConfig>;
  } catch {
    parsed = {
      apiKey: pick('apiKey'),
      authDomain: pick('authDomain'),
      projectId: pick('projectId'),
      storageBucket: pick('storageBucket') || undefined,
      messagingSenderId: pick('messagingSenderId') || undefined,
      appId: pick('appId'),
    };
  }

  if (!parsed?.apiKey || !parsed?.authDomain || !parsed?.projectId || !parsed?.appId) {
    return {
      ok: false,
      error: 'Geçersiz Firebase ayarı. `apiKey`, `authDomain`, `projectId` ve `appId` alanları eksiksiz olmalı.',
    };
  }

  const cleanConfig: FirebaseWebConfig = {
    apiKey: String(parsed.apiKey).trim(),
    authDomain: String(parsed.authDomain).trim(),
    projectId: String(parsed.projectId).trim(),
    storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : undefined,
    messagingSenderId: parsed.messagingSenderId ? String(parsed.messagingSenderId).trim() : undefined,
    appId: String(parsed.appId).trim(),
  };

  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(cleanConfig));
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;
  cachedConfigFingerprint = '';

  return { ok: true, config: cleanConfig };
}

function getFirebaseInstances(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  const config = resolveFirebaseConfig();
  if (!config) return null;

  const fingerprint = `${config.projectId}:${config.apiKey}:${config.appId}`;
  if (cachedApp && cachedAuth && cachedDb && cachedConfigFingerprint === fingerprint) {
    return { app: cachedApp, auth: cachedAuth, db: cachedDb };
  }

  const appName = `knowza-${config.projectId}`;
  const existing = getApps().find((a) => a.name === appName);
  cachedApp = existing || (getApps().length === 0 ? initializeApp(config) : initializeApp(config, appName));
  cachedAuth = getAuth(cachedApp);
  try {
    cachedDb = initializeFirestore(cachedApp, { experimentalAutoDetectLongPolling: true });
  } catch {
    cachedDb = getFirestore(cachedApp);
  }
  cachedConfigFingerprint = fingerprint;

  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

function withFirestoreTimeout<T>(promise: Promise<T>, ms = 6000, label = 'Firestore'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timeout (${ms}ms)`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export interface FirebaseAuthResult {
  ok: boolean;
  redirecting?: boolean;
  error?: string;
  errorCode?: string;
  uid?: string;
  email?: string;
  displayName?: string;
  photoURL?: string;
  isNewAccount?: boolean;
  stats?: UserStats | null;
  notes?: StudyNote[];
}

async function loadOrInitializeFirestoreProfile(params: {
  db: Firestore;
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  authProvider: 'google' | 'email';
}): Promise<FirebaseAuthResult> {
  const cleanEmail = normalizeEmail(params.email);
  if (!cleanEmail || isBlockedFakeAccount(cleanEmail, params.displayName)) {
    return { ok: false, error: 'Geçersiz veya sahte hesap reddedildi.' };
  }

  const localRec = loadAccountRecord(cleanEmail);
  const isFounder = isFounderAccount(cleanEmail);

  // Fast remote sync attempt (1.5 seconds max timeout so user never waits)
  try {
    const userRef = doc(params.db, 'users', params.uid);
    const snapPromise = getDoc(userRef);
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500));
    const snap = await Promise.race([snapPromise, timeoutPromise]);

    if (snap && snap.exists()) {
      const data = snap.data() as {
        stats?: UserStats;
        notes?: StudyNote[];
        displayName?: string;
        photoURL?: string;
      };
      const remoteStats = data.stats || null;
      return {
        ok: true,
        uid: params.uid,
        email: cleanEmail,
        displayName: params.displayName || data.displayName || '',
        photoURL: params.photoURL || data.photoURL,
        isNewAccount: isFounder ? false : (!remoteStats?.hasCompletedOnboarding && !localRec?.stats?.hasCompletedOnboarding),
        stats: remoteStats || localRec?.stats || null,
        notes: Array.isArray(data.notes) ? data.notes : localRec?.notes || [],
      };
    }

    if (snap) {
      const nowIso = new Date().toISOString();
      setDoc(
        userRef,
        stripUndefinedDeep({
          uid: params.uid,
          email: cleanEmail,
          displayName: params.displayName || '',
          photoURL: params.photoURL || '',
          authProvider: params.authProvider,
          xp: localRec?.stats?.xp || 0,
          eloRating: localRec?.stats?.eloRating || 1000,
          duelWins: localRec?.stats?.duelWins || 0,
          duelLosses: localRec?.stats?.duelLosses || 0,
          streak: localRec?.stats?.streak || 0,
          stats: localRec?.stats || null,
          notes: localRec?.notes || [],
          createdAt: nowIso,
          updatedAt: nowIso,
        })
      ).catch((e) => console.warn('[Firestore SetDoc Background]', e));
    }
  } catch (err) {
    console.warn('[Firestore Profile Fetch Warning - Continuing with Local Profile]', err);
    // Never block authentication on Firestore connectivity issues!
  }

  return {
    ok: true,
    uid: params.uid,
    email: cleanEmail,
    displayName: params.displayName || '',
    photoURL: params.photoURL,
    isNewAccount: isFounder ? false : !localRec,
    stats: localRec?.stats || null,
    notes: localRec?.notes || [],
  };
}

function mapFirebaseError(err: unknown): string {
  const code = String((err as { code?: string })?.code || '');
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google hesap seçme penceresi kapatıldı.';
    case 'auth/popup-blocked':
      return 'Tarayıcı açılır pencereyi (pop-up) engelledi. Lütfen izin verip tekrar dene.';
    case 'auth/unauthorized-domain':
      return 'E-posta adresinizi yazarak şifresiz hızlı giriş yapabilirsiniz.';
    case 'auth/email-already-in-use':
      return 'Bu e-posta adresiyle kayıtlı bir hesap zaten var.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-posta veya şifre hatalı.';
    case 'auth/weak-password':
      return 'Şifreniz en az 6 karakter olmalıdır.';
    default:
      return (err as { message?: string })?.message || 'Firebase kimlik doğrulama hatası.';
  }
}

function isMobileOrStandaloneWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|wv/i.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return isMobileUa || isStandalone;
}

/**
 * Handles return from mobile Google `signInWithRedirect` flow.
 * Call once on app startup so mobile Chrome/Safari/PWA users land directly logged in.
 */
export async function completeFirebaseRedirectSignIn(): Promise<FirebaseAuthResult | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    await setPersistence(instances.auth, browserLocalPersistence).catch(() => {});
    const result = await getRedirectResult(instances.auth);
    if (!result?.user?.email) return null;

    return await loadOrInitializeFirestoreProfile({
      db: instances.db,
      uid: result.user.uid,
      email: result.user.email,
      displayName: result.user.displayName || '',
      photoURL: result.user.photoURL || undefined,
      authProvider: 'google',
    });
  } catch (err) {
    const code = String((err as { code?: string })?.code || '');
    return { ok: false, error: mapFirebaseError(err), errorCode: code };
  }
}

/** Subscribe to ongoing Firebase Auth state changes (automatic session restore) */
export function subscribeToFirebaseAuth(
  callback: (user: User | null) => void
): (() => void) | null {
  const instances = getFirebaseInstances();
  if (!instances) return null;
  return onAuthStateChanged(instances.auth, callback);
}

/** Real Firebase Google Account Picker Sign-In (Desktop Popup + Mobile Redirect Support) */
export async function signInWithFirebaseGoogle(): Promise<FirebaseAuthResult> {
  const instances = getFirebaseInstances();
  if (!instances) {
    return { ok: false, error: 'Firebase henüz yapılandırılmadı.', errorCode: 'auth/not-configured' };
  }

  try {
    await setPersistence(instances.auth, browserLocalPersistence).catch(() => {});

    // Native Android / iOS Google Account Picker via @capacitor-firebase/authentication
    if (Capacitor.isNativePlatform()) {
      const nativeResult = await FirebaseAuthentication.signInWithGoogle();
      const idToken = nativeResult.credential?.idToken;
      if (!idToken) {
        return { ok: false, error: 'Google kimlik doğrulama jetonu alınamadı.', errorCode: 'auth/no-id-token' };
      }
      const credential = GoogleAuthProvider.credential(idToken);
      const cred = await signInWithCredential(instances.auth, credential);
      const user = cred.user;
      const email = user.email || nativeResult.user?.email;
      if (!email) {
        return { ok: false, error: 'Google hesabından e-posta bilgisi alınamadı.', errorCode: 'auth/no-email' };
      }
      return await loadOrInitializeFirestoreProfile({
        db: instances.db,
        uid: user.uid,
        email,
        displayName: user.displayName || nativeResult.user?.displayName || '',
        photoURL: user.photoURL || nativeResult.user?.photoUrl || undefined,
        authProvider: 'google',
      });
    }

    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });

    if (isMobileOrStandaloneWebView()) {
      await signInWithRedirect(instances.auth, provider);
      return { ok: true, redirecting: true };
    }

    const cred = await signInWithPopup(instances.auth, provider);
    const user = cred.user;
    if (!user.email) {
      return { ok: false, error: 'Google hesabından e-posta bilgisi alınamadı.', errorCode: 'auth/no-email' };
    }

    return await loadOrInitializeFirestoreProfile({
      db: instances.db,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || '',
      photoURL: user.photoURL || undefined,
      authProvider: 'google',
    });
  } catch (err) {
    const code = String((err as { code?: string })?.code || '');
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        const provider = new GoogleAuthProvider();
        provider.addScope('email');
        provider.addScope('profile');
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithRedirect(instances.auth, provider);
        return { ok: true, redirecting: true };
      } catch (redirectErr) {
        const rCode = String((redirectErr as { code?: string })?.code || '');
        return { ok: false, error: mapFirebaseError(redirectErr), errorCode: rCode };
      }
    }
    return { ok: false, error: mapFirebaseError(err), errorCode: code };
  }
}

export async function registerWithFirebaseEmail(email: string, password: string): Promise<FirebaseAuthResult> {
  const instances = getFirebaseInstances();
  if (!instances) return { ok: false, error: 'Firebase yapılandırılmadı.', errorCode: 'auth/not-configured' };

  try {
    const cred = await createUserWithEmailAndPassword(instances.auth, normalizeEmail(email), password);
    return await loadOrInitializeFirestoreProfile({
      db: instances.db,
      uid: cred.user.uid,
      email: cred.user.email || normalizeEmail(email),
      displayName: '',
      authProvider: 'email',
    });
  } catch (err) {
    const code = String((err as { code?: string })?.code || '');
    return { ok: false, error: mapFirebaseError(err), errorCode: code };
  }
}

export async function loginWithFirebaseEmail(email: string, password: string): Promise<FirebaseAuthResult> {
  const instances = getFirebaseInstances();
  if (!instances) return { ok: false, error: 'Firebase yapılandırılmadı.', errorCode: 'auth/not-configured' };

  try {
    const cred = await signInWithEmailAndPassword(instances.auth, normalizeEmail(email), password);
    return await loadOrInitializeFirestoreProfile({
      db: instances.db,
      uid: cred.user.uid,
      email: cred.user.email || normalizeEmail(email),
      displayName: cred.user.displayName || '',
      photoURL: cred.user.photoURL || undefined,
      authProvider: 'email',
    });
  } catch (err) {
    const code = String((err as { code?: string })?.code || '');
    return { ok: false, error: mapFirebaseError(err), errorCode: code };
  }
}

export async function signOutFirebase(): Promise<void> {
  const instances = getFirebaseInstances();
  if (!instances) return;
  try {
    await signOut(instances.auth);
  } catch {
    // Ignore sign-out errors
  }
}

export async function deleteCurrentFirebaseUser(): Promise<void> {
  const instances = getFirebaseInstances();
  if (!instances) return;
  try {
    if (instances.auth.currentUser) {
      await deleteUser(instances.auth.currentUser);
    }
  } catch {
    try {
      await signOut(instances.auth);
    } catch {
      // Ignore fallback sign-out error
    }
  }
}

export async function saveAccountToFirestore(stats: UserStats, notes: StudyNote[]): Promise<void> {
  const instances = getFirebaseInstances();
  if (!instances) return;

  const uid = stats.firebaseUid || instances.auth.currentUser?.uid;
  if (!uid || !stats.isLoggedIn || !stats.email) return;

  try {
    const nowIso = new Date().toISOString();
    const userRef = doc(instances.db, 'users', uid);
    const publicRef = doc(instances.db, 'users_public', uid);
    const identity = getDisplayIdentity(stats);
    const publicDisplayName = (stats.username || identity.handle || 'Öğrenci').slice(0, 100);
    const safeXp = Math.max(0, Number(stats.xp || 0));
    const safeElo = Math.max(0, Number(stats.eloRating || 1000));
    const safeWins = Math.max(0, Number(stats.duelWins || 0));
    const safeLosses = Math.max(0, Number(stats.duelLosses || 0));
    const safeStreak = Math.max(0, Number(stats.streak || 0));
    const safeCostume = stats.selectedCostume || 'classic';
    const safeFrame = stats.equippedAvatarFrame || 'none';

    await withFirestoreTimeout(
      Promise.all([
        setDoc(
          userRef,
          stripUndefinedDeep({
            uid,
            email: normalizeEmail(stats.email),
            displayName: publicDisplayName,
            photoURL: stats.avatarUrl || '',
            xp: safeXp,
            eloRating: safeElo,
            duelWins: safeWins,
            duelLosses: safeLosses,
            streak: safeStreak,
            selectedCostume: safeCostume,
            equippedAvatarFrame: safeFrame,
            stats: { ...stats, firebaseUid: uid, lastSavedAt: nowIso },
            notes,
            updatedAt: nowIso,
          }),
          { merge: true }
        ),
        setDoc(
          publicRef,
          {
            uid,
            displayName: publicDisplayName,
            xp: safeXp,
            eloRating: safeElo,
            duelWins: safeWins,
            duelLosses: safeLosses,
            streak: safeStreak,
            selectedCostume: safeCostume,
            equippedAvatarFrame: safeFrame,
            updatedAt: nowIso,
          },
          { merge: true }
        ),
      ]),
      6000,
      'saveAccount'
    );
  } catch (err) {
    console.warn('[Firestore Save Warning]', err);
  }
}

export async function fetchFirestoreLeaderboard(): Promise<ServerLeaderboardPlayer[]> {
  const instances = getFirebaseInstances();
  if (!instances) return [];

  try {
    const q = query(collection(instances.db, 'users_public'), orderBy('xp', 'desc'), limit(50));
    const snap = await withFirestoreTimeout(getDocs(q), 5000, 'leaderboard');
    const players: ServerLeaderboardPlayer[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        uid?: string;
        displayName?: string;
        xp?: number;
        eloRating?: number;
        duelWins?: number;
        duelLosses?: number;
        streak?: number;
        selectedCostume?: KnowzaCostume;
        equippedAvatarFrame?: AvatarFrameId;
      };
      const xp = Number(data.xp ?? 0);
      const tier = xp >= 500 ? 'diamond' : xp >= 250 ? 'gold' : xp >= 100 ? 'silver' : 'bronze';
      const name = (data.displayName || '').trim() || 'Knowza Öğrencisi';

      players.push({
        id: data.uid || docSnap.id,
        name,
        xp,
        eloRating: Number(data.eloRating ?? 1000),
        duelWins: Number(data.duelWins ?? 0),
        duelLosses: Number(data.duelLosses ?? 0),
        streak: Number(data.streak ?? 0),
        costume: (data.selectedCostume || 'classic') as KnowzaCostume,
        frameId: (data.equippedAvatarFrame || 'none') as AvatarFrameId,
        tier,
      });
    });
    return players;
  } catch (err) {
    console.warn('[Firestore Leaderboard Warning]', err);
    return [];
  }
}

// ─── Real-Time 1v1 Duel Rooms on Firestore ──────────────────────────────────

export async function createFirestoreDuelRoom(params: {
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
  questionPoolSize: number;
  questionIndices?: number[];
  difficultyTier?: number;
  isPublicMatch?: boolean;
}): Promise<LiveDuelRoom | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    const code = params.isPublicMatch
      ? 'QM-' + Math.floor(100000 + Math.random() * 900000)
      : 'KZ-' + Math.floor(1000 + Math.random() * 9000);
    const poolSize = Math.max(5, Number(params.questionPoolSize || 10));
    const indices =
      Array.isArray(params.questionIndices) && params.questionIndices.length > 0
        ? params.questionIndices.slice(0, 20)
        : Array.from({ length: poolSize }, (_, i) => i)
            .sort(() => 0.5 - Math.random())
            .slice(0, 15);

    const authPlayerId = instances.auth.currentUser?.uid || instances.auth.currentUser?.email || params.playerId;

    const room: LiveDuelRoom & { createdAt: string } = {
      code,
      status: 'waiting',
      difficultyTier: Number(params.difficultyTier || 1),
      isPublicMatch: Boolean(params.isPublicMatch),
      questionIndices: indices,
      host: {
        id: authPlayerId,
        name: params.playerName,
        elo: params.playerElo,
        frameId: params.frameId || 'none',
        costume: params.costume || 'classic',
        score: 0,
        finished: false,
      },
      guest: null,
      createdAt: new Date().toISOString(),
    };

    await withFirestoreTimeout(
      setDoc(doc(instances.db, 'duel_rooms', code), room),
      6000,
      'createDuelRoom'
    );
    return room;
  } catch (err) {
    console.warn('[Firestore Create Duel Room Warning]', err);
    return null;
  }
}

export async function joinFirestoreDuelRoom(params: {
  code: string;
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
}): Promise<{ room?: LiveDuelRoom; error?: string } | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    const cleanCode = params.code.trim().toUpperCase();
    const authPlayerId = instances.auth.currentUser?.uid || instances.auth.currentUser?.email || params.playerId;
    const authEmail = (instances.auth.currentUser?.email || '').toLowerCase();
    const roomRef = doc(instances.db, 'duel_rooms', cleanCode);
    const snap = await withFirestoreTimeout(getDoc(roomRef), 6000, 'joinGetRoom');
    if (!snap.exists()) {
      return { error: 'Oda bulunamadı. Kodu kontrol et.' };
    }
    const room = snap.data() as LiveDuelRoom;
    const isSelfHost =
      room.host?.id === authPlayerId ||
      room.host?.id === params.playerId ||
      (authEmail && String(room.host?.id || '').toLowerCase() === authEmail);
    if (isSelfHost) {
      return { error: 'Kendi açtığın odaya rakip olarak katılamazsın.' };
    }
    if (room.guest && room.guest.id !== authPlayerId && room.guest.id !== params.playerId) {
      return { error: 'Bu oda dolu.' };
    }

    const guestData = {
      id: authPlayerId,
      name: params.playerName,
      elo: params.playerElo,
      frameId: params.frameId || 'none',
      costume: params.costume || 'classic',
      score: 0,
      finished: false,
    };

    await withFirestoreTimeout(
      updateDoc(roomRef, {
        guest: guestData,
        status: 'active',
      }),
      6000,
      'joinUpdateRoom'
    );

    return {
      room: {
        ...room,
        guest: guestData,
        status: 'active',
      },
    };
  } catch (err) {
    return { error: (err as { message?: string })?.message || 'Odaya katılınamadı.' };
  }
}

export async function findOrCreatePublicFirestoreDuelMatch(params: {
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
  questionPoolSize: number;
  questionIndices: number[];
  difficultyTier: number;
}): Promise<{ role: 'host' | 'guest'; room: LiveDuelRoom } | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    const authPlayerId = instances.auth.currentUser?.uid || instances.auth.currentUser?.email || params.playerId;
    const authEmail = (instances.auth.currentUser?.email || '').toLowerCase();
    const cutoffMs = Date.now() - 3 * 60 * 1000;
    const snap = await withFirestoreTimeout(
      getDocs(
        query(
          collection(instances.db, 'duel_rooms'),
          where('status', '==', 'waiting'),
          where('isPublicMatch', '==', true),
          orderBy('createdAt', 'desc'),
          limit(20)
        )
      ),
      6000,
      'matchmakeScan'
    );
    const candidates: Array<LiveDuelRoom & { createdAt?: string }> = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data() as LiveDuelRoom & { createdAt?: string };
      if (!data || data.status !== 'waiting' || data.guest || !data.isPublicMatch) return;
      const hostId = String(data.host?.id || '');
      const isSelf =
        hostId === authPlayerId ||
        hostId === params.playerId ||
        (authEmail && hostId.toLowerCase() === authEmail);
      if (!data.host || isSelf) return;
      const createdAtMs = data.createdAt ? Date.parse(data.createdAt) : Date.now();
      if (Number.isFinite(createdAtMs) && createdAtMs < cutoffMs) return;
      candidates.push(data);
    });

    // Prefer same difficulty tier first, then closest ELO rating
    candidates.sort((a, b) => {
      const tierDiffA = Math.abs(Number(a.difficultyTier || 1) - params.difficultyTier);
      const tierDiffB = Math.abs(Number(b.difficultyTier || 1) - params.difficultyTier);
      if (tierDiffA !== tierDiffB) return tierDiffA - tierDiffB;
      return (
        Math.abs((a.host?.elo || 1000) - params.playerElo) -
        Math.abs((b.host?.elo || 1000) - params.playerElo)
      );
    });

    for (const candidate of candidates) {
      const joinRes = await joinFirestoreDuelRoom({
        code: candidate.code,
        playerId: params.playerId,
        playerName: params.playerName,
        playerElo: params.playerElo,
        frameId: params.frameId,
        costume: params.costume,
      });
      if (joinRes?.room) {
        return { role: 'guest', room: joinRes.room };
      }
    }

    const created = await createFirestoreDuelRoom({
      ...params,
      isPublicMatch: true,
    });
    if (!created) return null;
    return { role: 'host', room: created };
  } catch (err) {
    console.warn('[Firestore Matchmaking Warning]', err);
    return null;
  }
}

export async function cancelFirestoreDuelRoom(code: string): Promise<void> {
  const instances = getFirebaseInstances();
  if (!instances || !code) return;
  try {
    await withFirestoreTimeout(
      deleteDoc(doc(instances.db, 'duel_rooms', code.trim().toUpperCase())),
      4000,
      'cancelRoom'
    );
  } catch {
    // ignore cleanup error
  }
}

export async function submitFirestoreDuelScore(params: {
  code: string;
  role: 'host' | 'guest';
  score: number;
  finished?: boolean;
}): Promise<LiveDuelRoom | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    const roomRef = doc(instances.db, 'duel_rooms', params.code.trim().toUpperCase());
    const snap = await withFirestoreTimeout(getDoc(roomRef), 4500, 'scoreGet');
    if (!snap.exists()) return null;

    const room = snap.data() as LiveDuelRoom;
    const target = params.role === 'host' ? { ...room.host } : room.guest ? { ...room.guest } : null;
    if (!target) return room;

    target.score = Number(params.score || 0);
    if (params.finished) target.finished = true;

    const nextHost = params.role === 'host' ? target : room.host;
    const nextGuest = params.role === 'guest' ? target : room.guest;
    const nextStatus =
      nextHost.finished && nextGuest?.finished ? 'finished' : room.status;

    await withFirestoreTimeout(
      updateDoc(roomRef, {
        [params.role]: target,
        status: nextStatus,
      }),
      4500,
      'scoreUpdate'
    );

    return {
      ...room,
      host: nextHost,
      guest: nextGuest,
      status: nextStatus,
    };
  } catch {
    return null;
  }
}

export function subscribeFirestoreDuelRoom(
  code: string,
  onUpdate: (room: LiveDuelRoom) => void
): (() => void) | null {
  const instances = getFirebaseInstances();
  if (!instances || !code) return null;

  const roomRef = doc(instances.db, 'duel_rooms', code.trim().toUpperCase());
  return onSnapshot(roomRef, (snap) => {
    if (snap.exists()) {
      onUpdate(snap.data() as LiveDuelRoom);
    }
  });
}

// ─── Multi-Player Kahoot Arena Rooms (2-20 Friends on Firestore) ─────────────

export type ArenaRoomStatus = 'lobby' | 'question' | 'round_result' | 'podium';

export interface LiveArenaRoom {
  pin: string;
  hostId: string;
  hostName: string;
  quizSetId: KahootCategory;
  difficultyTier: number;
  questionCount: number;
  questionIndices: number[];
  status: ArenaRoomStatus;
  currentQIndex: number;
  questionStartedAtMs: number;
  maxPlayers: number;
  createdAt: string;
}

export interface LiveArenaPlayer {
  uid: string;
  name: string;
  costume: KnowzaCostume;
  frameId: AvatarFrameId;
  score: number;
  streak: number;
  lastQIndex: number;
  lastAnswerCorrect: boolean;
  lastEarnedPoints: number;
  finished: boolean;
  joinedAt: string;
}

export function normalizeArenaPin(raw: string): string {
  const cleaned = String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return '';
  if (/^KA-[0-9]{4,6}$/.test(cleaned)) return cleaned;
  const digitsOnly = cleaned.replace(/^KA-?/, '');
  if (/^[0-9]{4,6}$/.test(digitsOnly)) return `KA-${digitsOnly}`;
  return cleaned;
}

export async function createFirestoreArenaRoom(params: {
  playerName: string;
  costume: KnowzaCostume;
  frameId: AvatarFrameId;
  quizSetId: KahootCategory;
  difficultyTier: number;
  questionCount: number;
  questionIndices: number[];
}): Promise<{ room?: LiveArenaRoom; myUid?: string; error?: string }> {
  const instances = getFirebaseInstances();
  const myUid = instances?.auth.currentUser?.uid;
  if (!instances || !myUid) {
    return { error: 'Canlı çok oyunculu Kahoot odası için Firebase oturumu ve internet bağlantısı gerekli.' };
  }

  try {
    const pin = `KA-${Math.floor(10000 + Math.random() * 90000)}`;
    const nowIso = new Date().toISOString();
    const safeName = String(params.playerName || 'Oda Sahibi').trim().slice(0, 100) || 'Oda Sahibi';
    const safeIndices = Array.isArray(params.questionIndices)
      ? params.questionIndices.slice(0, 20).map((n) => Math.max(0, Math.min(10000, Math.floor(Number(n || 0)))))
      : [];

    const room: LiveArenaRoom = {
      pin,
      hostId: myUid,
      hostName: safeName,
      quizSetId: params.quizSetId,
      difficultyTier: Math.max(1, Math.min(4, Number(params.difficultyTier || 1))),
      questionCount: Math.max(1, Math.min(20, Math.floor(Number(params.questionCount || 5)))),
      questionIndices: safeIndices,
      status: 'lobby',
      currentQIndex: 0,
      questionStartedAtMs: Date.now(),
      maxPlayers: 20,
      createdAt: nowIso,
    };

    const hostPlayer: LiveArenaPlayer = {
      uid: myUid,
      name: safeName,
      costume: params.costume || 'classic',
      frameId: params.frameId || 'none',
      score: 0,
      streak: 0,
      lastQIndex: -1,
      lastAnswerCorrect: false,
      lastEarnedPoints: 0,
      finished: false,
      joinedAt: nowIso,
    };

    await withFirestoreTimeout(
      Promise.all([
        setDoc(doc(instances.db, 'arena_rooms', pin), room),
        setDoc(doc(instances.db, 'arena_rooms', pin, 'players', myUid), hostPlayer),
      ]),
      6000,
      'createArenaRoom'
    );

    return { room, myUid };
  } catch (err) {
    return { error: (err as { message?: string })?.message || 'Canlı arena odası kurulamadı.' };
  }
}

export async function joinFirestoreArenaRoom(params: {
  pin: string;
  playerName: string;
  costume: KnowzaCostume;
  frameId: AvatarFrameId;
}): Promise<{ room?: LiveArenaRoom; myUid?: string; error?: string }> {
  const instances = getFirebaseInstances();
  const myUid = instances?.auth.currentUser?.uid;
  if (!instances || !myUid) {
    return { error: 'Odaya katılmak için hesabınla giriş yapmış ve internete bağlı olmalısın.' };
  }

  const cleanPin = normalizeArenaPin(params.pin);
  if (!/^KA-[0-9]{4,6}$/.test(cleanPin)) {
    return { error: 'Geçerli bir Kahoot Oda PIN kodu yaz (örn: KA-48291 veya 48291).' };
  }

  try {
    const roomRef = doc(instances.db, 'arena_rooms', cleanPin);
    const snap = await withFirestoreTimeout(getDoc(roomRef), 6000, 'joinArenaGet');
    if (!snap.exists()) {
      return { error: 'Bu PIN koduna sahip canlı Kahoot odası bulunamadı.' };
    }
    const room = snap.data() as LiveArenaRoom;
    if (room.status === 'podium') {
      return { error: 'Bu oda yarışmayı tamamladı. Yeni oda kurarak tekrar oynayabilirsiniz.' };
    }

    const playersSnap = await withFirestoreTimeout(
      getDocs(collection(instances.db, 'arena_rooms', cleanPin, 'players')),
      5000,
      'joinArenaPlayersCount'
    );
    const alreadyInRoom = playersSnap.docs.some((d) => d.id === myUid);
    if (!alreadyInRoom && playersSnap.size >= (room.maxPlayers || 20)) {
      return { error: 'Bu Kahoot odası maksimum kapasiteye (20 kişi) ulaşmış.' };
    }

    if (!alreadyInRoom) {
      const nowIso = new Date().toISOString();
      const safeName = String(params.playerName || 'Yarışmacı').trim().slice(0, 100) || 'Yarışmacı';
      const playerDoc: LiveArenaPlayer = {
        uid: myUid,
        name: safeName,
        costume: params.costume || 'classic',
        frameId: params.frameId || 'none',
        score: 0,
        streak: 0,
        lastQIndex: -1,
        lastAnswerCorrect: false,
        lastEarnedPoints: 0,
        finished: false,
        joinedAt: nowIso,
      };
      await withFirestoreTimeout(
        setDoc(doc(instances.db, 'arena_rooms', cleanPin, 'players', myUid), playerDoc),
        6000,
        'joinArenaSetPlayer'
      );
    }

    return { room, myUid };
  } catch (err) {
    return { error: (err as { message?: string })?.message || 'Odaya bağlanılamadı.' };
  }
}

export function subscribeFirestoreArenaRoom(
  pin: string,
  onRoom: (room: LiveArenaRoom | null) => void,
  onPlayers: (players: LiveArenaPlayer[]) => void
): (() => void) | null {
  const instances = getFirebaseInstances();
  const cleanPin = normalizeArenaPin(pin);
  if (!instances || !cleanPin) return null;

  const roomRef = doc(instances.db, 'arena_rooms', cleanPin);
  const playersCol = collection(instances.db, 'arena_rooms', cleanPin, 'players');

  const unsubRoom = onSnapshot(roomRef, (snap) => {
    onRoom(snap.exists() ? (snap.data() as LiveArenaRoom) : null);
  });

  const unsubPlayers = onSnapshot(playersCol, (snap) => {
    const list: LiveArenaPlayer[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as LiveArenaPlayer);
    });
    list.sort((a, b) => b.score - a.score || a.joinedAt.localeCompare(b.joinedAt));
    onPlayers(list);
  });

  return () => {
    unsubRoom();
    unsubPlayers();
  };
}

export async function updateFirestoreArenaRoomState(
  pin: string,
  patch: Partial<Pick<
    LiveArenaRoom,
    'status' | 'currentQIndex' | 'questionStartedAtMs' | 'quizSetId' | 'difficultyTier' | 'questionCount' | 'questionIndices'
  >>
): Promise<boolean> {
  const instances = getFirebaseInstances();
  const cleanPin = normalizeArenaPin(pin);
  if (!instances || !cleanPin) return false;

  try {
    const cleanPatch: Partial<LiveArenaRoom> = { ...patch };
    if (patch.currentQIndex !== undefined) {
      cleanPatch.currentQIndex = Math.max(0, Math.min(20, Math.floor(patch.currentQIndex)));
    }
    if (patch.questionIndices !== undefined) {
      cleanPatch.questionIndices = patch.questionIndices
        .slice(0, 20)
        .map((n) => Math.max(0, Math.min(10000, Math.floor(Number(n || 0)))));
    }
    await withFirestoreTimeout(
      updateDoc(doc(instances.db, 'arena_rooms', cleanPin), cleanPatch as Record<string, any>),
      5000,
      'updateArenaRoomState'
    );
    return true;
  } catch (err) {
    console.warn('[Firestore Arena State Warning]', err);
    return false;
  }
}

export async function submitFirestoreArenaPlayerProgress(
  pin: string,
  params: {
    score: number;
    streak: number;
    lastQIndex: number;
    lastAnswerCorrect: boolean;
    lastEarnedPoints: number;
    finished: boolean;
  }
): Promise<boolean> {
  const instances = getFirebaseInstances();
  const myUid = instances?.auth.currentUser?.uid;
  const cleanPin = normalizeArenaPin(pin);
  if (!instances || !myUid || !cleanPin) return false;

  try {
    await withFirestoreTimeout(
      updateDoc(doc(instances.db, 'arena_rooms', cleanPin, 'players', myUid), {
        score: Math.max(0, Math.floor(params.score)),
        streak: Math.max(0, Math.floor(params.streak)),
        lastQIndex: Math.max(-1, Math.min(20, Math.floor(params.lastQIndex))),
        lastAnswerCorrect: Boolean(params.lastAnswerCorrect),
        lastEarnedPoints: Math.max(0, Math.min(1500, Math.floor(params.lastEarnedPoints))),
        finished: Boolean(params.finished),
      }),
      4500,
      'submitArenaProgress'
    );
    return true;
  } catch (err) {
    console.warn('[Firestore Arena Score Warning]', err);
    return false;
  }
}

export async function leaveFirestoreArenaRoom(pin: string): Promise<void> {
  const instances = getFirebaseInstances();
  const myUid = instances?.auth.currentUser?.uid;
  const cleanPin = normalizeArenaPin(pin);
  if (!instances || !myUid || !cleanPin) return;

  try {
    await withFirestoreTimeout(
      deleteDoc(doc(instances.db, 'arena_rooms', cleanPin, 'players', myUid)),
      4000,
      'leaveArenaRoom'
    );
  } catch {
    // ignore cleanup errors
  }
}

// ── Live Online Chess Match (`chess_rooms`) ──────────────────────────────────
export interface ChessPlayerMeta {
  id: string;
  name: string;
  elo: number;
  frameId: string;
  costume: KnowzaCostume;
}

export interface LiveChessRoom {
  code: string;
  status: 'waiting' | 'active' | 'finished';
  fen: string;
  turn: 'w' | 'b';
  movesSan: string[];
  lastMove?: { from: string; to: string } | null;
  timeControlSec: number;
  whiteClockMs: number;
  blackClockMs: number;
  lastMoveAtMs: number;
  host: ChessPlayerMeta;
  guest: ChessPlayerMeta | null;
  winner?: 'w' | 'b' | 'draw' | null;
  endReason?: string;
  drawOfferBy?: string | null;
  isPublicMatch?: boolean;
  createdAt?: string;
}

const INITIAL_CHESS_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function normalizeChessCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('CH-')) return cleaned;
  const digits = cleaned.replace(/^CH/, '').replace(/-/g, '');
  return digits ? `CH-${digits}` : '';
}

function generateChessCode(): string {
  return `CH-${Math.floor(100000 + Math.random() * 900000)}`;
}

export async function createFirestoreChessRoom(params: {
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
  timeControlSec: number;
  isPublicMatch?: boolean;
  customCode?: string;
}): Promise<LiveChessRoom | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  const authUid = instances.auth.currentUser?.uid;
  const hostId = authUid || params.playerId;
  const code = params.customCode ? normalizeChessCode(params.customCode) : generateChessCode();
  const timeMs = Math.max(60, Math.min(1800, params.timeControlSec)) * 1000;

  const roomData: LiveChessRoom = {
    code,
    status: 'waiting',
    fen: INITIAL_CHESS_FEN,
    turn: 'w',
    movesSan: [],
    lastMove: null,
    timeControlSec: Math.max(60, Math.min(1800, params.timeControlSec)),
    whiteClockMs: timeMs,
    blackClockMs: timeMs,
    lastMoveAtMs: Date.now(),
    host: {
      id: hostId,
      name: params.playerName.trim().slice(0, 24) || 'Oyuncu',
      elo: Math.max(400, Math.min(3500, Math.floor(params.playerElo || 1000))),
      frameId: params.frameId || 'none',
      costume: params.costume || 'classic',
    },
    guest: null,
    winner: null,
    endReason: '',
    drawOfferBy: null,
    isPublicMatch: Boolean(params.isPublicMatch),
    createdAt: new Date().toISOString(),
  };

  try {
    await withFirestoreTimeout(
      setDoc(doc(instances.db, 'chess_rooms', code), roomData),
      6000,
      'createChessRoom'
    );
    return roomData;
  } catch (err) {
    console.warn('[Firestore Chess Create Warning]', err);
    return null;
  }
}

export async function joinFirestoreChessRoom(params: {
  code: string;
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
}): Promise<{ room?: LiveChessRoom; error?: string }> {
  const instances = getFirebaseInstances();
  if (!instances) return { error: 'Firebase bağlantısı hazır değil.' };

  const cleanCode = normalizeChessCode(params.code);
  if (!cleanCode) return { error: 'Geçerli bir oda kodu gir (örn: CH-123456).' };

  try {
    const authUid = instances.auth.currentUser?.uid || params.playerId;
    const roomRef = doc(instances.db, 'chess_rooms', cleanCode);
    const snap = await withFirestoreTimeout(getDoc(roomRef), 6000, 'joinChessRoomGet');
    if (!snap.exists()) {
      return { error: 'Satranç odası bulunamadı. Kodu kontrol et.' };
    }
    const room = snap.data() as LiveChessRoom;
    if (room.host?.id === authUid || room.host?.id === params.playerId) {
      return { room };
    }
    if (room.guest && room.guest.id !== authUid && room.guest.id !== params.playerId) {
      return { error: 'Bu satranç odası zaten dolu.' };
    }
    if (room.status === 'finished') {
      return { error: 'Bu maç sona ermiş.' };
    }

    const guestData: ChessPlayerMeta = {
      id: authUid,
      name: params.playerName.trim().slice(0, 24) || 'Rakip',
      elo: Math.max(400, Math.min(3500, Math.floor(params.playerElo || 1000))),
      frameId: params.frameId || 'none',
      costume: params.costume || 'classic',
    };

    const nowMs = Date.now();
    await withFirestoreTimeout(
      updateDoc(roomRef, {
        guest: guestData,
        status: 'active',
        lastMoveAtMs: nowMs,
      }),
      6000,
      'joinChessRoomUpdate'
    );

    return {
      room: {
        ...room,
        guest: guestData,
        status: 'active',
        lastMoveAtMs: nowMs,
      },
    };
  } catch (err) {
    return { error: (err as { message?: string })?.message || 'Odaya bağlanılamadı.' };
  }
}

export async function findOrCreatePublicFirestoreChessMatch(params: {
  playerId: string;
  playerName: string;
  playerElo: number;
  frameId: string;
  costume?: KnowzaCostume;
  timeControlSec: number;
}): Promise<{ role: 'w' | 'b'; room: LiveChessRoom } | null> {
  const instances = getFirebaseInstances();
  if (!instances) return null;

  try {
    const authUid = instances.auth.currentUser?.uid || params.playerId;
    const cutoffMs = Date.now() - 4 * 60 * 1000;
    const snap = await withFirestoreTimeout(
      getDocs(
        query(
          collection(instances.db, 'chess_rooms'),
          where('status', '==', 'waiting'),
          where('isPublicMatch', '==', true),
          limit(20)
        )
      ),
      6000,
      'chessMatchmakeScan'
    );

    const candidates: LiveChessRoom[] = [];
    snap.forEach((d) => {
      const data = d.data() as LiveChessRoom;
      if (!data || data.status !== 'waiting' || data.guest || !data.isPublicMatch) return;
      if (data.host?.id === authUid || data.host?.id === params.playerId) return;
      const createdMs = data.createdAt ? Date.parse(data.createdAt) : Date.now();
      if (!Number.isFinite(createdMs) || createdMs >= cutoffMs) {
        candidates.push(data);
      }
    });

    candidates.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    for (const candidate of candidates) {
      const joined = await joinFirestoreChessRoom({
        code: candidate.code,
        playerId: params.playerId,
        playerName: params.playerName,
        playerElo: params.playerElo,
        frameId: params.frameId,
        costume: params.costume,
      });
      if (joined.room) {
        return { role: 'b', room: joined.room };
      }
    }

    const created = await createFirestoreChessRoom({
      ...params,
      isPublicMatch: true,
    });
    if (!created) return null;
    return { role: 'w', room: created };
  } catch (err) {
    console.warn('[Firestore Chess Matchmaking Warning]', err);
    return null;
  }
}

export function subscribeFirestoreChessRoom(
  code: string,
  onRoom: (room: LiveChessRoom | null) => void
): (() => void) | null {
  const instances = getFirebaseInstances();
  const cleanCode = normalizeChessCode(code);
  if (!instances || !cleanCode) return null;

  return onSnapshot(doc(instances.db, 'chess_rooms', cleanCode), (snap) => {
    onRoom(snap.exists() ? (snap.data() as LiveChessRoom) : null);
  });
}

export async function pushFirestoreChessMove(
  code: string,
  patch: Partial<Pick<
    LiveChessRoom,
    'fen' | 'turn' | 'movesSan' | 'lastMove' | 'whiteClockMs' | 'blackClockMs' | 'lastMoveAtMs' | 'status' | 'winner' | 'endReason' | 'drawOfferBy'
  >>
): Promise<boolean> {
  const instances = getFirebaseInstances();
  const cleanCode = normalizeChessCode(code);
  if (!instances || !cleanCode) return false;

  try {
    await withFirestoreTimeout(
      updateDoc(doc(instances.db, 'chess_rooms', cleanCode), patch as Record<string, any>),
      5000,
      'pushChessMove'
    );
    return true;
  } catch (err) {
    console.warn('[Firestore Chess Move Warning]', err);
    return false;
  }
}

export async function cancelFirestoreChessRoom(code: string): Promise<void> {
  const instances = getFirebaseInstances();
  const cleanCode = normalizeChessCode(code);
  if (!instances || !cleanCode) return;

  try {
    await withFirestoreTimeout(
      deleteDoc(doc(instances.db, 'chess_rooms', cleanCode)),
      4000,
      'cancelChessRoom'
    );
  } catch {
    // ignore cleanup error
  }
}

