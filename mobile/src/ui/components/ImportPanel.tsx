import { useEffect, useId, useRef, useState } from 'react';
import { importEvent, type Found, type ImportResult } from '../../import';
import { useLanguage } from '../i18n';
import { CheckCircleIcon, WarningCircleIcon } from '../icons';
import { Button, Notice } from './basics';

interface Props {
  /** Text another app sent. It is read at once, because sharing it was the request. */
  shared: string | undefined;
  onFound: (found: Found) => void;
}

/** Paste a link or a post, and the form below fills itself in. Nothing is saved from here. */
export function ImportPanel({ shared, onFound }: Props) {
  const { t, locale } = useLanguage();
  const [text, setText] = useState(shared ?? '');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const run = useRef(0);
  const id = useId();

  const read = async (input: string) => {
    if (!input.trim()) return;
    const mine = ++run.current;
    setBusy(true);
    setResult(null);
    const next = await importEvent(input, Date.now());
    // Something newer was pasted, or the form was closed.
    if (mine !== run.current) return;
    setBusy(false);
    setResult(next);
    if (next.ok) onFound(next.found);
  };

  const readShared = useRef(() => void (shared && read(shared)));
  useEffect(() => {
    readShared.current();
    return () => void run.current++;
  }, []);

  let message = null;
  if (result?.ok) {
    const parts = result.missing.map((part) => t.import.parts[part]);
    const list = new Intl.ListFormat(locale === 'bn' ? 'bn-BD' : 'en-GB').format(parts);
    message = (
      <Notice icon={CheckCircleIcon} title={result.found.cancelled ? t.import.cancelled : t.import.done}>
        {parts.length > 0 && t.import.missing(list)}
      </Notice>
    );
  } else if (result) message = <Notice icon={WarningCircleIcon}>{t.import[result.reason]}</Notice>;

  return (
    <section className="panel import" aria-busy={busy}>
      <label htmlFor={id}>{t.import.label}</label>
      <textarea
        id={id}
        rows={2}
        maxLength={20_000}
        placeholder={t.import.hint}
        autoComplete="off"
        autoCapitalize="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={(e) => {
          // Pasting into the empty box is the whole job, so do not make people press a button too.
          const pasted = e.clipboardData.getData('text');
          if (!text.trim() && pasted.trim()) void read(pasted);
        }}
      />
      <Button onClick={() => void read(text)} disabled={busy || !text.trim()} wide>
        {busy ? t.import.busy : t.import.button}
      </Button>
      {message}
    </section>
  );
}
