import React from 'react';

export function Spinner({
  size = 20,
  color = '#f3a52a',
  thickness = 2,
  style: extra,
}) {
  return (
    <span style={{
      display: 'inline-block',
      width: size + 'px',
      height: size + 'px',
      borderRadius: '50%',
      border: `${thickness}px solid var(--color-surface-hover, #23272f)`,
      borderTopColor: color,
      animation: 'pan-spin .85s linear infinite',
      ...extra,
    }} />
  );
}
