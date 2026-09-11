import React from 'react';

interface MetadataChipProps {
  children: React.ReactNode;
  icon?: React.ReactNode;
  active?: boolean;
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
  onClick?: () => void;
}

export function MetadataChip({
  children,
  icon,
  active = false,
  variant = 'default',
  className = '',
  onClick,
}: MetadataChipProps) {
  const variantStyles = {
    default: active
      ? 'border-accent text-accent bg-accent/10 dark:bg-accent/20 font-bold'
      : 'border-border-default text-text-primary bg-surface hover:border-accent hover:text-accent font-semibold',
    accent: 'border-blue-500 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 font-semibold',
    success: 'border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 font-semibold',
    warning: 'border-amber-500 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 font-semibold',
    danger: 'border-rose-500 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 font-semibold',
  };

  const Component = onClick ? 'button' : 'span';

  return (
    <Component
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border font-mono text-xs leading-[16px] tracking-wide transition-colors ${variantStyles[variant]} ${
        onClick ? 'cursor-pointer select-none active:translate-y-[0.5px]' : ''
      } ${className}`}
    >
      {icon && <span className="flex-shrink-0 text-[10px]">{icon}</span>}
      <span>{children}</span>
    </Component>
  );
}
