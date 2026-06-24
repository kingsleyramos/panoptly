import React from 'react';

export function Checkbox({
  checked = false,
  onChange,
  size = 16,
  style: extra,
}) {
  return (
    <span
      onClick={() => onChange && onChange(!checked)}
      style={{
        width: size + 'px',
        height: size + 'px',
        borderRadius: 'var(--radius-sm, 4px)',
        border: `1.5px solid ${checked ? 'var(--color-accent, #3b9bff)' : 'var(--color-text-tertiary, #626b78)'}`,
        background: checked ? 'var(--color-accent, #3b9bff)' : 'transparent',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: 'pointer',
        color: '#fff',
        fontSize: Math.round(size * 0.62) + 'px',
        fontWeight: 800,
        lineHeight: 1,
        transition: 'background .1s, border-color .1s',
        ...extra,
      }}
    >
      {checked ? '✓' : ''}
    </span>
  );
}
