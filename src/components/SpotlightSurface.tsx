import React from 'react';

type SpotlightTone = 'emerald' | 'amber' | 'neutral';

export function trackSpotlight(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  e.currentTarget.style.setProperty('--spot-x', `${x}px`);
  e.currentTarget.style.setProperty('--spot-y', `${y}px`);
}

interface SpotlightSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  tone?: SpotlightTone;
  children: React.ReactNode;
}

export const SpotlightSurface: React.FC<SpotlightSurfaceProps> = ({
  as = 'div',
  tone = 'emerald',
  className = '',
  onMouseMove,
  children,
  ...rest
}) => {
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    trackSpotlight(e);
    onMouseMove?.(e);
  };

  const toneClass =
    tone === 'amber'
      ? 'spotlight-surface-amber'
      : tone === 'neutral'
        ? 'spotlight-surface-neutral'
        : 'spotlight-surface';

  const Tag = as;
  return (
    <Tag
      onMouseMove={handleMouseMove}
      className={`relative ${toneClass} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
};
