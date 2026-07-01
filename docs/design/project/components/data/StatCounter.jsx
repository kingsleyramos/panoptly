import React from 'react';

// One entry in the view-bar status legend: a colored (optionally pulsing) dot or
// a leading Lucide icon, a mono count, and a label.
export function StatCounter({
  color,
  icon,
  pulse = false,
  count,
  label,
  style: extra,
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--color-text-secondary, #9aa3b1)', ...extra }}>
      {icon
        ? <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--color-text-tertiary, #646d7a)', flexShrink: 0 }}>{icon}</span>
        : color && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: color, flexShrink: 0, animation: pulse ? 'pan-pulse 1.6s ease-in-out infinite' : 'none' }} />}
      <b style={{ color: 'var(--color-text-primary, #e7ebf2)', fontWeight: 600, fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)' }}>{count}</b>
      {label}
    </span>
  );
}
