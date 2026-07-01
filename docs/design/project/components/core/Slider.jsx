import React from 'react';

// Track+thumb only — Radix Slider primitive. The numeric readout is composed
// BY THE CALLER (Settings lays a SectionLabel + a mono value span beside/above it).
export function Slider({
  value = 0,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  'aria-label': ariaLabel,
  onValueChange,
  style: extra,
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onValueChange && onValueChange(Number(e.target.value))}
      style={{
        // 20px tall / 100% wide control; 4px track (--btn), --accent range fill,
        // 14px white thumb. Approximated here with accentColor + a gradient track.
        width: '100%',
        height: '20px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        accentColor: 'var(--color-accent, #3b9bff)',
        background: `linear-gradient(to right,
          var(--color-accent, #3b9bff) 0%,
          var(--color-accent, #3b9bff) ${pct}%,
          var(--color-btn-bg, #2a2f38) ${pct}%,
          var(--color-btn-bg, #2a2f38) 100%)`,
        borderRadius: '2px',
        WebkitAppearance: 'none',
        appearance: 'none',
        ...extra,
      }}
    />
  );
}

// Usage — the primitive is just the track+thumb; the caller supplies the label + readout:
//   <SectionLabel>CONCURRENCY</SectionLabel>
//   <span className="mono">{concurrency}</span>
//   <Slider value={concurrency} min={1} max={16} onValueChange={setConcurrency} aria-label="Launch concurrency" />
