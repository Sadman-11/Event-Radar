'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { addPoster, readLink, saveEvent } from '@/app/event-actions';
import { Button } from '@/components/ds/button';
import { EventCard } from '@/components/ds/event-card';
import { Field, Select, TextArea } from '@/components/ds/field';
import { ImageSquareIcon, LinkSimpleIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';
import { SwitchRow } from '@/components/ds/switch';
import type { CreateText } from '@/i18n/create';
import type { Locale } from '@/i18n/config';
import { hostText } from '@/i18n/host';
import { AREAS } from '@/lib/events/areas';
import { checkDraft, draftRow, draftTimes, type DraftErrors, type EventDraft } from '@/lib/events/draft';
import { PUBLIC_CATEGORIES, type CityKey, type EventView, type PublicCategory } from '@/lib/events/types';
import { Pills, Problem, shrink } from './parts';

const STEPS = ['basics', 'when', 'where', 'details', 'review'] as const;
type Step = (typeof STEPS)[number];
const FIELDS: Record<Step, (keyof EventDraft)[]> = {
  basics: ['title', 'category', 'audience'],
  when: ['date', 'time', 'endDate', 'endTime'],
  where: ['city', 'area', 'venue'],
  details: ['host', 'priceMin', 'priceMax', 'registrationUrl', 'closeDate', 'closeTime', 'websiteUrl', 'capacity', 'description', 'imageUrl'],
  review: [],
};
const KEPT = 'er_event_draft';

interface EventFormProps {
  locale: Locale;
  t: CreateText;
  start: EventDraft;
  /** Set when an existing event is being changed. */
  eventId?: string;
  teams: { id: string; name: string }[];
  /** Hosts in whose name they may add. */
  hosts?: { id: string; name: string; verified: boolean }[];
  /** Their public events go live without a review. */
  trusted: boolean;
  categories: Record<PublicCategory, string>;
  cities: Record<CityKey, string>;
  /** Where the site's pages start: `` or `/bn`. */
  root: string;
  /** Google's Gemini helps to read what is pasted, and people should know that. */
  gemini?: boolean;
  /** Where to go after saving, instead of the event's page. */
  after?: string;
}

const fillIn = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');

/** The card as the site will draw it, from whatever has been filled in so far. */
function toCard(d: EventDraft, t: CreateText, cities: Record<string, string>): EventView {
  const today = new Date();
  const times = draftTimes(d) ?? { start: today.toISOString(), end: new Date(today.getTime() + 7_200_000).toISOString() };
  const row = draftRow({ ...d, date: d.date || '2027-01-01', time: d.time || '09:00', paid: d.paid && /\d/.test(d.priceMin), priceMin: d.priceMin.replace(/\D/g, '') || '0', priceMax: d.priceMax.replace(/\D/g, '') || '0' });
  return {
    id: 'sample-preview', slug: 'preview', title: d.title.trim() || t.name, titleLang: /[\u0980-\u09ff]/.test(d.title || t.name) ? 'bn' : 'en', description: '',
    category: d.category || 'meetups', startsAt: times.start, endsAt: times.end, allDay: d.allDay, online: d.online, city: d.city || null, ...(d.city && cities[d.city] ? { cityName: { en: cities[d.city]!, bn: cities[d.city]! } } : {}), area: row.area, venue: row.venue,
    priceMin: (row.price_min_cents ?? 0) / 100, priceMax: Math.max(row.price_max_cents ?? 0, row.price_min_cents ?? 0) / 100, ...(d.feeUnknown ? { feeUnknown: true } : {}), websiteUrl: null, registrationUrl: null, registerBy: null, going: 0, team: [], saved: false,
    teamOnly: d.audience !== 'public' && !d.audience.startsWith('host:'), capacity: null, host: null, cancelled: false, previousStartsAt: null, featured: false, imageUrl: null, unlisted: null,
  };
}

/** One list for everybody without a host. A new one on every draw would restore the draft again and again. */
const NO_HOSTS: NonNullable<EventFormProps['hosts']> = [];

export function EventForm({ locale, t, start, eventId, teams, hosts = NO_HOSTS, trusted, categories, cities, root, gemini, after }: EventFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState(start);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [kept, setKept] = useState(false);
  const [paste, setPaste] = useState('');
  const [read, setRead] = useState<{ kind: 'success' | 'error' | 'info'; text: string; more?: string } | null>(null);
  const [several, setSeveral] = useState(Boolean(start.endDate));
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();
  const [adding, startAdding] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const fresh = !eventId;
  const now = STEPS[step]!;

  // What was typed survives a closed tab or signing in again. It stays in this browser until the event is saved.
  useEffect(() => {
    if (!fresh) return;
    try {
      const old = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Partial<EventDraft> | null;
      if (!old || typeof old.title !== 'string' || start.title) return;
      const known = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, typeof old[k as keyof EventDraft] === typeof v ? old[k as keyof EventDraft] : v])) as unknown as EventDraft;
      // A host named in the address wins over what was kept.
      if (start.audience.startsWith('host:') || (known.audience !== 'public' && ![...teams.map((team) => team.id), ...hosts.map((h) => `host:${h.id}`)].includes(known.audience))) known.audience = start.audience;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the server cannot know what this browser kept
      setDraft(known);
      setSeveral(Boolean(known.endDate));
      setKept(true);
    } catch {
      // Nothing usable was kept.
    }
  }, [fresh, start, teams, hosts]);

  const change = (next: Partial<EventDraft>) => {
    setDraft((d) => {
      const all = { ...d, ...next };
      if (fresh) {
        try {
          localStorage.setItem(KEPT, JSON.stringify(all));
        } catch {
          // A full or blocked storage only means it is not kept.
        }
      }
      return all;
    });
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in next))));
    setMessage(null);
  };
  const forget = () => {
    try {
      localStorage.removeItem(KEPT);
    } catch {
      // Nothing to forget.
    }
  };

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);
  const go = (to: number) => {
    moved.current = true;
    setStep(to);
  };
  /** Shows what is wrong and moves to it. */
  const show = (found: DraftErrors) => {
    setErrors(found);
    const at = STEPS.findIndex((s) => FIELDS[s].some((f) => found[f]));
    if (at >= 0 && at !== step) go(at);
    else requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[aria-describedby$="-error"] input')?.focus());
  };

  const next = () => {
    const all = checkDraft(draft, Date.now(), !fresh);
    const here = Object.fromEntries(Object.entries(all).filter(([k]) => FIELDS[now].includes(k as keyof EventDraft))) as DraftErrors;
    if (Object.keys(here).length > 0) show(here);
    else go(step + 1);
  };

  const save = () =>
    startSaving(async () => {
      const found = checkDraft(draft, Date.now(), !fresh);
      if (Object.keys(found).length > 0) {
        setMessage(t.fix);
        return show(found);
      }
      const answer = await saveEvent(draft, eventId ?? null).catch(() => ({ ok: false as const, message: 'failed' as const }));
      if (answer.ok) {
        if (fresh) forget();
        router.push(after ?? `${root}/e/${answer.slug}`);
        return;
      }
      if ('errors' in answer && answer.errors) {
        setMessage(t.fix);
        show(answer.errors);
      } else setMessage(t.answers[('message' in answer && answer.message) || 'failed']);
    });

  const fillFrom = () =>
    startReading(async () => {
      setRead(null);
      const answer = await readLink(paste).catch(() => ({ ok: false as const, message: 'failed' as const }));
      if (!answer.ok) {
        const m = answer.message;
        setRead({ kind: 'error', text: m === 'closed' || m === 'unreachable' || m === 'nothing' ? t.paste[m] : t.answers[m] });
        return;
      }
      change(answer.draft);
      setSeveral(Boolean(answer.draft.endDate));
      const what = answer.missing.map((m) => t.paste[m]);
      setRead({
        kind: answer.cancelled ? 'info' : 'success',
        text: answer.cancelled ? t.paste.cancelled : t.paste.filled,
        ...(what.length ? { more: fillIn(t.paste.missing, { what: new Intl.ListFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', { type: 'conjunction' }).format(what) }) } : {}),
      });
    });

  const choosePoster = (file: File | undefined) => {
    if (!file) return;
    startAdding(async () => {
      try {
        const form = new FormData();
        form.set('poster', new File([await shrink(file)], 'poster.jpg', { type: 'image/jpeg' }));
        const answer = await addPoster(form);
        if (answer.ok) change({ imageUrl: answer.url });
        else setMessage(t.answers[answer.message]);
      } catch {
        setMessage(t.answers.badImage);
      }
    });
  };

  const err = (k: keyof EventDraft) => (errors[k] ? t.errors[errors[k]] : undefined);
  const input = (k: keyof EventDraft) => ({ id: `ev-${k}`, value: draft[k] as string, onChange: (e: { target: { value: string } }) => change({ [k]: e.target.value }), error: err(k) });
  const chosen = hosts.find((h) => `host:${h.id}` === draft.audience);
  const isPublic = draft.audience === 'public' || draft.audience.startsWith('host:');
  /** Goes on the site without a review. */
  const direct = trusted || chosen?.verified === true;
  const ht = hostText[locale];
  const number = (n: number) => new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en').format(n);
  const card = <EventCard event={toCard(draft, t, cities)} locale={locale} now={new Date()} morph={false} />;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(320px,5fr)] lg:gap-12">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (now === 'review') save();
          else next();
        }}
        className="grid min-w-0 content-start gap-3.5"
      >
        {fresh && step === 0 && (
          <section className="grid gap-4 rounded-panel bg-paper p-5 md:p-8">
            <Field id="ev-paste" label={t.paste.label} hint={gemini ? `${t.paste.hint} ${t.paste.gemini}` : t.paste.hint}>
              <TextArea id="ev-paste" value={paste} onChange={(e) => setPaste(e.target.value)} aria-describedby="ev-paste-hint" maxLength={20_000} className="max-h-60" />
            </Field>
            <Button variant="primary" size="lg" onClick={paste.trim() && !reading ? fillFrom : undefined} aria-disabled={!paste.trim() || reading} className="aria-disabled:bg-track aria-disabled:text-ink">
              <LinkSimpleIcon size={20} weight="bold" aria-hidden />
              {reading ? t.paste.busy : t.paste.button}
            </Button>
            <div aria-live="polite" className="[&>div]:p-0">{read && <Notice kind={read.kind} title={read.text}>{read.more}</Notice>}</div>
          </section>
        )}
        {kept && (
          <p className="flex flex-wrap items-center gap-x-3 px-1.5">
            {t.kept}
            <button type="button" onClick={() => { forget(); setDraft(start); setSeveral(false); setKept(false); setErrors({}); }} className="min-h-11 font-semibold underline decoration-2 underline-offset-4">{t.startAgain}</button>
          </p>
        )}
        <section className="grid gap-6 rounded-panel bg-paper p-5 md:p-8">
          <div>
            <p className="text-[14px] font-semibold text-muted">{fillIn(t.stepOf, { n: number(step + 1), total: number(STEPS.length) })}</p>
            <div aria-hidden className="mt-2 mb-5 grid grid-cols-5 gap-1.5">
              {STEPS.map((s, i) => <span key={s} className={`h-1.5 rounded-full ${i <= step ? 'bg-violet' : 'bg-line'}`} />)}
            </div>
            <h2 ref={heading} tabIndex={-1} className="text-[32px] outline-none">{t.steps[now]}</h2>
          </div>

          {now === 'basics' && (
            <>
              <Field {...input('title')} label={t.name} maxLength={240} autoComplete="off" />
              <Pills legend={t.type} name="ev-category" value={draft.category} options={PUBLIC_CATEGORIES.map((c) => [c, categories[c]])} onChange={(category) => change({ category })} error={err('category')} />
              {fresh && (
                <Pills
                  legend={t.audience} name="ev-audience" value={draft.audience} options={[...teams.map((x): [string, string] => [x.id, x.name]), ...hosts.map((h): [string, string] => [`host:${h.id}`, ht.asHost.replace('{name}', () => h.name)]), ['public', t.everyone]]} onChange={(audience) => change({ audience })}
                  hint={<>{chosen ? (chosen.verified ? ht.asVerified : ht.asUnverified) : isPublic ? (trusted ? null : t.everyoneHint) : t.teamHint}{teams.length === 0 && <> <a href={`${root}/team`} className="font-semibold text-ink underline underline-offset-4">{t.noTeam}</a></>}</>}
                />
              )}
            </>
          )}

          {now === 'when' && (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field {...input('date')} label={t.date} type="date" />
                {several && <Field {...input('endDate')} label={t.endDate} type="date" min={draft.date || undefined} />}
              </div>
              {!draft.allDay && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field {...input('time')} label={t.start} type="time" />
                  <Field {...input('endTime')} label={t.end} type="time" hint={t.endHint} />
                </div>
              )}
              <div>
                <SwitchRow label={t.allDay} checked={draft.allDay} onChange={(allDay) => change({ allDay })} />
                <SwitchRow label={t.moreDays} checked={several} onChange={(on) => { setSeveral(on); if (!on) change({ endDate: '' }); }} />
              </div>
            </>
          )}

          {now === 'where' && (
            <>
              <Pills quiet legend={t.steps.where} name="ev-online" value={draft.online ? 'online' : 'place'} options={[['place', t.inPerson], ['online', t.online]]} onChange={(v) => change({ online: v === 'online' })} />
              {!draft.online && (
                <>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="ev-city" label={t.city} error={err('city')}>
                      <Select id="ev-city" value={draft.city} aria-invalid={errors.city ? true : undefined} aria-describedby={errors.city ? 'ev-city-error' : undefined} onChange={(e) => change({ city: e.target.value as CityKey | '' })}>
                        <option value="">{t.chooseCity}</option>
                        {Object.entries(cities).map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
                      </Select>
                    </Field>
                    <Field {...input('area')} label={t.area} list="ev-areas" maxLength={80} autoComplete="off" />
                    <datalist id="ev-areas">{draft.city && (AREAS as Record<string, { en: string; bn: string }[] | undefined>)[draft.city]?.map((a) => <option key={a.en} value={a.en}>{a.bn}</option>)}</datalist>
                  </div>
                  <Field {...input('venue')} label={t.venue} hint={t.venueHint} maxLength={160} autoComplete="off" />
                </>
              )}
            </>
          )}

          {now === 'details' && (
            <>
              <Field {...input('registrationUrl')} label={t.register} hint={t.registerHint} type="url" inputMode="url" autoComplete="off" />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field {...input('closeDate')} label={t.closeDate} hint={t.closeHint} type="date" max={draft.endDate || draft.date || undefined} />
                <Field {...input('closeTime')} label={t.closeTime} hint={t.closeTimeHint} type="time" />
              </div>
              <Field {...input('websiteUrl')} label={t.page} type="url" inputMode="url" autoComplete="off" />
              {!draft.audience.startsWith('host:') && <Field {...input('host')} label={t.host} hint={t.hostHint} maxLength={120} autoComplete="off" />}
              <Pills legend={t.price} name="ev-paid" value={draft.feeUnknown ? 'unknown' : draft.paid ? 'paid' : 'free'} options={[['free', t.free], ['paid', t.paid], ['unknown', t.feeUnknown]]} onChange={(v) => change({ paid: v === 'paid', feeUnknown: v === 'unknown' })} />
              {draft.paid && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field {...input('priceMin')} label={t.price} inputMode="numeric" autoComplete="off" />
                  <Field {...input('priceMax')} label={t.priceMax} hint={t.priceMaxHint} inputMode="numeric" autoComplete="off" />
                </div>
              )}
              <Field id="ev-description" label={t.about} error={err('description')}>
                <TextArea id="ev-description" value={draft.description} aria-invalid={errors.description ? true : undefined} onChange={(e) => change({ description: e.target.value })} rows={6} />
              </Field>
              <Field {...input('capacity')} label={t.places} hint={t.placesHint} inputMode="numeric" autoComplete="off" />
              <div className="grid justify-items-start gap-3">
                <p className="font-bold" id="ev-poster-label">{t.poster}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {draft.imageUrl && <img src={draft.imageUrl} alt="" className="max-h-72 max-w-full rounded-[18px] object-contain" />}
                <div className="flex flex-wrap gap-2.5">
                  <label className="relative inline-flex">
                    <input type="file" accept="image/*" aria-describedby="ev-poster-hint" className="peer sr-only" disabled={adding} onChange={(e) => { choosePoster(e.target.files?.[0]); e.target.value = ''; }} />
                    <span className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-ink px-5.5 leading-none font-bold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-violet">
                      <ImageSquareIcon size={20} weight="bold" aria-hidden />
                      {adding ? t.posterBusy : draft.imageUrl ? t.changePoster : t.addPoster}
                    </span>
                  </label>
                  {draft.imageUrl && <Button variant="line" onClick={() => change({ imageUrl: '' })}>{t.removePoster}</Button>}
                </div>
                <p id="ev-poster-hint" className="text-[14px] text-muted">{t.posterHint}</p>
              </div>
            </>
          )}

          {now === 'review' && (
            <>
              <div inert className="w-full max-w-[440px] [--cut:var(--color-paper)] lg:hidden">{card}</div>
              <p className="max-w-[36em]">{chosen && fresh ? (chosen.verified ? ht.asVerified : ht.asUnverified) : isPublic ? (fresh ? (direct ? null : t.everyoneHint) : direct ? null : t.resend) : t.teamHint}</p>
            </>
          )}
          <div aria-live="polite">{message && <Problem id="ev-message">{message}</Problem>}</div>
        </section>

        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2.5 rounded-t-card bg-paper px-3.5 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] md:static md:rounded-none md:bg-transparent md:p-0 md:pt-2">
          {step > 0 && <Button size="lg" variant="line" onClick={() => go(step - 1)}>{t.back}</Button>}
          {/* The key keeps a double tap on "Next" from also pressing "Add event". */}
          <Button key={now === 'review' ? 'save' : 'next'} type="submit" size="lg" variant="brand" aria-busy={saving} disabled={saving || adding} className="min-w-0 flex-1 md:flex-none md:px-12">
            {now !== 'review' ? t.next : saving ? t.saving : !fresh ? t.change : isPublic && !direct ? t.send : t.save}
          </Button>
        </div>
      </form>

      <aside className="hidden content-start gap-3 lg:grid">
        <div className="sticky top-6 grid gap-3 lg:top-22">
          <p className="font-bold">{t.preview}</p>
          <div inert>{card}</div>
        </div>
      </aside>
    </div>
  );
}
