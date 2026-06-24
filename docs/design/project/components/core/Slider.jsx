import React from 'react';

export function Slider({
  value = 0,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  display,
  valueWidth = 42,
  style: extra,
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', ...extra }}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange && onChange(Number(e.target.value))}
        style={{ flex: 1, accentColor: 'var(--color-accent, #3b9bff)', cursor: 'pointer' }}
      />
      <span style={{
        fontSize: '12px',
        fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)',
        color: 'var(--color-text-primary, #e7ebf2)',
        minWidth: valueWidth + 'px',
        textAlign: 'right',
        flexShrink: 0,
      }}>
        {display != null ? display : value}
      </span>
    </div>
  );
}
