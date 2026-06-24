import React, { useState } from 'react';

const VARIANTS = {
  primary: {
    border: '1px solid var(--color-accent, #3b9bff)',
    background: 'var(--color-accent, #3b9bff)',
    color: '#fff',
  },
  secondary: {
    border: '1px solid var(--color-border-default, #2a2f37)',
    background: 'var(--color-btn-bg, #2a2f38)',
    color: 'var(--color-text-primary, #e7ebf2)',
  },
  ghost: {
    border: '1px solid var(--color-border-default, #2a2f37)',
    background: 'transparent',
    color: 'var(--color-text-secondary, #9aa3b1)',
  },
  danger: {
    border: '1px solid rgba(255,90,82,.35)',
    background: 'rgba(255,90,82,.08)',
    color: 'var(--color-danger, #ff5a52)',
  },
  'accent-ghost': {
    border: '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))',
    background: 'var(--color-accent-soft, rgba(59,155,255,.12))',
    color: 'var(--color-accent, #3b9bff)',
  },
};

const HEIGHT  = { sm: '26px', md: '28px', lg: '30px', xl: '32px' };
const PADDING = { sm: '0 8px', md: '0 10px', lg: '0 12px', xl: '0 14px' };
const FONT    = { sm: '11px', md: '11px', lg: '12.5px', xl: '12.5px' };

export function Button({
  variant = 'secondary',
  size = 'md',
  disabled = false,
  icon,
  children,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const vs = VARIANTS[variant] || VARIANTS.secondary;

  return (
    <button
      style={{
        height: HEIGHT[size] || HEIGHT.md,
        padding: PADDING[size] || PADDING.md,
        borderRadius: 'var(--radius-lg, 7px)',
        fontSize: FONT[size] || FONT.md,
        fontWeight: 600,
        fontFamily: 'inherit',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        boxSizing: 'border-box',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        filter: hovered && !disabled ? 'brightness(1.08)' : 'none',
        transition: 'filter .1s, opacity .1s',
        ...vs,
        ...extra,
      }}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {icon && <span style={{ fontSize: '13px', lineHeight: 1, flexShrink: 0 }}>{icon}</span>}
      {children}
    </button>
  );
}
