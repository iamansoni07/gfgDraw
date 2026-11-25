import React from 'react';

type Side = 'top' | 'bottom' | 'right' | 'left';

interface TooltipProps {
  label: React.ReactNode;
  shortcut?: string;
  side?: Side;
  className?: string;
  children: React.ReactNode;
}

const sideClass: Record<Side, string> = {
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2.5',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2.5',
};

/**
 * Lightweight CSS-only tooltip. Appears on hover / keyboard focus of the
 * wrapped control after a short delay. Purely presentational.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  label,
  shortcut,
  side = 'bottom',
  className = '',
  children,
}) => (
  <span className={`relative inline-flex group/tip ${className}`}>
    {children}
    <span
      role="tooltip"
      className={`ui-tooltip absolute ${sideClass[side]} opacity-0 invisible transition-opacity duration-100 group-hover/tip:opacity-100 group-hover/tip:visible group-hover/tip:delay-300 group-focus-within/tip:opacity-100 group-focus-within/tip:visible`}
    >
      <span>{label}</span>
      {shortcut && <kbd className="ui-kbd">{shortcut}</kbd>}
    </span>
  </span>
);

export default Tooltip;
