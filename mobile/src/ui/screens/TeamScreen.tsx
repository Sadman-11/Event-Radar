import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { SITE } from '../../data/backend';
import { inviteIn, inviteLink, type Problem, type Team } from '../../data/team';
import { shareText } from '../../native/event-import';
import { loadTeam, problemOf, renewInvite, startTeam, useAccount } from '../account';
import { Button, DatePill, LinkButton, NotchCard, Notice, UserText } from '../components/basics';
import { EventGroup, type EventActions } from '../components/EventCard';
import { Ghosts, Mistake, OldList, PageTitle, State, TextField } from '../components/PageParts';
import { SignInForm } from '../components/SignIn';
import { personName, splitWeek, teamPlans } from '../events';
import { useLanguage } from '../i18n';
import { ArrowSquareOutIcon, CalendarBlankIcon, PlugsIcon, ShareNetworkIcon, WifiSlashIcon } from '../icons';
import { useStore } from '../store';
import { useEvents } from '../use-events';

interface Props extends EventActions {
  shown: boolean;
  onSettings: () => void;
  onDiscover: () => void;
  onMine: () => void;
  /** With the key from an invite link, or without one to choose between joining and starting. */
  onJoin: (token?: string) => void;
}

/** The violet card that opens the page. */
function Hero({ title, text, children }: { title: string; text?: string | undefined; children?: ReactNode }) {
  const { f } = useLanguage();
  const { now } = useStore();
  return (
    <NotchCard as="section" className="hero intro" corner="right" pill={<DatePill {...f.pill(now)} size="sm" />}>
      <div>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
        {children}
      </div>
    </NotchCard>
  );
}

export function TeamScreen({ shown, onSettings, onDiscover, onMine, onJoin, ...actions }: Props) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, loadEvents } = useStore();
  const { phase, team, teamPhase } = useAccount();
  const { all } = useEvents();
  const [who, setWho] = useState<string | null>(null);

  useEffect(() => {
    if (!shown || phase !== 'in') return;
    void loadTeam();
    // Teammates mostly go to public events, and those come with the other list.
    void loadEvents();
  }, [shown, phase, loadEvents]);

  let body: ReactNode;
  if (phase === 'off') {
    body = <State icon={<PlugsIcon size={28} aria-hidden />} title={t.discover.offTitle} text={t.discover.offBody} action={<Button onClick={onMine} wide>{t.discover.offButton}</Button>} />;
  } else if (phase === 'out') {
    body = (
      <>
        <Hero title={t.team.outTitle} text={t.team.outBody} />
        <section className="panel">
          <h2>{t.signIn.title}</h2>
          <SignInForm />
        </section>
      </>
    );
  } else if (!team) {
    body = teamPhase === 'failed'
      ? <State icon={<WifiSlashIcon size={28} aria-hidden />} title={t.team.failTitle} text={t.team.failBody} action={<Button onClick={() => void loadTeam(0)} wide>{t.common.retry}</Button>} />
      : <Ghosts label={t.team.loading} />;
  } else if (team.teams.length === 0) {
    body = (
      <>
        <Hero title={t.team.startTitle} text={t.team.startBody} />
        <TeamForms onJoin={onJoin} />
      </>
    );
  } else {
    const person = team.people.find((p) => p.id === who);
    const plans = teamPlans(all, team, now, person?.id);
    const { soon, later } = splitWeek(plans, now);
    const live = plans.filter((e) => !e.cancelled).length;
    body = (
      <>
        <Hero title={t.team.title} text={live > 0 ? t.team.count(f.number(live), live) : undefined}>
          <LinkButton href={`${SITE}/create`} look="plain" icon={ArrowSquareOutIcon} wide>
            {t.team.add}
          </LinkButton>
        </Hero>
        {teamPhase === 'failed' && (
          <Notice icon={WifiSlashIcon} title={t.discover.old(f.dayTime(team.at, now))} action={<Button look="line" onClick={() => void loadTeam(0)} wide>{t.common.retry}</Button>}>
            {t.discover.oldBody}
          </Notice>
        )}
        {teamPhase !== 'failed' && <OldList />}
        {team.people.length > 1 && (
          <div className="chips" role="group" aria-label={t.team.filter}>
            <button type="button" className="chip" aria-pressed={!person} onClick={() => setWho(null)}>
              {t.team.everyone}
            </button>
            {team.people.map((p) => (
              <button type="button" className="chip" key={p.id} aria-pressed={p === person} onClick={() => setWho(p.id)}>
                <UserText>{personName(p, language)}</UserText>
              </button>
            ))}
          </div>
        )}
        {plans.length === 0 ? (
          <State
            icon={<CalendarBlankIcon size={28} aria-hidden />} title={t.team.emptyTitle}
            text={!person ? t.team.emptyBody : person.me ? t.team.emptyYou : t.team.emptyWho(personName(person, language))}
            action={<Button look="main" onClick={onDiscover} wide>{t.team.find}</Button>}
          />
        ) : (
          <>
            <EventGroup title={t.discover.soon} events={soon} {...actions} />
            <EventGroup title={t.discover.later} events={later} {...actions} />
          </>
        )}
        {team.teams.map((one) => <TeamPanel key={one.id} team={one} />)}
        <div className="more">
          <Button look="line" onClick={() => onJoin()} wide>
            {t.team.another}
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className="scroll">
      <PageTitle title={t.nav.team} onSettings={onSettings} />
      {body}
    </div>
  );
}

/** One team: its people, and the link that lets others in. Renaming and removing people is done on the website. */
function TeamPanel({ team }: { team: Team }) {
  const language = useLanguage();
  const { t, f } = language;
  const { now, say } = useStore();
  const [busy, setBusy] = useState(false);
  const share = async (token: string) => {
    try {
      if ((await shareText(`${t.team.message(team.name)}\n${inviteLink(token)}`)) === 'copied') say(t.team.copied);
    } catch {
      say(t.answers.failed);
    }
  };
  const renew = async () => {
    setBusy(true);
    await renewInvite(team.id).catch((error: unknown) => say(t.answers[problemOf(error)]));
    setBusy(false);
  };
  return (
    <section className="panel team">
      <h2>
        <UserText>{team.name}</UserText>
      </h2>
      <ul className="people" aria-label={t.team.people}>
        {team.members.map((m) => (
          <li key={m.id}>
            <strong>
              <UserText>{m.name || t.team.unnamed}</UserText>
              {m.me && ` (${t.team.you})`}
            </strong>
            {m.owner && <span>{t.team.owner}</span>}
          </li>
        ))}
      </ul>
      <p>{team.invite ? t.team.inviteBody(f.fullDate(team.invite.expiresAt, now)) : team.owner ? t.team.none : t.team.askOwner}</p>
      {team.invite ? (
        <Button icon={ShareNetworkIcon} onClick={() => void share(team.invite!.token)} wide>
          {t.team.share}
        </Button>
      ) : (
        team.owner && (
          <Button onClick={() => void renew()} disabled={busy} wide>
            {t.team.fresh}
          </Button>
        )
      )}
      <a className="textlink" href={`${SITE}/team/manage`} target="_blank" rel="noopener noreferrer">
        {t.team.manage}
      </a>
    </section>
  );
}

/** Joining comes first: two halves of one team often start two teams by accident. */
export function TeamForms({ onJoin, onStarted }: { onJoin: (token: string) => void; onStarted?: () => void }) {
  const { t } = useLanguage();
  const { say } = useStore();
  const { team } = useAccount();
  const [link, setLink] = useState('');
  const [name, setName] = useState('');
  const [mine, setMine] = useState(team?.name ?? '');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);

  const join = (e: FormEvent) => {
    e.preventDefault();
    const token = inviteIn(link);
    setProblem(token ? null : 'badInvite');
    if (token) onJoin(token);
  };
  const start = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await startTeam(name, mine);
      say(t.join.started);
      onStarted?.();
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <form className="panel form" onSubmit={join} noValidate>
        <h2>{t.join.heading}</h2>
        <TextField label={t.join.link} hint={t.join.linkHint} mistake={problem === 'badInvite' ? t.answers.badInvite : undefined} name="invite" inputMode="url" autoComplete="off" autoCapitalize="off" value={link} onChange={setLink} />
        <Button type="submit" disabled={!link.trim()} wide>
          {t.join.next}
        </Button>
      </form>
      <form className="panel form" onSubmit={(e) => void start(e)} noValidate>
        <h2>{t.team.startHeading}</h2>
        <TextField label={t.team.teamName} mistake={problem === 'needTeam' ? t.answers.needTeam : undefined} name="team" maxLength={60} autoComplete="organization" value={name} onChange={setName} />
        <TextField label={t.team.yourName} hint={t.team.yourNameHint} mistake={problem === 'needName' ? t.answers.needName : undefined} name="name" maxLength={60} autoComplete="name" value={mine} onChange={setMine} />
        {problem && !['badInvite', 'needTeam', 'needName'].includes(problem) && <Mistake>{t.answers[problem]}</Mistake>}
        <Button type="submit" look="main" disabled={busy} wide>
          {t.team.start}
        </Button>
      </form>
    </>
  );
}
