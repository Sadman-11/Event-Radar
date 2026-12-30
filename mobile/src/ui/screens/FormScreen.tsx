import { Capacitor } from '@capacitor/core';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toCategory, type Category } from '../../data/categories';
import { fromInputs, toInputs } from '../../data/dhaka';
import { newId, type SavedItem } from '../../data/items';
import type { Found } from '../../import';
import { cleanLink } from '../../import/read-text';
import { DEFAULT_OFFSETS, type ItemKind } from '../../types';
import { Button, DatePill, IconButton, NotchCard, Sheet } from '../components/basics';
import { ImportPanel } from '../components/ImportPanel';
import { RemindPanel } from '../components/RemindPanel';
import { isBangla, useLanguage } from '../i18n';
import { CalendarBlankIcon, ClockIcon, ExamIcon, FileTextIcon, QuestionIcon, TicketIcon, UserIcon, WarningCircleIcon, XIcon } from '../icons';
import { useBack } from '../lib/navigation';
import { useStore } from '../store';

const KINDS = [
  { kind: 'event', icon: TicketIcon },
  { kind: 'exam', icon: ExamIcon },
  { kind: 'quiz', icon: QuestionIcon },
  { kind: 'assignment', icon: FileTextIcon },
  { kind: 'personal', icon: UserIcon },
] as const satisfies readonly { kind: ItemKind; icon: unknown }[];

const MAX_TITLE = 140;

interface Props {
  item: SavedItem | undefined;
  /** What another app shared with Event Radar: a link, a post, or both. */
  shared?: string | undefined;
  onClose: () => void;
  onSaved: (item: SavedItem) => void;
}

type Problem = 'title' | 'date' | 'time' | 'past' | 'register';

export function FormScreen({ item, shared, onClose, onSaved }: Props) {
  const { t, f } = useLanguage();
  const { now, putItem } = useStore();
  const [first] = useState(() => ({
    kind: item?.kind ?? ('exam' as ItemKind),
    title: item?.title ?? '',
    date: item ? toInputs(item.startsAt).date : '',
    time: item ? toInputs(item.startsAt).time : '',
    place: item?.place ?? '',
    note: item?.note ?? '',
    register: item?.registerUrl ?? '',
    offsets: item?.offsets ?? [...DEFAULT_OFFSETS],
  }));
  const [draft, setDraft] = useState(first);
  const [source, setSource] = useState<{ url?: string; category: Category; startsAt: string | null; endsAt?: string } | null>(null);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const titleId = useId();

  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const startsAt = fromInputs(draft.date, draft.time);
  const moved = draft.date !== first.date || draft.time !== first.time;

  /** Fills in what was found and leaves the rest as the person had it. */
  const fillIn = (found: Found) => {
    const patch: Partial<typeof draft> = { kind: 'event' };
    if (found.title) patch.title = found.title;
    if (found.date) patch.date = found.date;
    if (found.time) patch.time = found.time;
    if (found.note) patch.note = found.note;
    if (found.registerUrl) patch.register = found.registerUrl;
    if (found.place ?? found.online) patch.place = found.place ?? t.detail.online;
    set(patch);
    setSource({
      category: toCategory(`${found.title ?? ''} ${found.note ?? ''}`),
      startsAt: fromInputs(found.date ?? '', found.time ?? ''),
      ...(found.url ? { url: found.url } : {}),
      ...(found.endsAt ? { endsAt: found.endsAt } : {}),
    });
  };

  const problems: Problem[] = [];
  if (!draft.title.trim()) problems.push('title');
  if (!draft.date) problems.push('date');
  if (!draft.time) problems.push('time');
  // An old date may still get a new note. Only a new time has to be in the future.
  if (startsAt && moved && Date.parse(startsAt) <= now) problems.push('past');
  const register = draft.kind === 'event' && draft.register.trim() ? cleanLink(draft.register) : undefined;
  if (draft.kind === 'event' && draft.register.trim() && !register) problems.push('register');
  const show = (p: Problem) => problems.includes(p) && (tried || p === 'past');

  const dirty = JSON.stringify(draft) !== JSON.stringify(first);
  const leave = () => (dirty && !saving ? setLeaving(true) : onClose());
  useBack(true, leave);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (problems.length > 0 || !startsAt) {
      setTried(true);
      const target = problems[0] === 'past' ? 'date' : problems[0];
      const field = form.current?.elements.namedItem(target ?? 'title');
      if (field instanceof HTMLElement) {
        field.focus({ preventScroll: true });
        (field.closest('.field, .title-card') ?? field).scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return;
    }
    setSaving(true);
    setFailed(false);
    const stamp = new Date().toISOString();
    const { endsAt, place: _place, note: _note, url, category, registerUrl: _register, ...rest }: Partial<SavedItem> & Pick<SavedItem, 'id' | 'createdAt'> =
      item ?? { id: newId(), createdAt: stamp };
    const saved: SavedItem = {
      ...rest,
      kind: draft.kind,
      title: draft.title.trim().replace(/\s+/g, ' '),
      startsAt,
      offsets: draft.offsets,
      updatedAt: stamp,
    };
    if (draft.place.trim()) saved.place = draft.place.trim();
    if (draft.note.trim()) saved.note = draft.note.trim();
    // An end time only holds while the start is the one it came with.
    const end = source?.startsAt === startsAt ? source.endsAt : moved ? undefined : endsAt;
    if (end) saved.endsAt = end;
    if (draft.kind === 'event') {
      saved.category = source?.category ?? category ?? toCategory(saved.title);
      const page = source?.url ?? url;
      if (page) saved.url = page;
      if (register) saved.registerUrl = register;
    }
    try {
      await putItem(saved);
      onSaved(saved);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <form className="screen form" ref={form} onSubmit={(e) => void submit(e)} noValidate>
      <header className="screenbar">
        <IconButton icon={XIcon} label={t.common.close} onClick={leave} />
        <h1>{item ? t.form.editTitle : t.form.addTitle}</h1>
      </header>

      <div className="scroll">
        {!item && <ImportPanel shared={shared} onFound={fillIn} />}

        {/* The person writes straight onto the card they are making. */}
        <NotchCard
          className="title-card"
          tone="mine"
          pill={
            startsAt || draft.date ? (
              <DatePill {...f.pill(startsAt ?? `${draft.date}T12:00:00+06:00`)} />
            ) : (
              <span className="pill pill-empty">
                <i>{t.form.pillEmpty}</i>
              </span>
            )
          }
        >
          <p className="card-when" aria-hidden>
            {draft.date && f.weekday(startsAt ?? `${draft.date}T12:00:00+06:00`)}
            <br />
            {startsAt && f.time(startsAt)}
          </p>
          <label htmlFor={titleId}>{t.form.title}</label>
          <TitleInput id={titleId} value={draft.title} hint={t.form.titleHint} bad={show('title')} onChange={(title) => set({ title })} />
          {show('title') && <Mistake id={`${titleId}-bad`}>{t.form.needTitle}</Mistake>}
        </NotchCard>

        <fieldset className="kinds">
          <legend>{t.form.type}</legend>
          {KINDS.map(({ kind, icon: Glyph }) => (
            <label key={kind}>
              <input type="radio" name="kind" value={kind} checked={draft.kind === kind} onChange={() => set({ kind })} />
              <span>
                <Glyph size={22} weight={draft.kind === kind ? 'fill' : 'regular'} aria-hidden />
                {t.kinds[kind]}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="when">
          <Picker
            name="date"
            label={t.form.date}
            value={draft.date}
            shown={draft.date ? f.shortDate(`${draft.date}T12:00:00+06:00`) : t.form.dateHint}
            icon={<CalendarBlankIcon size={22} aria-hidden />}
            min={item ? undefined : toInputs(new Date(now).toISOString()).date}
            bad={show('date') || show('past')}
            onChange={(date) => set({ date })}
          >
            {show('date') && t.form.needDate}
          </Picker>
          <Picker
            name="time"
            label={t.form.time}
            value={draft.time}
            shown={draft.time ? f.time(`2026-01-01T${draft.time}:00+06:00`) : t.form.timeHint}
            icon={<ClockIcon size={22} aria-hidden />}
            bad={show('time') || show('past')}
            onChange={(time) => set({ time: time.slice(0, 5) })}
          >
            {show('time') && t.form.needTime}
          </Picker>
          {show('past') && <Mistake id="when-bad">{t.form.past}</Mistake>}
        </div>

        <Field label={t.form.room} optional={t.form.optional}>
          {(id) => (
            <input
              id={id}
              type="text"
              lang={isBangla(draft.place) ? 'bn' : undefined}
              maxLength={120}
              placeholder={t.form.roomHint}
              autoComplete="off"
              enterKeyHint="next"
              value={draft.place}
              onChange={(e) => set({ place: e.target.value })}
            />
          )}
        </Field>

        {draft.kind === 'event' && (
          <Field label={t.form.register} optional={t.form.optional}>
            {(id) => (
              <>
                <input
                  id={id}
                  name="register"
                  type="url"
                  inputMode="url"
                  maxLength={600}
                  placeholder={t.form.registerHint}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-invalid={show('register') || undefined}
                  aria-describedby={show('register') ? 'register-bad' : undefined}
                  value={draft.register}
                  onChange={(e) => set({ register: e.target.value })}
                />
                {show('register') && <Mistake id="register-bad">{t.form.badRegister}</Mistake>}
              </>
            )}
          </Field>
        )}

        <Field label={t.form.note} optional={t.form.optional}>
          {(id) => (
            <textarea
              id={id}
              lang={isBangla(draft.note) ? 'bn' : undefined}
              rows={3}
              maxLength={2000}
              placeholder={t.form.noteHint}
              value={draft.note}
              onChange={(e) => set({ note: e.target.value })}
            />
          )}
        </Field>

        <RemindPanel kind={draft.kind} startsAt={startsAt} offsets={draft.offsets} onChange={(offsets) => set({ offsets })} />
      </div>

      <footer className="act">
        {failed && <Mistake id="save-bad">{t.form.saveFailed}</Mistake>}
        <Button type="submit" look="main" disabled={saving} wide>
          {saving ? t.form.saving : t.form.save}
        </Button>
      </footer>

      {leaving && (
        <Sheet
          title={t.form.discardTitle}
          onClose={() => setLeaving(false)}
          actions={
            <>
              <Button onClick={() => setLeaving(false)} wide autoFocus>
                {t.form.keep}
              </Button>
              <Button look="line" onClick={onClose} wide>
                {t.form.discard}
              </Button>
            </>
          }
        >
          <p>{t.form.discardBody}</p>
        </Sheet>
      )}
    </form>
  );
}

/** Black text with an icon, so pink and orange never have to mean "wrong". */
function Mistake({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p className="mistake" id={id} role="alert">
      <WarningCircleIcon size={20} weight="fill" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Grows with the text, so a long title is always fully visible while typing. */
function TitleInput({ id, value, hint, bad, onChange }: { id: string; value: string; hint: string; bad: boolean; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    // Newer web views size the box themselves with field-sizing.
    if (!el || CSS.supports('field-sizing', 'content')) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    document.fonts.addEventListener('loadingdone', fit);
    return () => document.fonts.removeEventListener('loadingdone', fit);
  }, []);
  return (
    <textarea
      ref={ref}
      id={id}
      name="title"
      className="title-input"
      lang={isBangla(value || hint) ? 'bn' : 'en'}
      data-long={value.length > 44 || undefined}
      rows={1}
      maxLength={MAX_TITLE}
      placeholder={hint}
      autoCapitalize="sentences"
      autoComplete="off"
      enterKeyHint="done"
      aria-invalid={bad || undefined}
      aria-describedby={bad ? `${id}-bad` : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        // A title is one line of text, so Enter closes the keyboard.
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function Field({ label, optional, children }: { label: string; optional: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} <small>({optional})</small>
      </label>
      {children(id)}
    </div>
  );
}

interface PickerProps {
  name: 'date' | 'time';
  label: string;
  value: string;
  shown: string;
  icon: ReactNode;
  min?: string | undefined;
  bad: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}

/**
 * The phone's own date or time picker, with our text on top. The native text follows the phone's
 * language, not the app's, so it stays invisible and only takes the tap.
 */
function Picker({ name, label, value, shown, icon, min, bad, onChange, children }: PickerProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="picker" data-empty={!value || undefined} data-bad={bad || undefined}>
        <span aria-hidden>{shown}</span>
        {icon}
        <input
          id={id}
          name={name}
          type={name}
          value={value}
          min={min}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? 'when-bad' : undefined}
          onChange={(e) => onChange(e.target.value)}
          onClick={(e) => {
            // Android opens its picker on tap. Desktop browsers need to be asked.
            if (Capacitor.isNativePlatform()) return;
            try {
              e.currentTarget.showPicker();
            } catch {
              // The field still works from the keyboard.
            }
          }}
        />
      </div>
      {children && <Mistake id={`${id}-bad`}>{children}</Mistake>}
    </div>
  );
}
