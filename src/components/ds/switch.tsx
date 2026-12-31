'use client';

interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

/** A full-width row, so the whole line is the touch target. */
export function SwitchRow({ label, checked, onChange }: SwitchProps) {
  return (
    <label className="tear-x flex min-h-13 cursor-pointer items-center justify-between gap-4 font-semibold">
      {label}
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={`relative h-7 w-12 flex-none rounded-full transition-colors duration-150 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-violet ${checked ? 'bg-violet' : 'bg-track'}`}
      >
        <span className={`absolute top-[3px] left-[3px] size-[22px] rounded-full bg-white transition-transform duration-150 ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </label>
  );
}
