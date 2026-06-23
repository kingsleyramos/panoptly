import React from 'react';

export function Toggle({
  checked = false,
  onChange,
  style: extra,
}) {
  return (
    <span
      onClick={() => onChange && onChange(!checked)}
      style={{
        width: '44px',
        height: '24px',
        borderRadius: '13px',
        background: checked ? 'var(--color-accent, #3b9bff)' : 'var(--color-btn-bg, #2a2f38)',
        position: 'relative',
        cursor: 'pointer',
        flexShrink: 0,
        display: 'inline-block',
        transition: 'background .15s',
        ...extra,
      }}
    >
      <span style={{
        position: 'absolute',
        top: '2px',
        left: checked ? '22px' : '2px',
        width: '20px',
        height: '20px',
        borderRadius: '50%',
        background: '#fff',
        boxShadow: '0 1px 3px rgba(0,0,0,.3)',
        transition: 'left .15s',
      }} />
    </span>
  );
}
