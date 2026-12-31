import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { backend } from '../../data/backend';
import { readInvite, type Invite, type Problem } from '../../data/team';
import { enterTeam, problemOf, useAccount } from '../account';
import { Button, IconButton, UserText } from '../components/basics';
import { Mistake, TextField } from '../components/PageParts';
import { SignInForm } from '../components/SignIn';
import { useLanguage } from '../i18n';
import { ArrowLeftIcon } from '../icons';
import { useBack } from '../lib/navigation';
import { useStore } from '../store';
import { TeamForms } from './TeamScreen';

interface Props {
  /** The key in the invite link. Without it, the page offers to paste a link or to start a team. */
  token: string | undefined;
  onBack: () => void;
  onJoin: (token: string) => void;
  onTeam: () => void;
}

/** What the person is about to join, before their name goes anywhere. */
export function JoinScreen({ token, onBack, onJoin, onTeam }: Props) {
  const { t, f } = useLanguage();
  const { say } = useStore();
  const { phase, team } = useAccount();
  const [invite, setInvite] = useState<Invite | null | 'loading' | 'failed'>('loading');
  const [again, setAgain] = useState(0);
  const [typed, setTyped] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  useBack(true, onBack);

  // Signed in or not changes the answer: only then does the database know whether they joined already.
  const ready = phase === 'in' || phase === 'out';
  useEffect(() => {
    if (!token || !ready) return;
    let open = true;
    setInvite('loading');
    backend().then((db) => readInvite(db, token)).then((found) => open && setInvite(found), () => open && setInvite('failed'));
    return () => {
      open = false;
    };
  }, [token, ready, phase, again]);

  const name = typed ?? team?.name ?? '';
  const join = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || typeof invite !== 'object' || !invite) return;
    setBusy(true);
    setProblem(null);
    try {
      await enterTeam(token, name);
      say(t.join.joined(invite.team));
      onTeam();
    } catch (error) {
      setProblem(problemOf(error));
      setBusy(false);
    }
  };

  let body: ReactNode;
  if (phase === 'off') body = <p>{t.discover.offBody}</p>;
  else if (!token && phase === 'out') body = <section className="panel"><h1>{t.signIn.title}</h1><SignInForm /></section>;
  else if (!token) body = <TeamForms onJoin={onJoin} onStarted={onTeam} />;
  else if (invite === 'loading') body = <p className="reading" role="status">{t.join.loading}</p>;
  else if (invite === 'failed')
    body = (
      <section className="panel form">
        <Mistake>{t.answers.failed}</Mistake>
        <Button onClick={() => setAgain(again + 1)} wide>{t.common.retry}</Button>
      </section>
    );
  else if (!invite)
    body = (
      <section className="panel form">
        <h1>{t.join.badTitle}</h1>
        <p>{t.join.badBody}</p>
      </section>
    );
  else
    body = (
      <section className="panel form">
        <h1>
          <UserText>{t.join.title(invite.team)}</UserText>
        </h1>
        <p>{t.join.count(f.number(invite.members), invite.members)} {invite.joined ? t.join.already : t.join.body}</p>
        {invite.joined ? (
          <Button look="main" onClick={onTeam} wide>{t.join.open}</Button>
        ) : phase === 'out' ? (
          <SignInForm />
        ) : (
          <form onSubmit={(e) => void join(e)} noValidate>
            <TextField label={t.team.yourName} hint={t.team.yourNameHint} mistake={problem === 'needName' ? t.answers.needName : undefined} name="name" maxLength={60} autoComplete="name" value={name} onChange={setTyped} />
            {problem && problem !== 'needName' && <Mistake>{t.answers[problem]}</Mistake>}
            <Button type="submit" look="main" disabled={busy} wide>{t.join.button}</Button>
          </form>
        )}
      </section>
    );

  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
      </header>
      <div className="scroll">{body}</div>
    </div>
  );
}
