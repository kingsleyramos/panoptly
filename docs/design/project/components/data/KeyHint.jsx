import React from 'react';

export function KeyHint({
  keyLabel,
  description,
  style: extra,
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '10px', color: 'var(--color-text-tertiary, #626b78)', ...extra }}>
      <span style={{
        fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)',
        fontSize: '9px',
        fontWeight: 700,
        padding: '1px 5px',
        borderRadius: 'var(--radius-sm, 4px)',
        border: '1px solid var(--color-border-default, #2a2f37)',
        color: 'var(--color-text-secondary, #9aa3b1)',
        lineHeight: 1.4,
      }}>{keyLabel}</span>
      {description}
    </span>
  );
}
