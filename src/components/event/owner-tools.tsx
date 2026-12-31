import { deleteEvent, setCancelled } from '@/app/event-actions';
import { ActionForm } from '@/components/account/action-form';
import { ConfirmAction } from '@/components/account/confirm-action';
import { ButtonLink } from '@/components/ds/button';
import { fill, getMessages, href, type Locale } from '@/i18n';
import { createText } from '@/i18n/create';
import type { EventAccess } from '@/lib/events/source';
import type { EventView } from '@/lib/events/types';

/** For whoever may change this event: change, copy, cancel or delete it. */
export function OwnerTools({ event, access, locale }: { event: EventView; access: EventAccess; locale: Locale }) {
  if (!access.edit && !access.remove) return null;
  const m = getMessages(locale);
  const t = createText[locale].own;
  const form = { messages: m.answers, hidden: { id: event.id, slug: event.slug, locale }, closeLabel: m.filters.close };
  return (
    <section className="grid gap-4 rounded-card bg-paper p-5">
      <h2 className="text-[22px]">{access.mine ? t.title : event.teamOnly ? t.teamTitle : t.otherTitle}</h2>
      <div className="flex flex-wrap gap-2.5">
        {access.edit && !event.cancelled && <ButtonLink size="sm" href={href(locale, `/e/${event.slug}/edit`)}>{t.edit}</ButtonLink>}
        <ButtonLink size="sm" variant="line" href={href(locale, `/create?from=${event.slug}`)}>{t.copy}</ButtonLink>
        {access.edit && !event.cancelled && !event.unlisted && <ConfirmAction action={setCancelled} label={t.cancel} title={t.cancelTitle} body={t.cancelBody} confirm={t.cancelConfirm} {...form} />}
        {access.edit && event.cancelled && event.teamOnly && <ActionForm action={setCancelled} submit={t.restore} variant="line" messages={form.messages} hidden={{ ...form.hidden, undo: '1' }} />}
        {access.remove && <ConfirmAction action={deleteEvent} label={t.remove} title={t.removeTitle} body={fill(t.removeBody, { title: event.title })} confirm={t.removeConfirm} {...form} />}
      </div>
    </section>
  );
}
