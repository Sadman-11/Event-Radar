import { buttonClass } from '@/components/ds/button';
import { GithubLogoIcon } from '@/components/ds/icons';
import { Shell } from '@/components/site/shell';
import type { Locale } from '@/i18n';
import type { TextPage as Text } from '@/i18n/pages';

/** A page that is only read: About, Terms. */
export function TextPage({ locale, path, text, link }: { locale: Locale; path: string; text: Text; link: string }) {
  return (
    <Shell locale={locale} path={path}>
      <article className="mx-auto grid max-w-[1440px] gap-10 px-5 pt-8 md:px-10 md:pt-14 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <header>
          <h1 className="text-[clamp(44px,6vw,84px)] text-balance">{text.title}</h1>
          <p className="mt-5 max-w-[30em] text-[18px]">{text.lead}</p>
        </header>
        <div className="grid max-w-[62ch] justify-items-start gap-8">
          {text.sections.map(([title, body]) => (
            <section key={title}>
              <h2 className="mb-2 text-[22px] md:text-[32px]">{title}</h2>
              <p className="text-[18px] leading-[1.55] lang-bn:leading-[1.7]">{body}</p>
            </section>
          ))}
          <a href={link} target="_blank" rel="noreferrer" className={buttonClass({ variant: 'line' })}>
            <GithubLogoIcon size={22} aria-hidden />
            {text.link}
          </a>
        </div>
      </article>
    </Shell>
  );
}
