import React from 'react';

export function Dropdown({
  width,
  align = 'left',
  children,
  style: extra,
}) {
  return (
    <div style={{
      position: 'absolute',
      top: 'calc(100% + 6px)',
      left: align === 'left' ? 0 : 'auto',
      right: align === 'right' ? 0 : 'auto',
      zIndex: 35,
      width: width ? (typeof width === 'number' ? width + 'px' : width) : 'auto',
      minWidth: '144px',
      background: 'var(--color-surface-chrome, #1b1e24)',
      border: '1px solid var(--color-border-default, #2a2f37)',
      borderRadius: 'var(--radius-2xl, 11px)',
      boxShadow: '0 12px 40px rgba(0,0,0,.4)',
      overflow: 'hidden',
      ...extra,
    }}>
      {children}
    </div>
  );
}
