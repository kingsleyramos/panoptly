import React from 'react';

// Keyboard affordance: a small kbd glyph box + a short label describing what the
// key does. Search-dropdown footer, contextual help strips.
export function KeyHint({
  keyLabel,
  description,
  style: extra,
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: 'var(--color-text-tertiary, #646d7a)', ...extra }}>
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: '16px',
        height: '16px',
        padding: '0 4px',
        fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)',
        fontSize: '10px',
        fontWeight: 600,
        lineHeight: 1,
        borderRadius: 'var(--radius-sm, 4px)',
        border: '1px solid var(--color-border-default, #2a2f37)',
        background: 'var(--color-btn-bg, #2a2f38)',
        color: 'var(--color-text-secondary, #9aa3b1)',
      }}>{keyLabel}</span>
      {description}
    </span>
  );
}
