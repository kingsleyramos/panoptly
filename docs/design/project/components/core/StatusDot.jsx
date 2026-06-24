import React from 'react';

const COLORS = {
  live:    { dot: '#33c46b', glow: '#33c46b'  },
  loading: { dot: '#f3a52a', glow: '#f3a52a'  },
  idle:    { dot: '#7b8694', glow: null        },
  dead:    { dot: '#ff5a52', glow: '#ff5a52'  },
  crashed: { dot: '#cf5ce8', glow: '#cf5ce8'  },
};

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
