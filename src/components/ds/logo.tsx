export function LogoMark({ className = 'size-8.5', mono = false }: { className?: string; mono?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        fill={mono ? 'currentColor' : 'var(--color-violet)'}
        d="M16 4h12a6 6 0 0 1 6 6v2a18 18 0 0 0 18 18h2a6 6 0 0 1 6 6v8a16 16 0 0 1-16 16H16A16 16 0 0 1 0 44V20A16 16 0 0 1 16 4Z"
      />
      <circle cx="51" cy="13" r="12" fill={mono ? 'currentColor' : 'var(--color-yellow)'} />
    </svg>
  );
}

export function Logo({ mono = false, className = '' }: { mono?: boolean; className?: string }) {
  return (
    <span lang="en" className={`inline-flex items-center gap-2.5 font-display text-[20px] leading-none font-extrabold tracking-[-0.045em] whitespace-nowrap md:text-[23px] ${className}`}>
      <LogoMark mono={mono} className="size-7.5 flex-none md:size-8.5" />
      Event Radar
    </span>
  );
}
