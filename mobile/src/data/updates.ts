/** Finds a newer version of the app among the project's GitHub releases. */
export const GITHUB = 'https://github.com/Sadman-11/Event-Radar';
const RELEASES = 'https://api.github.com/repos/Sadman-11/Event-Radar/releases?per_page=20';
const DOWNLOADS = `${GITHUB}/releases/download/`;

export interface Update {
  version: string;
  url: string;
  sha256: string;
}

/** App releases are tagged app-v1.2.3, so website releases can live beside them. */
const TAG = /^app-v(\d+)\.(\d+)\.(\d+)$/;

const parts = (version: string) => version.split('.').map(Number);

/** Above zero when `a` is the newer one. 0.10.0 is newer than 0.9.0. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    const difference = (x[i] ?? 0) - (y[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Skips drafts, previews, and anything without an APK and the fingerprint GitHub gives it. */
export function newestUpdate(releases: unknown, current: string): Update | null {
  if (!Array.isArray(releases)) return null;
  let best: Update | null = null;
  for (const release of releases) {
    if (!isObject(release) || release.draft || release.prerelease) continue;
    const tag = TAG.exec(String(release.tag_name));
    if (!tag || !Array.isArray(release.assets)) continue;
    const version = tag.slice(1).join('.');
    if (compareVersions(version, best?.version ?? current) <= 0) continue;
    for (const asset of release.assets) {
      if (!isObject(asset)) continue;
      const url = String(asset.browser_download_url);
      const sha256 = /^sha256:([0-9a-f]{64})$/.exec(String(asset.digest))?.[1];
      if (sha256 && url.startsWith(DOWNLOADS) && url.endsWith('.apk')) best = { version, url, sha256 };
    }
  }
  return best;
}

/** Throws when GitHub cannot be reached. */
export async function checkForUpdate(current: string): Promise<Update | null> {
  const r = await fetch(RELEASES, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`Status ${r.status}`);
  return newestUpdate(await r.json(), current);
}
