import React from 'react';

/** Returns a health color from a 0–100 utilization value: green < 60, amber 60–85, red > 85. */
export function meterColor(value) {
  if (value > 85) return '#ff5a52';
  if (value >= 60) return '#f3a52a';
  return '#33c46b';
}

export function ProgressMeter({
  label,
  value = 0,
  max = 100,
  display,
  color,
  height = 5,
  labelWidth = 32,
  style: extra,
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const barColor = color || meterColor(pct);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', ...extra }}>
      {label && (
        <span style={{ fontSize: '11px', color: 'var(--color-text-secondary, #9aa3b1)', width: labelWidth + 'px', flexShrink: 0 }}>
          {label}
        </span>
      )}
      <div style={{ flex: 1, height: height + 'px', borderRadius: '3px', background: 'var(--color-border-default, #2a2f37)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: pct + '%', background: barColor, borderRadius: '3px', transition: 'width .3s' }} />
      </div>
      <span style={{ fontSize: '11px', fontWeight: 700, fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', color: barColor, textAlign: 'right', flexShrink: 0 }}>
        {display != null ? display : Math.round(pct) + '%'}
      </span>
    </div>
  );
}
