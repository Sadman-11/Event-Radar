import React from 'react';

interface TagPillProps {
  name: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

export function TagPill({ name, active = false, onClick, className = '' }: TagPillProps) {
  const Component = onClick ? 'button' : 'span';

  return (
    <Component
      onClick={onClick}
      className={`inline-flex items-center px-1.5 py-0.5 rounded-sm border text-[11px] font-mono font-medium leading-[14px] transition-colors ${
        active
          ? 'border-accent bg-accent text-white'
          : 'border-border-muted bg-surface text-text-muted hover:border-border-default hover:text-text-secondary'
      } ${onClick ? 'cursor-pointer select-none active:translate-y-[0.5px]' : ''} ${className}`}
    >
      #{name}
    </Component>
  );
}
