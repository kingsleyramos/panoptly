import React, { useState } from 'react';

const STATUS = {
  live:    { color: '#33c46b', glow: '#33c46b' },
  loading: { color: '#f3a52a', glow: '#f3a52a' },
  idle:    { color: '#7b8694', glow: null },
  dead:    { color: '#ff5a52', glow: '#ff5a52' },
  crashed: { color: '#cf5ce8', glow: '#cf5ce8' },
};

export function CellCard({
  nick,
  status = 'live',
  geoCC,
  city,
  exitIp,
  domain,
  selected = false,
  muted = false,
  badge,          // { label, variant: 'leader'|'sync' }
  progress,       // number 0–100 when status === 'loading'
  onClick,
  onSolo,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const cfg = STATUS[status] || STATUS.live;
  const borderColor = selected
    ? 'var(--color-accent, #3b9bff)'
    : (status === 'live' || status === 'idle') ? 'var(--color-border-default, #2a2f37)' : cfg.color;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        background: 'var(--color-surface-cell, #1d2128)',
        border: `1.5px solid ${borderColor}`,
        borderRadius: 'var(--radius-xl, 9px)',
        overflow: 'hidden',
        cursor: 'pointer',
        opacity: status === 'idle' ? 0.7 : 1,
        boxShadow: selected ? '0 0 0 1px rgba(59,155,255,.2)' : (hovered ? '0 4px 14px rgba(0,0,0,.3)' : 'none'),
        transition: 'box-shadow .12s, border-color .1s',
        ...extra,
      }}
    >
      {/* header */}
      <div style={{ height: '28px', flex: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px', background: 'var(--color-surface-cell, #1d2128)', borderBottom: '1px solid var(--color-border-subtle, #23272f)' }}>
        <span style={{ width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0, background: cfg.color, boxShadow: cfg.glow ? `0 0 7px ${cfg.glow}` : 'none', animation: (status === 'live' || status === 'loading') ? 'pan-pulse 1.6s ease-in-out infinite' : 'none' }} />
        <span style={{ fontSize: '10.5px', fontWeight: 600, color: status === 'idle' ? 'var(--color-text-secondary, #9aa3b1)' : 'var(--color-text-primary, #e7ebf2)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-.3px' }}>{nick}</span>
        {badge && (
          <span style={{ fontSize: '8px', fontWeight: badge.variant === 'leader' ? 800 : 700, padding: '1px 5px', borderRadius: 'var(--radius-xs, 3px)', flexShrink: 0,
            background: badge.variant === 'leader' ? 'var(--color-accent, #3b9bff)' : 'var(--color-accent-soft, rgba(59,155,255,.18))',
            color: badge.variant === 'leader' ? '#fff' : 'var(--color-accent, #3b9bff)',
            border: badge.variant === 'sync' ? '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))' : 'none' }}>{badge.label}</span>
        )}
        <span style={{ display: 'flex', gap: '5px', color: 'var(--color-text-tertiary, #646d7a)', fontSize: '11px', flexShrink: 0 }}>
          <span title="Reload">↻</span>
          <span onClick={(e) => { e.stopPropagation(); if (onSolo) onSolo(); }} title="Solo view">⤢</span>
          <span title={muted ? 'Unmute' : 'Mute'} style={{ color: muted ? '#f3a52a' : 'inherit' }}>{muted ? '🔇' : '🔊'}</span>
          <span title="Park">⏸</span>
          <span title="Close">✕</span>
        </span>
      </div>

      {/* page area */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', background: 'var(--color-bg-app, #0e1014)', overflow: 'hidden' }}>
        {status === 'loading' ? (
          <React.Fragment>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2.5px', overflow: 'hidden', background: 'var(--color-surface-hover, #23272f)' }}>
              <div style={{ position: 'absolute', top: 0, bottom: 0, width: '38%', background: '#f3a52a', animation: 'pan-shimmer 1.2s linear infinite' }} />
            </div>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <span style={{ width: '20px', height: '20px', borderRadius: '50%', border: '2px solid var(--color-surface-hover, #23272f)', borderTopColor: '#f3a52a', animation: 'pan-spin .85s linear infinite' }} />
              <span style={{ fontSize: '9px', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', color: 'var(--color-text-secondary, #9aa3b1)' }}>loading · {progress != null ? progress : 0}%</span>
            </div>
          </React.Fragment>
        ) : status === 'idle' ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
            <span style={{ fontSize: '9.5px', color: 'var(--color-text-tertiary, #646d7a)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)' }}>idle · no session</span>
            <span style={{ fontSize: '9px', color: 'var(--color-text-tertiary, #646d7a)', opacity: 0.7 }}>click to launch</span>
          </div>
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '8px', gap: '6px' }}>
            <div style={{ flex: 1, borderRadius: '4px', border: '1px solid var(--color-surface-hover, #23272f)', background: 'repeating-linear-gradient(135deg,#23272f,#23272f 5px,transparent 5px,transparent 11px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {domain && <span style={{ fontSize: '8px', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', color: 'var(--color-text-tertiary, #646d7a)' }}>{domain}</span>}
            </div>
            <div style={{ height: '5px', width: '78%', borderRadius: '3px', background: 'var(--color-surface-hover, #23272f)', flexShrink: 0 }} />
            <div style={{ height: '5px', width: '60%', borderRadius: '3px', background: 'var(--color-surface-hover, #23272f)', flexShrink: 0 }} />
          </div>
        )}
      </div>

      {/* footer */}
      <div style={{ height: '22px', flex: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px', background: 'var(--color-surface-cell, #1d2128)', borderTop: '1px solid var(--color-border-subtle, #23272f)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', fontSize: '10px' }}>
        <span style={{ fontWeight: 700, color: 'var(--color-text-primary, #e7ebf2)' }}>{geoCC}</span>
        <span style={{ color: 'var(--color-text-tertiary, #646d7a)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '70px' }}>{city}</span>
        <span style={{ flex: 1 }} />
        {muted && <span style={{ fontSize: '8px', fontWeight: 700, padding: '1px 4px', borderRadius: 'var(--radius-xs, 3px)', background: 'rgba(243,165,42,.15)', color: '#f3a52a' }}>MUTE</span>}
        <span style={{ color: selected ? 'var(--color-accent, #3b9bff)' : 'var(--color-text-secondary, #9aa3b1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '110px' }}>{exitIp || '—'}</span>
      </div>
    </div>
  );
}
