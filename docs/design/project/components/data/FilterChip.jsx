import React, { useState } from 'react';

export function FilterChip({
  label,
  active = false,
  mono = false,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <span
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: '22px',
        padding: '0 8px',
        borderRadius: 'var(--radius-md, 6px)',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        fontSize: mono ? '10px' : '10.5px',
        fontFamily: mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
        border: `1px solid ${active ? 'var(--color-accent-border-strong, rgba(59,155,255,.5))' : 'var(--color-border-default, #2a2f37)'}`,
        background: active ? 'var(--color-accent-soft, rgba(59,155,255,.12))' : 'transparent',
        color: active ? 'var(--color-accent, #3b9bff)' : (hovered ? 'var(--color-text-primary, #e7ebf2)' : 'var(--color-text-secondary, #9aa3b1)'),
        transition: 'color .1s, border-color .1s',
        ...extra,
      }}
    >
      {label}
    </span>
  );
}
