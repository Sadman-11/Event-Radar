import type { CSSProperties, ReactNode } from 'react';
import type { CategoryKey } from '@/lib/events/types';

interface NotchCardProps {
  /** Colour always means category. `brand` is violet. */
  color: CategoryKey | 'brand';
  corner?: 'left' | 'right';
  pill: ReactNode;
  /** The colour directly behind the card. Defaults to the page background. */
  cut?: string;
  as?: 'article' | 'div' | 'section';
  className?: string;
  children: ReactNode;
}

/** The brand shape: a flat coloured card with a corner cut out and a date sitting in the cut. */
export function NotchCard({ color, corner = 'left', pill, cut, as: Tag = 'div', className = '', children }: NotchCardProps) {
  return (
    <Tag
      data-cat={color}
      data-corner={corner}
      className={`notch ${color === 'brand' ? 'on-violet text-white' : 'text-coal'} ${className}`}
      style={cut ? ({ '--cut': cut } as CSSProperties) : undefined}
    >
      <div className="cut">{pill}</div>
      {children}
    </Tag>
  );
}
