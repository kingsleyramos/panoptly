import React, { useState } from 'react';

function WinBtn({ glyph, danger, fontSize }) {
  const [hover, setHover] = useState(false);
  return (
    <span
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: '46px',
        alignSelf: 'stretch',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: (fontSize || 13) + 'px',
        cursor: 'pointer',
        color: hover && danger ? '#fff' : 'var(--color-text-secondary, #9aa3b1)',
        background: hover ? (danger ? '#C42B1C' : 'var(--color-btn-hover, #333a45)') : 'transparent',
      }}
    >
      {glyph}
    </span>
  );
}

export function WindowControls({
  platform = 'macOS',
  style: extra,
}) {
  if (platform === 'Windows') {
    return (
      <div style={{ display: 'flex', alignSelf: 'stretch', flexShrink: 0, ...extra }}>
        <WinBtn glyph="─" fontSize={14} />
        <WinBtn glyph="□" fontSize={11} />
        <WinBtn glyph="✕" fontSize={13} danger />
      </div>
    );
  }
  // macOS traffic lights
  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0, ...extra }}>
      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ff5f57' }} />
      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#febc2e' }} />
      <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#28c840' }} />
    </div>
  );
}
