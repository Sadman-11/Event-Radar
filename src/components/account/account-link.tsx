import Link from 'next/link';
import { UserIcon } from '@/components/ds/icons';
import { Initial } from '@/components/ds/people';
import { getMessages, href, type Locale } from '@/i18n';
import { getViewer } from '@/lib/viewer';

/** "Sign in", or the person's initial once they have. */
export async function AccountLink({ locale }: { locale: Locale }) {
  const viewer = await getViewer();
  const t = getMessages(locale);
  if (viewer)
    return (
      <Link href={href(locale, '/account')} aria-label={t.account.title} className="grid size-11 flex-none place-items-center rounded-full">
        {viewer.name ? <Initial name={viewer.name} /> : <UserIcon size={24} aria-hidden />}
      </Link>
    );
  return (
    <Link href={href(locale, '/sign-in')} className="inline-flex h-11 min-w-11 flex-none items-center justify-center font-semibold sm:px-2">
      <UserIcon size={24} className="sm:hidden" aria-hidden />
      <span className="max-sm:sr-only">{t.nav.signIn}</span>
    </Link>
  );
}
