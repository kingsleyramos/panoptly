import React from 'react';

const TRACKING = { normal: '.5px', wide: '.7px' };

export function SectionLabel({
  children,
  tracking = 'normal',
  style: extra,
}) {
  return (
    <div style={{
      fontSize: 'var(--text-xs, 9.5px)',
      fontWeight: 700,
      letterSpacing: TRACKING[tracking] || TRACKING.normal,
      color: 'var(--color-text-tertiary, #646d7a)',
      textTransform: 'uppercase',
      ...extra,
    }}>
      {children}
    </div>
  );
}
