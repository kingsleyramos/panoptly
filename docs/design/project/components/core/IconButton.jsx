import React, { useState } from 'react';
import { ReloadIcon, SoloIcon, ParkIcon, CloseIcon, MuteIcon } from '../icons';

const SIZE = { sm: '26px', md: '30px' };

const VARIANTS = {
  subtle: {
    border: '1px solid transparent',
    background: 'transparent',
    color: 'var(--color-text-secondary, #9aa3b1)',
    hoverBg: 'var(--color-btn-bg, #2a2f38)',
    hoverColor: 'var(--color-text-primary, #e7ebf2)',
  },
  primary: {
    border: '1px solid var(--accent-strong, #1f6feb)',
    background: 'var(--accent-strong, #1f6feb)',
    color: '#fff',
  },
  bordered: {
    border: '1px solid var(--color-border-default, #2a2f37)',
    background: 'var(--color-btn-bg, #2a2f38)',
    color: 'var(--color-text-secondary, #9aa3b1)',
    hoverBg: 'var(--color-btn-hover, #343b46)',
    hoverColor: 'var(--color-text-primary, #e7ebf2)',
  },
};

const ACTIVE = {
  border: '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))',
  background: 'var(--color-accent-soft, rgba(59,155,255,.20))',
  color: 'var(--color-accent, #3b9bff)',
};

const DANGER = {
  border: '1px solid rgba(255,90,82,.35)',
  background: 'rgba(255,90,82,.06)',
  color: 'var(--status-dead, #ff5a52)',
  hoverBg: 'rgba(255,90,82,.12)',
  hoverColor: 'var(--status-dead, #ff5a52)',
};

export function IconButton({
  children,
  'aria-label': ariaLabel,
  size = 'md',
  variant = 'subtle',
  active = false,
  danger = false,
  disabled = false,
  title,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const base = active ? ACTIVE : danger ? DANGER : (VARIANTS[variant] || VARIANTS.subtle);
  const hoverStyle = hovered && !disabled && !active
    ? { background: base.hoverBg || base.background, color: base.hoverColor || base.color }
    : null;

  return (
    <button
      aria-label={ariaLabel}
      title={title}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        width: SIZE[size] || SIZE.md,
        height: SIZE[size] || SIZE.md,
        border: base.border,
        background: base.background,
        color: base.color,
        borderRadius: 'var(--radius-control, 7px)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        transition: 'background .1s, color .1s',
        ...hoverStyle,
        ...extra,
      }}
    >
      {children}
    </button>
  );
}

// Usage — the child is a Lucide icon element:
//   <IconButton aria-label="Reload" variant="bordered"><ReloadIcon size={14} /></IconButton>
//   <IconButton aria-label="Solo view" variant="bordered"><SoloIcon size={14} /></IconButton>
//   <IconButton aria-label="Close" variant="bordered" danger><CloseIcon size={14} /></IconButton>
//   <IconButton aria-label="Park"><ParkIcon size={14} /></IconButton>
//   <IconButton aria-label="Unmute" active><MuteIcon size={14} /></IconButton>
