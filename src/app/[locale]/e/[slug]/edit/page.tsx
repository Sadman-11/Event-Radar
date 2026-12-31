import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EventForm } from '@/components/create/event-form';
import { Shell } from '@/components/site/shell';
import { getMessages, type Locale } from '@/i18n';
import { createText } from '@/i18n/create';
import { cityLabels } from '@/lib/events/cities';
import { draftFromEvent } from '@/lib/events/draft';
import { getEvent } from '@/lib/events/query';
import { eventAccess } from '@/lib/events/source';
import { myHosts } from '@/lib/hosts-data';
import { getViewer, safePath } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: createText[(await params).locale].editTitle, robots: { index: false } };
}

export default async function EditPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const { back } = await searchParams;
  const event = await getEvent(slug, new Date());
  if (!event || !(await eventAccess(event)).edit) notFound();
  const m = getMessages(locale);
  const t = createText[locale];
  const viewer = await getViewer();
  const hosts = (await myHosts()).filter((h) => !h.suspended);
  const host = event.host?.slug ? hosts.find((h) => h.slug === event.host?.slug) : undefined;
  return (
    <Shell locale={locale} path={`/e/${slug}/edit`} tabBar={false}>
      <div className="mx-auto max-w-[1200px] px-3.5 pt-4 md:px-10 md:pt-8">
        <h1 className="mb-5 px-1.5 text-[clamp(40px,6vw,84px)] md:mb-8 md:px-0">{t.editTitle}</h1>
        <EventForm locale={locale} t={t} start={draftFromEvent(event, event.teamOnly ? event.id : host ? `host:${host.id}` : 'public')} eventId={event.id} teams={[]} hosts={hosts.map(({ id, name, verified }) => ({ id, name, verified }))} trusted={viewer !== null && viewer.role !== 'member'} categories={m.category} cities={await cityLabels(locale)} root={locale === 'bn' ? '/bn' : ''} {...(typeof back === 'string' ? { after: safePath(back, `/e/${slug}`) } : {})} />
      </div>
    </Shell>
  );
}
