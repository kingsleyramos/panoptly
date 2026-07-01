import React from 'react';

// Design name "StatusDot"; ships in code as `Dot` (ui/Dot.tsx). The raw primitive is
// color + size + pulse (solid circle, radius 50%). The status → color/glow mapping below
// is what callers apply — idle has NO glow; every other status carries a `0 0 <size>px`
// glow of its own color.
const COLORS = {
  live:    { dot: '#33c46b', glow: '#33c46b' },
  loading: { dot: '#f3a52a', glow: '#f3a52a' },
  idle:    { dot: '#7b8694', glow: null      },
  dead:    { dot: '#ff5a52', glow: '#ff5a52' },
  crashed: { dot: '#cf5ce8', glow: '#cf5ce8' },
};

// The shipped primitive: color + size + pulse.
export function Dot({ color = 'var(--dim, #9aa3b1)', size = 7, pulse = false, style: extra }) {
  return (
    <span style={{
      display: 'inline-block',
      width: size + 'px',
      height: size + 'px',
      borderRadius: '50%',
      flexShrink: 0,
      background: color,
      animation: pulse ? 'pan-pulse 1.6s ease-in-out infinite' : 'none',
      ...extra,
    }} />
  );
}

// The status wrapper: maps a lifecycle status to Dot color/glow (+ optional label).
export function StatusDot({
  status = 'idle',
  size = 7,
  label,
  pulse,
  style: extra,
}) {
  const cfg = COLORS[status] || COLORS.idle;
  const shouldPulse = pulse !== undefined ? pulse : (status === 'live' || status === 'loading');

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', ...extra }}>
      <span style={{
        width: size + 'px',
        height: size + 'px',
        borderRadius: '50%',
        flexShrink: 0,
        background: cfg.dot,
        boxShadow: cfg.glow ? `0 0 ${size}px ${cfg.glow}` : 'none',
        animation: shouldPulse ? 'pan-pulse 1.6s ease-in-out infinite' : 'none',
      }} />
      {label && (
        <span style={{
          fontSize: 'var(--text-sm, 11px)',
          color: 'var(--color-text-secondary, #9aa3b1)',
          fontFamily: 'inherit',
        }}>
          {label}
        </span>
      )}
    </span>
  );
}
