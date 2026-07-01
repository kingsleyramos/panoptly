import React, { useState } from 'react';
import {
  ReloadIcon, SoloIcon, MuteIcon, UnmuteIcon, ParkIcon, CloseIcon,
  WarningIcon, LiveIcon, BlockedIcon,
} from '../icons'; // app's Lucide semantic icon registry (never Unicode)

// Browser-status → dot color (status-* design tokens). 'dead' and 'error' share
// the red treatment; idle has no glow.
const STATUS = {
  live:    { color: 'var(--status-live, #33c46b)',    glow: true  },
  loading: { color: 'var(--status-loading, #f3a52a)', glow: true  },
  idle:    { color: 'var(--status-idle, #7b8694)',    glow: false },
  dead:    { color: 'var(--status-dead, #ff5a52)',    glow: true  },
  error:   { color: 'var(--status-dead, #ff5a52)',    glow: true  },
  crashed: { color: 'var(--status-crashed, #cf5ce8)', glow: true  },
};

export function CellCard({
  nick,
  status = 'live',
  noUrl = false,
  geoCC,
  city,
  exitIp,
  domain,
  mobile = false,
  selected = false,
  muted = false,
  mirrorRole,          // 'leader' | 'sync'
  leak,                // 'loud' | 'quiet'
  realIp,
  progress,            // 0–100 when status === 'loading'
  crashMsg,
  onReload, onSolo, onToggleMute, onPark, onClose,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const cfg = STATUS[status] || STATUS.live;
  const leakLoud = leak === 'loud';
  // Border carries the state signal: accent when selected, red when leaking loud,
  // otherwise neutral for live/idle and status-tinted for loading/dead/crashed.
  const borderColor = selected
    ? 'var(--color-accent, #3b9bff)'
    : leakLoud
      ? 'var(--status-dead, #ff5a52)'
      : (status === 'live' || status === 'idle') ? 'var(--color-border-default, #2a2f37)' : cfg.color;

  const iconBtn = { display: 'inline-flex', alignItems: 'center', color: 'inherit', cursor: 'pointer', flexShrink: 0 };
  const stop = (fn) => (e) => { e.stopPropagation(); if (fn) fn(); };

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
        opacity: status === 'idle' && !noUrl ? 0.7 : 1,
        boxShadow: selected ? '0 0 0 1px rgba(59,155,255,.2)' : (hovered ? '0 4px 14px rgba(0,0,0,.3)' : 'none'),
        transition: 'box-shadow .12s, border-color .1s',
        ...extra,
      }}
    >
      {/* header (28px): status dot · mono nick · role pill · leak badge · action row */}
      <div style={{ height: '28px', flex: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px', background: 'var(--color-surface-cell, #1d2128)', borderBottom: '1px solid var(--color-border-subtle, #23272f)' }}>
        <span style={{ width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0, background: cfg.color, boxShadow: cfg.glow ? `0 0 7px ${cfg.color}` : 'none', animation: (status === 'live' || status === 'loading') ? 'pan-pulse 1.6s ease-in-out infinite' : 'none' }} />
        <span style={{ fontSize: '10.5px', fontWeight: 600, color: status === 'idle' ? 'var(--color-text-secondary, #9aa3b1)' : 'var(--color-text-primary, #e7ebf2)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', letterSpacing: '-.3px' }}>{nick}</span>

        {mirrorRole && (
          <span style={{ fontSize: '8px', fontWeight: mirrorRole === 'leader' ? 800 : 700, padding: '1px 5px', borderRadius: 'var(--radius-xs, 3px)', flexShrink: 0,
            background: mirrorRole === 'leader' ? 'var(--color-accent, #3b9bff)' : 'var(--color-accent-soft, rgba(59,155,255,.18))',
            color: mirrorRole === 'leader' ? '#fff' : 'var(--color-accent, #3b9bff)',
            border: mirrorRole === 'sync' ? '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))' : 'none' }}>
            {mirrorRole === 'leader' ? 'LEADER' : 'SYNC'}
          </span>
        )}

        {leak === 'loud' && (
          <span title="Proxy leak: exit IP equals your real IP. Traffic is not being masked." style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', fontSize: '8px', fontWeight: 700, padding: '1px 4px', borderRadius: 'var(--radius-xs, 3px)', flexShrink: 0, background: 'rgba(255,90,82,.15)', color: 'var(--status-dead, #ff5a52)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)' }}>
            <WarningIcon size={9} /> {realIp || 'real-ip'}
          </span>
        )}
        {leak === 'quiet' && (
          <span title="No proxy, or a proxy leak without enforcement — connecting via your real IP." style={{ fontSize: '8px', fontWeight: 600, flexShrink: 0, color: 'var(--status-loading, #f3a52a)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)' }}>
            {realIp || 'real-ip'}
          </span>
        )}

        {/* Lucide action row — live cells only (parked/placeholder omit it). */}
        {!noUrl && status !== 'crashed' && (
          <span style={{ display: 'flex', gap: '6px', color: 'var(--color-text-tertiary, #646d7a)', flexShrink: 0 }}>
            <span title="Reload" style={iconBtn} onClick={stop(onReload)}><ReloadIcon size={14} /></span>
            <span title="Solo view" style={iconBtn} onClick={stop(onSolo)}><SoloIcon size={14} /></span>
            <span title={muted ? 'Unmute' : 'Mute'} style={{ ...iconBtn, color: muted ? 'var(--status-loading, #f3a52a)' : 'inherit' }} onClick={stop(onToggleMute)}>{muted ? <MuteIcon size={14} /> : <UnmuteIcon size={14} />}</span>
            <span title="Park" style={iconBtn} onClick={stop(onPark)}><ParkIcon size={14} /></span>
            <span title="Close" style={iconBtn} onClick={stop(onClose)}><CloseIcon size={14} /></span>
          </span>
        )}
      </div>

      {/* page area — native-view placeholder / loading / error / crashed / idle / no-URL */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', background: 'var(--color-bg-app, #0e1014)', overflow: 'hidden' }}>
        {noUrl ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '5px', border: '1px dashed var(--color-border-default, #2a2f37)', margin: '8px', borderRadius: '5px' }}>
            <BlockedIcon size={18} />
            <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '.5px', color: 'var(--color-text-secondary, #9aa3b1)' }}>NO URL SET</div>
            <div style={{ fontSize: '9px', color: 'var(--color-text-tertiary, #646d7a)' }}>click URL to add one</div>
          </div>
        ) : status === 'loading' ? (
          <React.Fragment>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2.5px', overflow: 'hidden', background: 'var(--color-surface-hover, #23272f)' }}>
              <div style={{ position: 'absolute', top: 0, bottom: 0, width: '38%', background: 'var(--status-loading, #f3a52a)', animation: 'pan-shimmer 1.2s linear infinite' }} />
            </div>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <span style={{ width: '20px', height: '20px', borderRadius: '50%', border: '2px solid var(--color-surface-hover, #23272f)', borderTopColor: 'var(--status-loading, #f3a52a)', animation: 'pan-spin .85s linear infinite' }} />
              <span style={{ fontSize: '9px', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', color: 'var(--color-text-secondary, #9aa3b1)' }}>loading · {progress != null ? progress : 0}%</span>
            </div>
          </React.Fragment>
        ) : status === 'crashed' ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', textAlign: 'center' }}>
            <span style={{ color: 'var(--status-crashed, #cf5ce8)' }}><LiveIcon size={24} /></span>
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--color-text-primary, #e7ebf2)' }}>This cell crashed</div>
            <div style={{ fontSize: '9px', color: 'var(--color-text-tertiary, #646d7a)' }}>{crashMsg || 'CRASHED · auto-recovering'}</div>
          </div>
        ) : (status === 'dead' || status === 'error') ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '7px' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--status-dead, #ff5a52)' }}>Error</div>
            <span title="Reload" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: 'var(--color-accent, #3b9bff)', cursor: 'pointer', fontWeight: 600 }} onClick={stop(onReload)}><ReloadIcon size={12} /> Reload</span>
          </div>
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

      {/* footer (22px): country code · city · MUTE · exit IP · device (DSK/MOB) */}
      <div style={{ height: '22px', flex: 'none', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px', background: leakLoud ? 'rgba(255,90,82,.08)' : 'var(--color-surface-cell, #1d2128)', borderTop: '1px solid var(--color-border-subtle, #23272f)', fontFamily: 'var(--font-mono, "IBM Plex Mono", monospace)', fontSize: '10px' }}>
        <span style={{ fontWeight: 700, color: 'var(--color-text-primary, #e7ebf2)' }}>{geoCC}</span>
        <span style={{ color: 'var(--color-text-tertiary, #646d7a)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '64px' }}>{city}</span>
        <span style={{ flex: 1 }} />
        {muted && <span style={{ fontSize: '8px', fontWeight: 700, padding: '1px 4px', borderRadius: 'var(--radius-xs, 3px)', background: 'rgba(243,165,42,.15)', color: 'var(--status-loading, #f3a52a)' }}>MUTE</span>}
        <span style={{ color: selected ? 'var(--color-accent, #3b9bff)' : 'var(--color-text-secondary, #9aa3b1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '96px' }}>{exitIp || '—'}</span>
        <span title={mobile ? 'Mobile emulation' : 'Desktop'} style={{ fontSize: '8px', fontWeight: 700, padding: '1px 4px', borderRadius: 'var(--radius-xs, 3px)', background: 'var(--color-surface-hover, #23272f)', color: 'var(--color-text-tertiary, #646d7a)' }}>{mobile ? 'MOB' : 'DSK'}</span>
      </div>
    </div>
  );
}
