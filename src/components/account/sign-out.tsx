'use client';

import { signOut } from '@/app/actions';
import { Button } from '@/components/ds/button';
import { forgetDevice } from '@/components/reminders/device';

/** Signing out also stops this browser from showing the person's reminders. */
export function SignOut({ locale, label }: { locale: string; label: string }) {
  return (
    <form
      action={async (form) => {
        // A push service that does not answer must not keep anyone signed in.
        await Promise.race([forgetDevice().catch(() => undefined), new Promise((r) => setTimeout(r, 2500))]);
        await signOut(form);
      }}
    >
      <input type="hidden" name="locale" value={locale} />
      <Button type="submit" size="sm">{label}</Button>
    </form>
  );
}
