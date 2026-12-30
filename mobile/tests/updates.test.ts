import { describe, expect, it } from 'vitest';
import { compareVersions, newestUpdate } from '../src/data/updates';

const HASH = 'a'.repeat(64);
const release = (tag: string, more: object = {}, asset: object = {}) => ({
  tag_name: tag,
  draft: false,
  prerelease: false,
  assets: [{ browser_download_url: `https://github.com/Sadman-11/Event-Radar/releases/download/${tag}/event-radar.apk`, digest: `sha256:${HASH}`, ...asset }],
  ...more,
});

describe('updates', () => {
  it('compares versions as numbers', () => {
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.2.0', '0.2.1')).toBeLessThan(0);
  });
  it('picks the highest version, whatever the order', () => {
    const list = [release('app-v0.9.0'), release('app-v0.10.0'), release('app-v0.3.0')];
    expect(newestUpdate(list, '0.2.0')).toEqual({ version: '0.10.0', sha256: HASH, url: expect.stringContaining('app-v0.10.0') });
  });
  it('offers nothing when this is the newest, or there are no releases', () => {
    expect(newestUpdate([release('app-v0.2.0'), release('app-v0.1.0')], '0.2.0')).toBeNull();
    expect(newestUpdate([], '0.2.0')).toBeNull();
    expect(newestUpdate({ message: 'Not Found' }, '0.2.0')).toBeNull();
  });
  it('ignores drafts, previews, website releases and files it cannot check', () => {
    const list = [
      release('app-v1.0.0', { draft: true }),
      release('app-v1.0.1', { prerelease: true }),
      release('v2.0.0'),
      release('app-v1.0.2', {}, { digest: null }),
      release('app-v1.0.3', {}, { browser_download_url: 'https://example.com/event-radar.apk' }),
      release('app-v1.0.4', { assets: [] }),
      null,
    ];
    expect(newestUpdate(list, '0.2.0')).toBeNull();
  });
});
