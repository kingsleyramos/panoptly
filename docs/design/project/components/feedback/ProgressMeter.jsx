import React from 'react';

/** Returns a health color from a 0–100 utilization value: green < 60, amber 60–85, red ≥ 85. */
export function meterColor(pct) {
  if (pct < 60) return 'var(--color-status-live, #33c46b)';
  if (pct < 85) return 'var(--color-status-loading, #f3a52a)';
  return 'var(--color-status-dead, #ff5a52)';
}

export function ProgressMeter({
  value,
  display,
  label,
  color,
  novisual,
  style: extra,
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const barColor = color || meterColor(pct);
  const nv = novisual ? '' : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, ...extra }}>
      {(label != null || display != null) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
          {label != null && (
            <span style={{ fontSize: '11px', color: 'var(--color-text-secondary, #9aa3b1)' }}>
              {label}
            </span>
          )}
          {display != null && (
            <span data-novisual={nv} style={{
              fontSize: '11px',
              color: 'var(--color-text-primary, #e7ebf2)',
              fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {display}
            </span>
          )}
        </div>
      )}
      <div style={{ height: '3px', borderRadius: 'var(--radius-pill, 999px)', background: 'var(--color-btn-bg, #23272f)', overflow: 'hidden' }}>
        <div data-novisual={nv} style={{ height: '100%', width: pct + '%', background: barColor, borderRadius: 'var(--radius-pill, 999px)', transition: 'width .2s ease' }} />
      </div>
    </div>
  );
}
