import Link from 'next/link';
import type { ComponentProps } from 'react';

const base =
  'inline-flex items-center justify-center gap-2 rounded-full text-[16px] leading-none font-bold whitespace-nowrap transition-transform duration-150 active:scale-[0.97] disabled:pointer-events-none aria-disabled:pointer-events-none';

const variants = {
  primary: 'bg-ink text-on-ink disabled:bg-track disabled:text-ink',
  brand: 'bg-violet text-white disabled:bg-track disabled:text-ink',
  paper: 'bg-paper text-ink',
  line: 'border-[1.5px] border-ink text-ink',
  /** An outline on a coloured card, where text is always black. */
  onCard: 'border-[1.5px] border-coal text-coal',
} as const;

const sizes = { md: 'h-12 px-5.5', sm: 'h-11 px-5', lg: 'h-13.5 px-7' } as const;

interface Look {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}

export function buttonClass({ variant = 'primary', size = 'md' }: Look = {}, extra = ''): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({ variant, size, className = '', type = 'button', ...props }: Look & ComponentProps<'button'>) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

export function ButtonLink({ variant, size, className = '', ...props }: Look & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}

export function chipClass(on: boolean): string {
  return `inline-flex h-11 items-center gap-2 rounded-full px-4.5 text-[16px] font-semibold whitespace-nowrap ${on ? 'bg-ink text-on-ink' : 'bg-paper text-ink'}`;
}
