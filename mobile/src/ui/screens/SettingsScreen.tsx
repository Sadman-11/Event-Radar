import { useState, type FormEvent, type ReactNode } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { SITE } from '../../data/backend';
import { readDamaged } from '../../data/items';
import type { Problem } from '../../data/team';
import { problemOf, rename, signOut, useAccount } from '../account';
import { Button, IconButton, Notice, Sheet } from '../components/basics';
import { Mistake, TextField } from '../components/PageParts';
import { SignInForm } from '../components/SignIn';
import { UpdatePanel } from '../components/UpdatePanel';
import { ReminderHealth } from '../components/RemindPanel';
import { useLanguage } from '../i18n';
import { GITHUB } from '../../data/updates';
import { ArrowLeftIcon, ArrowSquareOutIcon, CaretRightIcon, CheckCircleIcon, FileTextIcon, GithubLogoIcon, GlobeIcon, InfoIcon, LockSimpleIcon, MoonIcon, ShieldCheckIcon, SignOutIcon, SunIcon, UserCircleIcon, WarningCircleIcon } from '../icons';
import { useBack } from '../lib/navigation';
import { NotificationsNotAllowedError } from '../../reminders/service';
import { reminders } from '../reminder-service';
import { isStaff, useReview } from '../review';
import { useStore } from '../store';

export function SettingsScreen({ onInfo, onReview, onBack }: { onInfo: (page: 'about' | 'terms') => void; onReview: () => void; onBack: () => void }) {
  const { t, locale } = useLanguage();
  const { settings, change, status, syncFailed, damaged, checkStatus } = useStore();
  const [test, setTest] = useState<'idle' | 'sending' | 'sent' | 'failed' | 'blocked'>('idle');
  const on = status?.notifications === 'granted';
  useBack(true, onBack);

  const sendTest = async () => {
    setTest('sending');
    try {
      await reminders.sendTest(locale);
      setTest('sent');
    } catch (error) {
      // Notifications can be switched off while this page is open.
      const blocked = error instanceof NotificationsNotAllowedError;
      setTest(blocked ? 'blocked' : 'failed');
      if (blocked) await checkStatus();
    }
  };

  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
        <h1>{t.settings.title}</h1>
      </header>
      <div className="scroll">
        <AccountPanel />
        <StaffPanel onReview={onReview} />

        <section className="panel">
          <h2>{t.settings.reminders}</h2>
          {!status && !syncFailed && <p>{t.settings.checking}</p>}
          {on && (
            <div className="fact">
              <CheckCircleIcon size={24} weight="fill" aria-hidden />
              <div>
                <strong>{t.settings.on}</strong>
                {t.settings.onBody}
              </div>
            </div>
          )}
          <ReminderHealth />
          {on && (
            <div className="test">
              <Button look="line" onClick={() => void sendTest()} disabled={test === 'sending'} wide>
                {t.settings.test}
              </Button>
            </div>
          )}
          <p className="after" role="status">
            {on && test === 'sent' && t.settings.testSent}
            {on && test === 'failed' && t.settings.testFailed}
            {!on && test === 'blocked' && t.settings.testBlocked}
          </p>
        </section>

        {damaged && <DamagedNotice />}

        <section className="panel">
          <Choice
            legend={t.settings.language}
            name="locale"
            value={settings.locale}
            onChange={(value) => change({ locale: value })}
            options={[
              { value: 'en', label: <span lang="en">English</span> },
              { value: 'bn', label: <span lang="bn">বাংলা</span> },
            ]}
          />
          <Choice
            legend={t.settings.theme}
            name="theme"
            value={settings.theme}
            onChange={(value) => change({ theme: value })}
            options={[
              { value: 'light', label: t.settings.light, icon: SunIcon },
              { value: 'dark', label: t.settings.dark, icon: MoonIcon },
            ]}
          />
        </section>

        <section className="panel fact">
          <LockSimpleIcon size={24} aria-hidden />
          <div>
            <strong>{t.settings.privacy}</strong>
            {t.settings.privacyBody}
          </div>
        </section>

        <UpdatePanel />

        <section className="panel links">
          <h2>{t.info.heading}</h2>
          <button type="button" onClick={() => onInfo('about')}>
            <InfoIcon size={24} aria-hidden />
            <span>{t.info.about}</span>
            <CaretRightIcon size={20} aria-hidden />
          </button>
          <button type="button" onClick={() => onInfo('terms')}>
            <FileTextIcon size={24} aria-hidden />
            <span>{t.info.terms}</span>
            <CaretRightIcon size={20} aria-hidden />
          </button>
          <a href={GITHUB} target="_blank" rel="noopener noreferrer">
            <GithubLogoIcon size={24} aria-hidden />
            <span>GitHub</span>
            <ArrowSquareOutIcon size={20} aria-hidden />
          </a>
          <a href={`${SITE}/privacy`} target="_blank" rel="noopener noreferrer">
            <ShieldCheckIcon size={24} aria-hidden />
            <span>{t.info.privacy}</span>
            <ArrowSquareOutIcon size={20} aria-hidden />
          </a>
          <a href={SITE} target="_blank" rel="noopener noreferrer">
            <GlobeIcon size={24} aria-hidden />
            <span>{t.info.website}</span>
            <ArrowSquareOutIcon size={20} aria-hidden />
          </a>
        </section>
      </div>
    </div>
  );
}

/** Signing in, what teammates call the person, and signing out. The rest of the account is on the website. */
function AccountPanel() {
  const { t } = useLanguage();
  const { say } = useStore();
  const { phase, me, team } = useAccount();
  const [typed, setTyped] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (phase === 'off' || phase === 'loading') return null;
  if (phase === 'out')
    return (
      <section className="panel">
        <h2>{t.signIn.title}</h2>
        <p className="lead">{t.signIn.lead}</p>
        <SignInForm />
      </section>
    );

  const name = typed ?? team?.name ?? '';
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await rename(name);
      setTyped(null);
      say(t.toast.nameSaved);
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    setLeaving(false);
    await signOut();
    say(t.toast.signedOut);
  };
  return (
    <section className="panel links">
      <h2>{t.account.title}</h2>
      {me?.email && <p className="wrap">{t.account.signedIn(me.email)}</p>}
      <form onSubmit={(e) => void save(e)} noValidate>
        <TextField label={t.team.yourName} hint={t.team.yourNameHint} mistake={problem === 'needName' ? t.answers.needName : undefined} name="name" maxLength={60} autoComplete="name" value={name} onChange={setTyped} />
        {problem && problem !== 'needName' && <Mistake>{t.answers[problem]}</Mistake>}
        {typed !== null && typed.trim() !== (team?.name ?? '') && (
          <Button type="submit" disabled={busy} wide>
            {t.account.save}
          </Button>
        )}
      </form>
      <a href={`${SITE}/account`} target="_blank" rel="noopener noreferrer">
        <UserCircleIcon size={24} aria-hidden />
        <span>{t.account.website}</span>
        <ArrowSquareOutIcon size={20} aria-hidden />
      </a>
      <button type="button" onClick={() => setLeaving(true)}>
        <SignOutIcon size={24} aria-hidden />
        <span>{t.account.signOut}</span>
      </button>
      {leaving && (
        <Sheet
          title={t.account.signOutTitle}
          onClose={() => setLeaving(false)}
          actions={
            <>
              <Button onClick={() => void leave()} wide>
                {t.account.signOut}
              </Button>
              <Button look="line" onClick={() => setLeaving(false)} wide autoFocus>
                {t.account.stay}
              </Button>
            </>
          }
        >
          <p>{t.account.signOutBody}</p>
        </Sheet>
      )}
    </section>
  );
}

/** For moderators and admins only. Nobody else sees that it exists. */
function StaffPanel({ onReview }: { onReview: () => void }) {
  const { t, f } = useLanguage();
  const { role, waiting } = useReview();
  if (!isStaff(role)) return null;
  return (
    <section className="panel links">
      <h2>{t.review.title}</h2>
      <button type="button" onClick={onReview}>
        <ShieldCheckIcon size={24} aria-hidden />
        <span>{waiting.length > 0 ? t.review.count(f.number(waiting.length), waiting.length) : t.review.open}</span>
        <CaretRightIcon size={20} aria-hidden />
      </button>
      <a href={`${SITE}/admin`} target="_blank" rel="noopener noreferrer">
        <GlobeIcon size={24} aria-hidden />
        <span>{t.review.website}</span>
        <ArrowSquareOutIcon size={20} aria-hidden />
      </a>
    </section>
  );
}

interface ChoiceProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; icon?: Icon }[];
}

function Choice<T extends string>({ legend, name, value, onChange, options }: ChoiceProps<T>) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      {options.map(({ value: option, label, icon: Glyph }) => (
        <label key={option}>
          <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
          <span>
            {Glyph && <Glyph size={20} weight={value === option ? 'fill' : 'regular'} aria-hidden />}
            {label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** Never lose something quietly: say that it happened, and hand over the raw copy. */
export function DamagedNotice() {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(await readDamaged());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Notice
      icon={WarningCircleIcon}
      title={t.settings.damagedTitle}
      action={
        <Button look="line" onClick={() => void copy()} wide>
          {copied ? t.settings.copied : t.settings.copy}
        </Button>
      }
    >
      {t.settings.damagedBody}
    </Notice>
  );
}
