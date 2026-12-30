import { GITHUB } from '../../data/updates';
import { IconButton, LinkButton } from '../components/basics';
import { useLanguage } from '../i18n';
import { ArrowLeftIcon, GithubLogoIcon } from '../icons';
import { useBack } from '../lib/navigation';

/** About, and the terms. Text only, so it works offline. */
export function InfoScreen({ page, onBack }: { page: 'about' | 'terms'; onBack: () => void }) {
  const { t } = useLanguage();
  useBack(true, onBack);
  const text = t[page];
  return (
    <div className="screen">
      <header className="screenbar">
        <IconButton icon={ArrowLeftIcon} label={t.common.back} onClick={onBack} />
      </header>
      <div className="scroll">
        <article className="reading">
          <h1>{text.title}</h1>
          <p className="lead">{text.lead}</p>
          {text.sections.map(([title, body]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{body}</p>
            </section>
          ))}
          <LinkButton href={page === 'about' ? GITHUB : `${GITHUB}/issues`} icon={GithubLogoIcon} wide>
            {page === 'about' ? t.info.github : t.info.ask}
          </LinkButton>
        </article>
      </div>
    </div>
  );
}
