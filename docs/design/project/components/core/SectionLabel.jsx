import React from 'react';

// Structural micro-heading — renders <span class="section-label">.
// Tracking is a fixed 0.5px (no tracking prop).
export function SectionLabel({ children, style: extra }) {
  return (
    <span
      className="section-label"
      style={{
        fontSize: '9.5px',
        lineHeight: 1,
        fontWeight: 700,
        letterSpacing: '0.5px',
        color: 'var(--color-text-tertiary, #646d7a)',
        textTransform: 'uppercase',
        ...extra,
      }}
    >
      {children}
    </span>
  );
}
