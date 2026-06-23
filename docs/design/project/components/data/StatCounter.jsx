import React from 'react';

export function StatCounter({
  color,
  count,
  label,
  style: extra,
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--color-text-secondary, #9aa3b1)', ...extra }}>
      {color && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0 }} />}
      <b style={{ color: 'var(--color-text-primary, #e7ebf2)', fontWeight: 600, fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)' }}>{count}</b>
      {label}
    </span>
  );
}
