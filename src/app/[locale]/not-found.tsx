import { locale as rootLocale } from 'next/root-params';
import { ButtonLink } from '@/components/ds/button';
import { Shell } from '@/components/site/shell';
import { getMessages, href, isLocale } from '@/i18n';

export default async function NotFound() {
  const param = await rootLocale();
  const locale = param && isLocale(param) ? param : 'en';
  const t = getMessages(locale).notFound;
  return (
    <Shell locale={locale} path="/">
      <div className="mx-auto max-w-[1440px] px-3.5 md:px-10">
        <div data-cat="private" className="notch grid min-h-[60dvh] content-end justify-items-start gap-5 rounded-panel! px-6 pt-28 pb-8 text-coal md:px-11 md:pb-11">
          <div className="cut"><span lang="en" className="date-pill"><b>404</b></span></div>
          <h1 className="text-[clamp(44px,8vw,104px)]">{t.title}</h1>
          <p className="max-w-[30em] text-[18px]">{t.body}</p>
          <ButtonLink href={href(locale, '/')} className="bg-coal! text-white!">{t.cta}</ButtonLink>
        </div>
      </div>
    </Shell>
  );
}
