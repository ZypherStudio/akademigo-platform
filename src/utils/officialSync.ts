import { CourseCategory, Lesson } from '../types';
import { RegionCode } from '../i18n/locale';

export interface OfficialSyncManifest {
  version: string;
  updatedAt: string;
  sources: Record<RegionCode, string>;
  updates: Partial<Record<RegionCode, Partial<Record<CourseCategory, Lesson[]>>>>;
}

const CACHE_KEY = 'knowza_official_manifest_v1';
const GITHUB_RAW_MANIFEST_URL =
  'https://raw.githubusercontent.com/ZypherStudio/akademigo-platform/main/public/official-tests/manifest.json';
const GITHUB_PAGES_MANIFEST_URL =
  'https://zypherstudio.github.io/akademigo-platform/official-tests/manifest.json';

export function loadCachedOfficialManifest(): OfficialSyncManifest | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as OfficialSyncManifest) : null;
  } catch {
    return null;
  }
}

function parseVersionTuple(v?: string): number[] {
  if (!v) return [0];
  return v
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((n) => parseInt(n, 10) || 0);
}

function isNewerOrEqualManifest(candidate: OfficialSyncManifest, baseline: OfficialSyncManifest | null): boolean {
  if (!baseline) return true;
  const a = parseVersionTuple(candidate.version);
  const b = parseVersionTuple(baseline.version);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return true;
}

export async function syncOfficialTests(): Promise<OfficialSyncManifest | null> {
  let bestManifest: OfficialSyncManifest | null = loadCachedOfficialManifest();

  // Always check bundled local manifest first so a newer APK never gets downgraded
  try {
    const localRes = await fetch('/official-tests/manifest.json', { cache: 'no-store' });
    if (localRes.ok) {
      const localData = (await localRes.json()) as OfficialSyncManifest;
      if (localData?.version && localData?.updates && isNewerOrEqualManifest(localData, bestManifest)) {
        bestManifest = localData;
      }
    }
  } catch {
    // ignore local fetch error
  }

  // Check GitHub Raw & GitHub Pages OTA endpoints for newer curriculum updates
  const remoteUrls = [GITHUB_RAW_MANIFEST_URL, GITHUB_PAGES_MANIFEST_URL];
  for (const url of remoteUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) continue;
      const data = (await res.json()) as OfficialSyncManifest;
      if (data?.version && data?.updates && isNewerOrEqualManifest(data, bestManifest)) {
        bestManifest = data;
        break;
      }
    } catch {
      // try next remote source
    }
  }

  if (bestManifest) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(bestManifest));
    } catch {
      // ignore storage quota
    }
  }
  return bestManifest;
}
