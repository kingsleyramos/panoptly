import React, { useState } from 'react';

export function Pill({
  label,
  value,
  icon,
  dotColor,
  dotPulse = false,
  active = false,
  caret = true,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        height: '30px',
        padding: '0 10px',
        borderRadius: 'var(--radius-lg, 7px)',
        border: `1px solid ${active ? 'var(--color-accent-border-strong, rgba(59,155,255,.5))' : 'var(--color-border-default, #2a2f37)'}`,
        background: active ? 'var(--color-accent-soft, rgba(59,155,255,.18))' : 'var(--color-btn-bg, #2a2f38)',
        cursor: 'pointer',
        flexShrink: 0,
        whiteSpace: 'nowrap',
        filter: hovered ? 'brightness(1.1)' : 'none',
        transition: 'filter .1s',
        ...extra,
      }}
    >
      {dotColor && (
        <span style={{
          width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0,
          background: dotColor,
          animation: dotPulse ? 'pan-pulse 1.6s ease-in-out infinite' : 'none',
        }} />
      )}
      {icon && <span style={{ fontSize: '12px', color: 'var(--color-text-tertiary, #626b78)' }}>{icon}</span>}
      {label && (
        <span style={{
          fontSize: '10px', fontWeight: 700, letterSpacing: '.3px',
          color: 'var(--color-text-tertiary, #626b78)',
        }}>{label}</span>
      )}
      {value && (
        <span style={{
          fontSize: '11.5px', fontWeight: 600,
          color: active ? 'var(--color-accent, #3b9bff)' : 'var(--color-text-secondary, #9aa3b1)',
        }}>{value}</span>
      )}
      {caret && <span style={{ fontSize: '9px', color: 'var(--color-text-tertiary, #626b78)' }}>▾</span>}
    </div>
  );
}
