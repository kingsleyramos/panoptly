import React from 'react';

const STATUS = {
  live:    { background: '#33c46b',               color: '#fff' },
  loading: { background: 'rgba(243,165,42,.15)',   color: '#f3a52a', border: '1px solid rgba(243,165,42,.3)' },
  idle:    { background: 'rgba(123,134,148,.15)',  color: '#7b8694', border: '1px solid rgba(123,134,148,.3)' },
  dead:    { background: '#ff5a52',               color: '#fff' },
  crashed: { background: 'rgba(207,92,232,.15)',  color: '#cf5ce8', border: '1px solid rgba(207,92,232,.3)' },
};

const VARIANT = {
  leader:       { background: 'var(--color-accent, #3b9bff)',                              color: '#fff' },
  sync:         { background: 'var(--color-accent-soft, rgba(59,155,255,.18))',            color: 'var(--color-accent, #3b9bff)', border: '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))' },
  mute:         { background: 'rgba(243,165,42,.15)',                                      color: '#f3a52a' },
  warn:         { background: '#ff5a52',                                                   color: '#fff' },
  'accent-soft':{ background: 'var(--color-accent-soft, rgba(59,155,255,.18))',            color: 'var(--color-accent, #3b9bff)' },
  neutral:      { background: 'var(--color-canvas, #0f1217)',                              color: 'var(--color-text-secondary, #9aa3b1)', border: '1px solid var(--color-border-default, #2a2f37)' },
};

const SIZE_FS  = { sm: '8px',   md: '8.5px', lg: '10px' };
const SIZE_PAD = { sm: '1px 4px', md: '1px 5px', lg: '2px 7px' };

export function Badge({
  status,
  variant,
  size = 'md',
  pulse = false,
  children,
  style: extra,
}) {
  const vs = status
    ? (STATUS[status]  || STATUS.idle)
    : (VARIANT[variant] || VARIANT.neutral);

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '3px',
      fontSize: SIZE_FS[size]  || SIZE_FS.md,
      fontWeight: 700,
      padding: SIZE_PAD[size] || SIZE_PAD.md,
      borderRadius: 'var(--radius-xs, 3px)',
      fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)',
      letterSpacing: 'var(--tracking-badge, .3px)',
      whiteSpace: 'nowrap',
      animation: pulse ? 'pan-pulse 2s ease-in-out infinite' : 'none',
      ...vs,
      ...extra,
    }}>
      {children}
    </span>
  );
}
