import { useState, type FormEvent } from 'react';
import type { Problem } from '../../data/team';
import { problemOf, signInWithEmail, signInWithGoogle, useAccount } from '../account';
import { useLanguage } from '../i18n';
import { CheckCircleIcon, GoogleLogoIcon } from '../icons';
import { Button, Notice, Sheet } from './basics';
import { Mistake, TextField } from './PageParts';

/** Google, or a link by email. Both leave the app and come back to it. */
export function SignInForm() {
  const { t } = useLanguage();
  const { returning, problem: ended } = useAccount();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sent, setSent] = useState(false);

  const run = async (way: 'google' | 'email') => {
    setBusy(way);
    setProblem(null);
    setSent(false);
    try {
      if (way === 'google') await signInWithGoogle();
      else {
        await signInWithEmail(email);
        setSent(true);
      }
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(null);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run('email');
  };

  if (returning) return <p role="status">{t.signIn.returning}</p>;
  const general = problem === 'badEmail' ? null : (problem ?? ended);
  return (
    <div className="signin">
      {general && <Mistake>{t.answers[general]}</Mistake>}
      <Button look="line" icon={GoogleLogoIcon} onClick={() => void run('google')} disabled={busy !== null} wide>
        {t.signIn.google}
      </Button>
      <p className="soft">{t.signIn.opens}</p>
      <p className="or">{t.signIn.or}</p>
      <form onSubmit={submit} noValidate>
        <TextField
          label={t.signIn.email} hint={t.signIn.emailHint} mistake={problem === 'badEmail' ? t.answers.badEmail : undefined}
          type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="off" maxLength={254} value={email} onChange={setEmail}
        />
        <Button type="submit" look="main" disabled={busy !== null || !email.trim()} wide>
          {busy === 'email' ? t.signIn.sending : t.signIn.send}
        </Button>
      </form>
      {sent && (
        <Notice icon={CheckCircleIcon} title={t.signIn.sent}>
          {t.signIn.sentBody}
        </Notice>
      )}
      <p className="soft">{t.signIn.terms}</p>
    </div>
  );
}

/** Asked for only when somebody wants to tell their team something. */
export function SignInSheet({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Sheet title={t.signIn.title} onClose={onClose} actions={<Button look="line" onClick={onClose} wide>{t.signIn.later}</Button>}>
      <p>{t.signIn.lead}</p>
      <SignInForm />
    </Sheet>
  );
}
