import { useLanguage } from '../i18n';
import { ArrowsClockwiseIcon, CheckCircleIcon, DownloadSimpleIcon, WarningCircleIcon } from '../icons';
import { useStore } from '../store';
import { installUpdate, lookForUpdate, useUpdates } from '../updates';
import { Button, Notice, Switch } from './basics';

function Progress({ percent }: { percent: number }) {
  const { t, f } = useLanguage();
  return (
    <div className="progress">
      <p>{t.updates.downloading(f.number(percent))}</p>
      <progress max={100} value={percent} aria-label={t.updates.downloadingLabel} />
    </div>
  );
}

/** Shown on My dates and in Settings while a newer version is waiting. */
export function UpdateNotice() {
  const { t } = useLanguage();
  const { update, step, percent } = useUpdates();
  if (!update) return null;
  if (step === 'downloading') return <div className="notice"><DownloadSimpleIcon size={24} weight="fill" aria-hidden /><Progress percent={percent} /></div>;
  const failed = step === 'failed';
  return (
    <Notice
      icon={failed ? WarningCircleIcon : DownloadSimpleIcon}
      title={failed ? t.updates.failed : t.updates.ready(update.version)}
      action={
        <Button onClick={() => void installUpdate()} wide>
          {failed ? t.common.retry : t.updates.install}
        </Button>
      }
    >
      {failed ? t.updates.failedBody : step === 'permission' ? t.updates.permission : t.updates.readyBody}
    </Notice>
  );
}

export function UpdatePanel() {
  const { t } = useLanguage();
  const { settings, change } = useStore();
  const { version, update, step } = useUpdates();
  if (!version) return null;
  return (
    <section className="panel updates">
      <h2>{t.updates.title}</h2>
      <p>{t.updates.version(version)}</p>
      <UpdateNotice />
      {!update && (
        <>
          {step === 'current' && <Notice icon={CheckCircleIcon}>{t.updates.current}</Notice>}
          {step === 'offline' && <Notice icon={WarningCircleIcon}>{t.updates.offline}</Notice>}
          <Button look="line" icon={ArrowsClockwiseIcon} onClick={() => void lookForUpdate()} disabled={step === 'checking'} wide>
            {step === 'checking' ? t.updates.checking : t.updates.check}
          </Button>
        </>
      )}
      <Switch checked={settings.autoUpdate} onChange={(autoUpdate) => change({ autoUpdate })} label={t.updates.auto} hint={t.updates.autoHint} />
    </section>
  );
}
