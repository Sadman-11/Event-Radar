import { Button, Logo, NotchCard } from '../components/basics';
import { useLanguage } from '../i18n';
import { WarningCircleIcon } from '../icons';
import { useStore } from '../store';

/** Shown instead of the app when saved dates exist but cannot be opened safely. Nothing is written. */
export function ProblemScreen({ reason }: { reason: 'newer' | 'unreadable' }) {
  const { t } = useLanguage();
  const { reload } = useStore();
  const newer = reason === 'newer';
  return (
    <div className="app">
      <main className="pane">
        <div className="scroll">
          <header className="topbar">
            <Logo />
          </header>
          <NotchCard
            as="section"
            className="state"
            pill={
              <span className="pill">
                <WarningCircleIcon size={28} aria-hidden />
              </span>
            }
          >
            <div>
              <h1>{newer ? t.problem.newerTitle : t.problem.unreadableTitle}</h1>
              <p>{newer ? t.problem.newerBody : t.problem.unreadableBody}</p>
              <Button onClick={() => void reload()} wide>
                {t.common.retry}
              </Button>
            </div>
          </NotchCard>
        </div>
      </main>
    </div>
  );
}
