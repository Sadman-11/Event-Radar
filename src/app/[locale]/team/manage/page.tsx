import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { newInvite, removeMember, renameTeam, turnOffInvite } from '@/app/actions';
import { ActionForm } from '@/components/account/action-form';
import { ConfirmAction } from '@/components/account/confirm-action';
import { InviteLink } from '@/components/account/invite-link';
import { ButtonLink } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { Initial } from '@/components/ds/people';
import { Shell } from '@/components/site/shell';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { formatDay } from '@/lib/format';
import { siteUrl } from '@/lib/site';
import { getMyTeams, getViewer } from '@/lib/viewer';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getMessages((await params).locale).manage.title, robots: { index: false } };
}

export default async function ManageTeamPage({ params }: Props) {
  const { locale } = await params;
  if (!(await getViewer())) redirect(href(locale, `/sign-in?next=${encodeURIComponent(href(locale, '/team/manage'))}`));
  const teams = await getMyTeams();
  if (teams.length === 0) redirect(href(locale, '/team'));
  const m = getMessages(locale);
  const t = m.manage;
  const close = m.filters.close;

  return (
    <Shell locale={locale} path="/team/manage" active="team">
      <div className="mx-auto max-w-[1440px] px-3.5 pt-6 md:px-10 md:pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 px-1.5 md:px-0">
          <h1 className="text-[clamp(44px,6vw,84px)]">{t.title}</h1>
          <ButtonLink variant="line" href={href(locale, '/team')}>{t.back}</ButtonLink>
        </div>
        {teams.map((team) => {
          const hidden = { locale, id: team.id };
          return (
            <section key={team.id} aria-labelledby={`t-${team.id}`} className="mb-12">
              <h2 id={`t-${team.id}`} className="mb-4 px-1.5 text-[32px] [overflow-wrap:anywhere] md:px-0 md:text-[44px]">{team.name}</h2>
              <div className="grid items-start gap-3.5 md:gap-4.5 lg:grid-cols-[5fr_7fr]">
                <div className="grid gap-5 rounded-panel bg-paper p-5 md:p-8">
                  <h3 className="text-[22px]">{t.invite}</h3>
                  {team.invite ? (
                    <>
                      <p>{fill(t.inviteBody, { date: formatDay(new Date(team.invite.expiresAt), locale) })}</p>
                      <InviteLink url={`${siteUrl()}${href(locale, `/join/${team.invite.token}`)}`} message={fill(t.message, { team: team.name })} t={t} />
                    </>
                  ) : (
                    <p>{team.owner ? t.none : t.askOwner}</p>
                  )}
                  {team.owner && !team.invite && <ActionForm action={newInvite} variant="brand" submit={t.fresh} messages={m.answers} hidden={hidden} />}
                  {team.owner && team.invite && (
                    <div className="flex flex-wrap gap-2.5">
                      <ConfirmAction action={newInvite} label={t.fresh} title={t.fresh} body={t.freshBody} confirm={t.fresh} closeLabel={close} messages={m.answers} hidden={hidden} />
                      <ConfirmAction action={turnOffInvite} label={t.stop} title={t.stop} body={t.stopBody} confirm={t.stop} closeLabel={close} messages={m.answers} hidden={hidden} />
                    </div>
                  )}
                </div>

                <div className="rounded-panel bg-paper p-5 md:p-8">
                  <h3 className="mb-3 text-[22px]">{t.people}</h3>
                  <ul>
                    {team.members.map((p) => {
                      const name = p.name || m.team.unnamed;
                      return (
                        <li key={p.id} className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-2 py-2">
                          <Initial name={name} />
                          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                            <strong>{p.me ? `${name} (${m.team.you})` : name}</strong>
                            {p.owner && <span className="block text-[14px] text-muted">{t.owner}</span>}
                          </span>
                          {team.owner && !p.me && (
                            <ConfirmAction action={removeMember} label={t.remove} fullLabel={fill(t.removeLabel, { name })} title={fill(t.removeTitle, { name })} body={t.removeBody} confirm={t.remove} closeLabel={close} messages={m.answers} hidden={{ ...hidden, person: p.id }} />
                          )}
                          {p.me && (
                            <ConfirmAction action={removeMember} label={t.leave} title={fill(t.leaveTitle, { team: team.name })} body={t.leaveBody} confirm={t.leave} closeLabel={close} messages={m.answers} hidden={{ ...hidden, person: p.id, leave: '1' }} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {team.owner && (
                    <ActionForm action={renameTeam} variant="line" submit={t.rename} messages={m.answers} hidden={hidden} className="mt-6 grid gap-3.5 sm:grid-cols-[1fr_auto] sm:items-end">
                      <Field id={`name-${team.id}`} name="team" label={m.team.teamName} defaultValue={team.name} maxLength={60} required />
                    </ActionForm>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}
