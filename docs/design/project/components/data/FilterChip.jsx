import React, { useState } from 'react';

// A small rounded chip — filter facets, search-example shortcuts, and "searches
// across" field hints. Renders as a <button> when clickable, else an inert <span>.
export function FilterChip({
  label,
  active = false,
  muted = false,
  mono = false,
  title,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const clickable = !!onClick;
  const Tag = clickable ? 'button' : 'span';

  const border = active
    ? 'var(--color-accent-border-strong, rgba(59,155,255,.5))'
    : muted
      ? 'var(--color-border-strong, #333a44)'
      : 'var(--color-border-default, #2a2f37)';
  const bg = active
    ? 'var(--color-accent-soft, rgba(59,155,255,.12))'
    : muted
      ? 'transparent'
      : (clickable && hovered ? 'var(--color-btn-hover, #343b46)' : 'var(--color-btn-bg, #2a2f38)');
  const color = active
    ? 'var(--color-accent, #3b9bff)'
    : muted
      ? 'var(--color-text-tertiary, #646d7a)'
      : (clickable && hovered ? 'var(--color-text-primary, #e7ebf2)' : 'var(--color-text-secondary, #9aa3b1)');

  return (
    <Tag
      type={clickable ? 'button' : undefined}
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        height: '24px',
        padding: '0 10px',
        borderRadius: 'var(--radius-full, 999px)',
        cursor: clickable ? 'pointer' : 'default',
        whiteSpace: 'nowrap',
        fontSize: mono ? '11px' : '11.5px',
        fontWeight: 500,
        fontFamily: mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
        border: `1px solid ${border}`,
        background: bg,
        color,
        transition: 'color .1s, border-color .1s, background .1s',
        ...extra,
      }}
    >
      {label}
    </Tag>
  );
}
