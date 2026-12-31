import type { Metadata } from 'next';
import { OldData } from '@/components/admin/old-data';
import { Shell } from '@/components/site/shell';

export const metadata: Metadata = { title: 'Old data', robots: { index: false, follow: false } };

/**
 * A way out for what the first version kept in the browser. Open to anyone, because it only ever shows
 * people what their own browser holds, and that version had no accounts to sign in to.
 */
export default function OldDataPage() {
  return (
    <Shell locale="en" path="/old-data">
      <div className="mx-auto max-w-[720px] px-3.5 pt-6 md:pt-10">
        <section className="grid gap-5 rounded-panel bg-paper p-6 md:p-11">
          <h1 className="text-[clamp(36px,6vw,58px)]">Data from the first version</h1>
          <p className="max-w-[36em]">The first Event Radar kept events, submissions, sources and its history in the browser instead of a database. If this browser still has any, you can save it as one file here.</p>
          <OldData />
        </section>
      </div>
    </Shell>
  );
}
