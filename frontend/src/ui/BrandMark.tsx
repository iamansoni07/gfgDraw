import React from 'react';

/** Brand mark: rounded tile with a precision node glyph. */
export const BrandMark: React.FC<{ size?: number }> = ({ size = 26 }) => {
  const gradId = `gfg-mark-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" className="flex-shrink-0">
    <defs>
      <linearGradient id={gradId} x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#3dbd79" />
        <stop offset="1" stopColor="#0d6e41" />
      </linearGradient>
    </defs>
    <rect x="0.5" y="0.5" width="27" height="27" rx="8" fill={`url(#${gradId})`} />
    <rect x="0.5" y="0.5" width="27" height="27" rx="8" stroke="rgba(255,255,255,0.18)" />
    <path d="M8 19.5 L14 8.5 L20 19.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.95" />
    <circle cx="14" cy="8.5" r="2.4" fill="#fff" />
    <circle cx="8" cy="19.5" r="2.4" fill="#fff" />
    <circle cx="20" cy="19.5" r="2.4" fill="#fff" />
  </svg>
);
};

export default BrandMark;
