import React, { useState } from 'react';

const SIZE = { sm: '24px', md: '27px', lg: '30px' };
const FS   = { sm: '11px', md: '12px', lg: '14px' };

const VARIANTS = {
  secondary: {
    border: '1px solid var(--color-border-default, #2a2f37)',
    background: 'var(--color-btn-bg, #2a2f38)',
    color: 'var(--color-text-secondary, #9aa3b1)',
  },
  danger: {
    border: '1px solid rgba(255,90,82,.2)',
    background: 'rgba(255,90,82,.06)',
    color: 'var(--color-text-tertiary, #646d7a)',
  },
  bare: {
    border: 'none',
    background: 'transparent',
    color: 'var(--color-text-tertiary, #646d7a)',
  },
  active: {
    border: '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))',
    background: 'var(--color-accent-soft, rgba(59,155,255,.12))',
    color: 'var(--color-accent, #3b9bff)',
  },
};

export function IconButton({
  icon,
  size = 'md',
  variant = 'secondary',
  hoverColor,
  disabled = false,
  title,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const base = variant === 'active' ? VARIANTS.active : (VARIANTS[variant] || VARIANTS.secondary);
  const isBare = variant === 'bare';

  return (
    <span
      title={title}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        fontSize: FS[size] || FS.md,
        lineHeight: 1,
        transition: 'background .1s, color .1s',
        ...(isBare
          ? { color: hovered ? (hoverColor || 'var(--color-text-primary, #e7ebf2)') : base.color }
          : {
              width: SIZE[size] || SIZE.md,
              height: SIZE[size] || SIZE.md,
              borderRadius: 'var(--radius-md, 6px)',
              ...base,
              ...(hovered && !disabled
                ? { background: 'var(--color-btn-hover, #343b46)', color: hoverColor || 'var(--color-text-primary, #e7ebf2)' }
                : null),
            }),
        ...extra,
      }}
    >
      {icon}
    </span>
  );
}
