import React from 'react';

export function Spinner({
  size = 14,
  color = 'var(--color-accent, #3b9bff)',
  thickness = 2,
  style: extra,
}) {
  return (
    <span style={{
      display: 'inline-block',
      flex: 'none',
      width: size + 'px',
      height: size + 'px',
      borderRadius: '50%',
      border: `${thickness}px solid color-mix(in srgb, var(--color-text-primary, #e7ebf2) 16%, transparent)`,
      borderTopColor: color,
      animation: 'pan-spin .6s linear infinite',
      ...extra,
    }} />
  );
}
