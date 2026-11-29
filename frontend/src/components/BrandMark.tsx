interface BrandMarkProps {
  size?: number;
  theme?: 'light' | 'dark';
  className?: string;
}

/** The GFG Draw emblem, shared by the editor, dashboard and login page. */
export function BrandMark({ size = 24, theme = 'light', className }: BrandMarkProps) {
  const accent = theme === 'dark' ? '#10B981' : '#059669';
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <polygon
        points="14,2 25,8.5 25,21.5 14,28 3,21.5 3,8.5"
        fill={theme === 'dark' ? '#161B22' : '#F4F4F5'}
        stroke={accent}
        strokeWidth="1.8"
      />
      <line x1="14" y1="5" x2="14" y2="25" stroke={accent} strokeWidth="1.2" strokeDasharray="3 2" />
      <line x1="5" y1="15" x2="23" y2="15" stroke={accent} strokeWidth="1.2" strokeDasharray="3 2" />
      <circle cx="14" cy="15" r="3" fill={accent} />
    </svg>
  );
}

export default BrandMark;
