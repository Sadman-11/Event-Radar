import type { Metadata } from 'next';
import Link from 'next/link';
import { removeCity } from '@/app/admin-city-actions';
import { ConfirmAction } from '@/components/account/confirm-action';
import { AddCity, RenameCity } from '@/components/admin/city-forms';
import { AdminShell, Badge } from '@/components/admin/shell';
import { requireStaff } from '@/lib/admin';
import { cityList } from '@/lib/events/cities';
import { CITIES } from '@/lib/events/types';

export const metadata: Metadata = { title: 'Cities', robots: { index: false } };

const messages = { used: 'An event is in this city, so it stays. Move those events first.', missing: 'That city is not there any more.', failed: 'That did not work. Please try again.' };

export default async function CitiesPage() {
  await requireStaff();
  const cities = await cityList();
  const builtIn: readonly string[] = CITIES;
  return (
    <AdminShell active="cities" title="Cities">
      <ul className="mb-9">
        {cities.map((c) => (
          <li key={c.slug} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-line py-4 last:border-b">
            <div className="min-w-0 flex-1 basis-64 [overflow-wrap:anywhere]">
              <p className="flex flex-wrap items-center gap-x-3 font-bold">{c.en} <span lang="bn">{c.bn}</span></p>
              <Link href={`/${c.slug}`} className="inline-flex min-h-11 items-center text-[14px] underline">/{c.slug}</Link>
            </div>
            {builtIn.includes(c.slug) ? (
              <Badge>Built in</Badge>
            ) : (
              <div className="flex flex-wrap gap-2">
                <RenameCity slug={c.slug} english={c.en} bangla={c.bn} />
                <ConfirmAction action={removeCity} hidden={{ city: c.slug }} messages={messages} label="Remove" fullLabel={`Remove ${c.en}`} title="Remove this city?" body={`“${c.en}” leaves the filters and the forms, and its page is gone. A city with events in it cannot be removed.`} confirm="Remove city" closeLabel="Close" />
              </div>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mb-4 text-[24px]">Add a city</h2>
      <AddCity />
    </AdminShell>
  );
}
