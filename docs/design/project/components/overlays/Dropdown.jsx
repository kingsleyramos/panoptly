import React from 'react';

/**
 * Illustrative panel surface for the design card — the shared look of the
 * Menu / Select / Popover primitives (panel bg, 1px border, ~10–12 radius,
 * dropdown shadow). The real primitives portal + collision-flip via Radix.
 */
export function Dropdown({
  width,
  align = 'start',
  children,
  style: extra,
}) {
  return (
    <div style={{
      position: 'absolute',
      top: 'calc(100% + 6px)',
      left: align === 'end' ? 'auto' : 0,
      right: align === 'end' ? 0 : 'auto',
      zIndex: 60,
      width: width ? (typeof width === 'number' ? width + 'px' : width) : 'auto',
      minWidth: '184px',
      background: 'var(--color-surface-panel, #181b20)',
      border: '1px solid var(--color-border-default, #2a2f37)',
      borderRadius: 'var(--radius-2xl, 10px)',
      boxShadow: '0 12px 40px rgba(0,0,0,.4)',
      overflow: 'hidden',
      ...extra,
    }}>
      {children}
    </div>
  );
}
