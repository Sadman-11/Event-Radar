import type { ComponentProps, ReactNode } from 'react';
import { WarningCircleIcon } from './icons';

const control =
  'w-full rounded-field border-[1.5px] border-line bg-paper px-4 text-[16px] text-ink placeholder:text-muted focus:border-ink focus:outline-none aria-invalid:border-ink';

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children?: ReactNode;
}

export function Field({ id, label, hint, error, children, ...input }: FieldProps & Omit<ComponentProps<'input'>, 'id'>) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="font-bold">{label}</label>
      {children ?? <input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={`${control} h-13`} {...input} />}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-2 font-semibold">
          <WarningCircleIcon size={20} weight="fill" className="mt-0.5 flex-none" aria-hidden />
          {error}
        </p>
      ) : (
        hint && <p id={`${id}-hint`} className="text-[14px] text-muted">{hint}</p>
      )}
    </div>
  );
}

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select className={`${control} h-13 ${className}`} {...props} />;
}

export function TextArea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea className={`${control} min-h-30 py-3.5 leading-normal ${className}`} {...props} />;
}
