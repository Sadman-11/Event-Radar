'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ds/button';
import { DownloadSimpleIcon } from '@/components/ds/icons';

/** The lists the first version kept in the browser, whatever version its keys were at. Not its theme setting. */
const OLD = /^eventradar_(?=(events|submissions|sources|audit|bookmarks)_v\d+$)/;

type Found = Record<string, unknown>;

function look(): Found {
  const found: Found = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !OLD.test(key)) continue;
    const text = localStorage.getItem(key) ?? '';
    try {
      found[key] = JSON.parse(text) as unknown;
    } catch {
      found[key] = text;
    }
  }
  return found;
}

const amount = (v: unknown) => (Array.isArray(v) ? v.length : v ? 1 : 0);

/** Offers what this browser still holds as one file. It reads only this browser, and sends nothing anywhere. */
export function OldData() {
  const [found, setFound] = useState<Found | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the server cannot see this browser's storage
    setFound(look());
  }, []);
  if (!found) return <div className="min-h-40" />;
  const keys = Object.keys(found);
  const full = keys.filter((k) => amount(found[k]) > 0);
  const download = () => {
    const file = new Blob([JSON.stringify({ from: 'Event Radar, first version', site: location.origin, saved_at: new Date().toISOString(), data: found }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `event-radar-old-data-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setSaved(true);
  };
  if (full.length === 0)
    return <p className="text-[18px]">This browser holds nothing from the first version{keys.length > 0 ? ', only empty lists' : ''}. Open this page in the browser, and at the address, where you used it.</p>;
  return (
    <div className="grid justify-items-start gap-5">
      <ul className="grid w-full gap-0">
        {full.map((k) => <li key={k} className="flex justify-between gap-4 border-t border-line py-3 last:border-b"><span className="[overflow-wrap:anywhere]">{k.replace(OLD, '').replace(/_v\d+$/, '').replaceAll('_', ' ')}</span><strong className="tabular-nums">{amount(found[k])}</strong></li>)}
      </ul>
      <Button size="lg" onClick={download}><DownloadSimpleIcon size={20} weight="bold" aria-hidden />Download as JSON</Button>
      <p aria-live="polite">{saved ? 'Saved to your downloads. Nothing was deleted from this browser.' : 'It stays in this browser as well.'}</p>
    </div>
  );
}
