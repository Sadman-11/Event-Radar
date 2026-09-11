import React from 'react';

interface KbdBadgeProps {
  children: React.ReactNode;
  className?: string;
}

export function KbdBadge({ children, className = '' }: KbdBadgeProps) {
  return (
    <kbd
      className={`inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-xs border border-border-default bg-subtle font-mono text-[10px] font-semibold text-text-muted select-none leading-none shadow-sm ${className}`}
    >
      {children}
    </kbd>
  );
}
