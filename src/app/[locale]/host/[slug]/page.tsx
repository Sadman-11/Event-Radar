import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { setCancelled } from '@/app/event-actions';
import { addHostMember, removeHostMember, saveHost } from '@/app/host-actions';
import { ActionForm } from '@/components/account/action-form';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ButtonLink } from '@/components/ds/button';
import { EventRow } from '@/components/ds/event-card';
import { Field, Select, TextArea } from '@/components/ds/field';
import { Notice } from '@/components/ds/notice';
import { LogoField } from '@/components/host/logo-field';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { createText } from '@/i18n/create';
import { hostText } from '@/i18n/host';
import type { EventView } from '@/lib/events/types';
import { formatNumber } from '@/lib/format';
import { hostEvents, myHosts } from '@/lib/hosts-data';
import { sessionClient } from '@/lib/supabase/server';
import { getMyTeams, getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: hostText[(await params).locale].title, robots: { index: false } };
}

export default async function HostPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!(await getViewer())) redirect(href(locale, `/sign-in?next=${encodeURIComponent(href(locale, `/host/${slug}`))}`));
  const host = (await myHosts()).find((h) => h.slug === slug);
  if (!host) notFound();
  const m = getMessages(locale);
  const t = hostText[locale];
  const own = createText[locale].own;
  const heading = <h1 className="mb-3 px-1.5 text-[clamp(40px,6vw,72px)] [overflow-wrap:anywhere]">{host.name}</h1>;

  if (host.suspended)
    return (
      <Shell locale={locale} path={`/host/${slug}`}>
        <div className="mx-auto max-w-[900px] px-3.5 pt-6 md:pt-10">
          {heading}
          <Notice kind="info" title={t.suspendedTitle}>{t.suspendedBody}</Notice>
        </div>
      </Shell>
    );

  const db = await sessionClient();
  const [events, people, teams] = await Promise.all([hostEvents(slug), db!.rpc('host_people', { host: host.id }), getMyTeams()]);
  if (people.error) throw new Error(people.error.message);
  const members = (people.data ?? []) as { id: string; name: string | null; role: 'member' | 'owner'; me: boolean }[];
  const owner = host.role === 'owner';
  const teammates = [...new Map(teams.flatMap((team) => team.members).filter((p) => !p.me && !members.some((x) => x.id === p.id)).map((p) => [p.id, p])).values()];

  const now = new Date();
  const isOver = (e: EventView) => new Date(e.endsAt) < now;
  const isWaiting = (e: EventView) => !isOver(e) && (e.unlisted === 'pending' || e.unlisted === 'draft');
  const groups = [
    { id: 'upcoming', title: t.upcoming, events: events.filter((e) => !isOver(e) && !e.unlisted) },
    { id: 'waiting', title: t.waiting, events: events.filter(isWaiting) },
    { id: 'past', title: t.past, events: events.filter((e) => isOver(e) || e.unlisted === 'rejected').reverse() },
  ].filter((g) => g.events.length > 0);
  const state = (e: EventView) =>
    e.unlisted === 'rejected' ? t.rejected : e.cancelled ? t.cancelled : isOver(e) ? t.over : e.unlisted === 'pending' ? t.pending : e.unlisted === 'draft' ? t.draft : t.live;
  const back = encodeURIComponent(href(locale, `/host/${slug}`));
  const panel = 'mt-3.5 rounded-panel bg-paper p-5 md:p-9';

  return (
    <Shell locale={locale} path={`/host/${slug}`}>
      <div className="mx-auto max-w-[900px] px-3.5 pt-6 md:pt-10">
        {heading}
        <p className="px-1.5 font-semibold">
          {host.verified ? m.event.verified : t.waitingCheck}
          <span className="block font-normal">{Number(host.followers) === 1 ? t.followersOne : fill(t.followers, { count: formatNumber(Number(host.followers), locale) })}</span>
        </p>
        {!host.verified && <p className="mt-2 max-w-[36em] px-1.5">{t.reviewed}</p>}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <ButtonLink variant="brand" href={href(locale, `/create?host=${slug}`)}>{t.add}</ButtonLink>
          <ButtonLink variant="line" href={href(locale, `/h/${slug}`)}>{t.publicPage}</ButtonLink>
        </div>

        <section aria-labelledby="events-title" className="mt-8">
          <h2 id="events-title" className="mb-4 px-1.5 text-[32px]">{t.events}</h2>
          {groups.length === 0 && <p className="rounded-card bg-paper p-5">{t.noEvents}</p>}
          {groups.map((g) => (
            <div key={g.id} className="mb-6">
              <h3 className="mb-3 px-1.5 text-[22px]">{g.title}</h3>
              <ul className="grid gap-3">
                {g.events.map((e) => (
                  <li key={e.id} data-event={e.slug} className="rounded-card bg-paper">
                    <EventRow event={e} locale={locale} />
                    <div className="grid gap-3 px-3.5 pb-3.5">
                      <p className="text-[14px] font-semibold">
                        {state(e)}
                        {e.going > 0 && <span className="block font-normal">{fill(t.going, { count: formatNumber(e.going, locale) })}</span>}
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {!e.cancelled && e.unlisted !== 'rejected' && <ButtonLink size="sm" href={href(locale, `/e/${e.slug}/edit?back=${back}`)} aria-label={fill(t.editOf, { title: e.title })}>{t.edit}</ButtonLink>}
                        <ButtonLink size="sm" variant="line" href={href(locale, `/create?host=${slug}&from=${e.slug}`)} aria-label={fill(t.copyOf, { title: e.title })}>{t.copy}</ButtonLink>
                        {e.unlisted !== 'rejected' && <ButtonLink size="sm" variant="line" href={href(locale, `/host/${slug}/guests/${e.slug}`)} aria-label={fill(t.guestsOf, { title: e.title })}>{t.guests}</ButtonLink>}
                        {!e.cancelled && !e.unlisted && !isOver(e) && (
                          <ConfirmAction action={setCancelled} label={own.cancel} fullLabel={fill(t.cancelOf, { title: e.title })} title={own.cancelTitle} body={own.cancelBody} confirm={own.cancelConfirm} closeLabel={m.filters.close} messages={m.answers} hidden={{ id: e.id, slug: e.slug, locale, back: href(locale, `/host/${slug}`) }} />
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="people-title" className={panel}>
          <h2 id="people-title" className="text-[32px]">{t.people}</h2>
          <ul className="mt-4 grid gap-3">
            {members.map((p) => {
              const name = p.name || t.unnamed;
              const hidden = { id: host.id, person: p.id, slug, locale };
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 [overflow-wrap:anywhere]">
                    <span className="font-bold">{p.me ? t.you : name}</span>
                    <span className="block text-[14px]">{p.role === 'owner' ? t.owner : t.member}</span>
                  </p>
                  {p.me ? (
                    <ConfirmAction action={removeHostMember} label={t.leave} title={t.leaveTitle} body={t.leaveBody} confirm={t.leave} closeLabel={m.filters.close} messages={t.answers} hidden={{ ...hidden, leave: '1' }} />
                  ) : (
                    owner && <ConfirmAction action={removeHostMember} label={t.remove} fullLabel={fill(t.removeOf, { name })} title={fill(t.removeTitle, { name })} body={t.removeBody} confirm={t.remove} closeLabel={m.filters.close} messages={t.answers} hidden={hidden} />
                  )}
                </li>
              );
            })}
          </ul>
          {owner && (
            <div className="mt-6">
              <h3 className="text-[22px]">{t.addMember}</h3>
              {teammates.length === 0 ? (
                <p className="mt-2">{t.noTeammates}</p>
              ) : (
                <ActionForm action={addHostMember} submit={t.addButton} messages={t.answers} hidden={{ id: host.id }} className="mt-3 grid gap-4">
                  <Field id="person" label={t.choose} hint={t.addHint}>
                    <Select id="person" name="person" aria-describedby="person-hint">
                      {teammates.map((p) => <option key={p.id} value={p.id}>{p.name || t.unnamed}</option>)}
                    </Select>
                  </Field>
                </ActionForm>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="details-title" className={panel}>
          <h2 id="details-title" className="mb-5 text-[32px]">{t.details}</h2>
          <ActionForm key={`${host.name}|${host.website}|${host.logo_url}`} action={saveHost} submit={t.save} messages={t.answers} hidden={{ id: host.id }} className="grid gap-6">
            <Field id="name" name="name" label={t.name} hint={host.verified ? t.newName : undefined} defaultValue={host.name} maxLength={80} required autoComplete="organization" />
            <Field id="about" label={t.about}>
              <TextArea id="about" name="about" defaultValue={host.about ?? ''} maxLength={2000} rows={5} />
            </Field>
            <Field id="website" name="website" label={t.website} defaultValue={host.website ?? ''} type="url" inputMode="url" autoComplete="off" />
            <LogoField start={host.logo_url ?? ''} t={{ logo: t.logo, logoHint: t.logoHint, addLogo: t.addLogo, changeLogo: t.changeLogo, removeLogo: t.removeLogo, logoBusy: t.logoBusy, logoFailed: t.logoFailed }} />
          </ActionForm>
        </section>
      </div>
    </Shell>
  );
}
