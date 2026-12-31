import type { Metadata } from 'next';
import { EventForm } from '@/components/create/event-form';
import { ButtonLink } from '@/components/ds/button';
import { DatePill } from '@/components/ds/date-pill';
import { NotchCard } from '@/components/ds/notch-card';
import { Shell } from '@/components/site/shell';
import { getMessages, href, type Locale } from '@/i18n';
import { createText } from '@/i18n/create';
import { cityLabels } from '@/lib/events/cities';
import { draftFromEvent, emptyDraft } from '@/lib/events/draft';
import { getEvent } from '@/lib/events/query';
import { sampleEventsEnabled } from '@/lib/events/sample';
import { eventAccess } from '@/lib/events/source';
import { myHosts } from '@/lib/hosts-data';
import { pageMeta } from '@/lib/seo';
import { getMyTeams, getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = createText[locale];
  return pageMeta({ locale, path: '/create', title: t.title, description: t.meta, card: 'team', index: !(await searchParams).from && !(await searchParams).host });
}

export default async function CreatePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { from, host } = await searchParams;
  const m = getMessages(locale);
  const t = createText[locale];
  const viewer = await getViewer();
  if (!viewer && !sampleEventsEnabled())
    return (
      <Shell locale={locale} path="/create" active="create">
        <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
          <NotchCard as="section" color="brand" corner="right" className="rounded-[30px]! md:rounded-panel!" pill={<DatePill date={new Date()} locale={locale} />}>
            <div className="grid content-end justify-items-start gap-5 px-5 pt-24 pb-7 md:px-11 md:pt-28 md:pb-11">
              <h1 className="text-[clamp(44px,6vw,84px)] leading-[0.98]! lang-bn:leading-[1.15]!">{t.outTitle}</h1>
              <p className="max-w-[32em] text-[18px]">{t.outBody}</p>
              <ButtonLink variant="paper" size="lg" href={href(locale, `/sign-in?next=${encodeURIComponent(href(locale, typeof host === 'string' ? `/create?host=${encodeURIComponent(host)}` : '/create'))}`)}>{m.nav.signIn}</ButtonLink>
            </div>
          </NotchCard>
        </div>
      </Shell>
    );

  const teams = (await getMyTeams()).map(({ id, name }) => ({ id, name }));
  const hosts = (await myHosts()).filter((h) => !h.suspended);
  // "Add one like it": everything but the date, and the picture, which belongs to the first one.
  // Only for an event that is theirs to change, or their host's.
  const found = typeof from === 'string' ? await getEvent(from, new Date()) : null;
  const theirs = found ? hosts.find((h) => h.slug === found.host?.slug) : undefined;
  const access = found && !theirs ? await eventAccess(found) : null;
  const like = found && (theirs || access?.mine || access?.edit || access?.remove) ? found : null;
  const asHost = (typeof host === 'string' ? hosts.find((h) => h.slug === host) : undefined) ?? theirs;
  const audience = asHost ? `host:${asHost.id}` : (teams[0]?.id ?? 'public');
  const start = like ? { ...draftFromEvent(like, audience), date: '', endDate: '', closeDate: '', closeTime: '', imageUrl: '' } : emptyDraft(audience);
  return (
    <Shell locale={locale} path="/create" active="create" tabBar={false}>
      <div className="mx-auto max-w-[1200px] px-3.5 pt-4 md:px-10 md:pt-8">
        <h1 className="mb-5 px-1.5 text-[clamp(40px,6vw,84px)] md:mb-8 md:px-0">{t.title}</h1>
        <EventForm locale={locale} t={t} start={start} teams={teams} hosts={hosts.map(({ id, name, verified }) => ({ id, name, verified }))} trusted={viewer !== null && viewer.role !== 'member'} categories={m.category} cities={await cityLabels(locale)} root={locale === 'bn' ? '/bn' : ''} gemini={Boolean(process.env.GEMINI_API_KEY)} />
      </div>
    </Shell>
  );
}
