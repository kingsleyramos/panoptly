import React, { useState } from 'react';
import { MinusIcon, WindowMaximizeIcon, CopyIcon, CloseIcon } from '../icons';

// In the app this ships as two exports in shell/topbar/WindowControls.tsx —
// WindowsControls({ isMaximized }) and MacTrafficLights(). Here a single
// component with a `platform` prop stands in for doc/gallery purposes.

function WinBtn({ icon, danger }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      className={danger ? 'window-controls__button window-controls__button--close' : 'window-controls__button'}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: '46px',
        alignSelf: 'stretch',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: 'none',
        cursor: 'pointer',
        color: hover && danger ? '#fff' : 'var(--color-text-secondary, #9aa3b1)',
        background: hover
          ? (danger ? '#C42B1C' : 'var(--color-btn-hover, #343b46)')
          : 'transparent',
      }}
    >
      {icon}
    </button>
  );
}

export function WindowControls({ platform = 'macOS', isMaximized = false, style: extra }) {
  if (platform === 'Windows') {
    // Minimize (MinusIcon 16) / Maximize|Restore (WindowMaximizeIcon 13,
    // swapped to CopyIcon 13 when maximized) / Close (CloseIcon 16, hovers red).
    return (
      <div className="window-controls" style={{ display: 'flex', alignSelf: 'stretch', flexShrink: 0, ...extra }}>
        <WinBtn icon={<MinusIcon size={16} />} title="Minimize" aria-label="Minimize" />
        <WinBtn
          icon={isMaximized ? <CopyIcon size={13} /> : <WindowMaximizeIcon size={13} />}
          title={isMaximized ? 'Restore' : 'Maximize'}
          aria-label={isMaximized ? 'Restore' : 'Maximize'}
        />
        <WinBtn icon={<CloseIcon size={16} />} title="Close" aria-label="Close" danger />
      </div>
    );
  }
  // macOS traffic lights — close / minimize / full screen (~12px dots, gap 8px)
  return (
    <div className="traffic-lights" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0, ...extra }}>
      <button className="traffic-lights__dot traffic-lights__dot--close" title="Close" aria-label="Close"
        style={{ width: '12px', height: '12px', borderRadius: '50%', border: 'none', background: '#ff5f57' }} />
      <button className="traffic-lights__dot traffic-lights__dot--min" title="Minimize" aria-label="Minimize"
        style={{ width: '12px', height: '12px', borderRadius: '50%', border: 'none', background: '#febc2e' }} />
      <button className="traffic-lights__dot traffic-lights__dot--max" title="Full screen" aria-label="Full screen"
        style={{ width: '12px', height: '12px', borderRadius: '50%', border: 'none', background: '#28c840' }} />
    </div>
  );
}
