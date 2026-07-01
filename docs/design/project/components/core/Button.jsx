import React, { useState } from 'react';
import { VerifyIcon, MuteIcon, CloseIcon, ChevronDownIcon } from '../icons';

const VARIANTS = {
  default: {
    border: '1px solid var(--color-border-default, #2a2f37)',
    background: 'var(--color-btn-bg, #2a2f38)',
    color: 'var(--color-text-primary, #e7ebf2)',
    hoverBg: 'var(--color-btn-hover, #343b46)',
  },
  primary: {
    border: '1px solid var(--accent-strong, #1f6feb)',
    background: 'var(--accent-strong, #1f6feb)',
    color: '#fff',
    // hover lightens the accent fill
    hoverFilter: 'brightness(1.08)',
  },
  subtle: {
    border: '1px solid transparent',
    background: 'transparent',
    color: 'var(--color-text-secondary, #9aa3b1)',
    hoverBg: 'var(--color-btn-bg, #2a2f38)',
    hoverColor: 'var(--color-text-primary, #e7ebf2)',
  },
  danger: {
    border: '1px solid rgba(255,90,82,.45)',
    background: 'transparent',
    color: 'var(--status-dead, #ff5a52)',
    hoverBg: 'rgba(255,90,82,.10)',
  },
};

const HEIGHT  = { sm: '26px', md: '30px' };
const PADDING = { sm: '0 9px', md: '0 12px' };
const FONT    = { sm: '12px', md: '13px' };

export function Button({
  variant = 'default',
  size = 'md',
  disabled = false,
  iconLeft,
  iconRight,
  children,
  onClick,
  style: extra,
}) {
  const [hovered, setHovered] = useState(false);
  const vs = VARIANTS[variant] || VARIANTS.default;
  const hoverStyle = hovered && !disabled
    ? {
        background: vs.hoverBg || vs.background,
        color: vs.hoverColor || vs.color,
        filter: vs.hoverFilter || 'none',
      }
    : null;

  return (
    <button
      style={{
        height: HEIGHT[size] || HEIGHT.md,
        padding: PADDING[size] || PADDING.md,
        border: vs.border,
        background: vs.background,
        color: vs.color,
        borderRadius: 'var(--radius-control, 7px)',
        fontSize: FONT[size] || FONT.md,
        fontWeight: 500,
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
        transition: 'background .1s, color .1s, filter .1s, opacity .1s',
        ...hoverStyle,
        ...extra,
      }}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {iconLeft && <span style={{ display: 'inline-flex', flexShrink: 0 }}>{iconLeft}</span>}
      {children}
      {iconRight && <span style={{ display: 'inline-flex', flexShrink: 0 }}>{iconRight}</span>}
    </button>
  );
}

// Usage — icons are Lucide elements, not glyph strings:
//   <Button variant="primary" iconRight={<ChevronDownIcon size={14} />}>Launch</Button>
//   <Button variant="default" iconLeft={<VerifyIcon size={14} />}>Verify all</Button>
//   <Button variant="subtle" iconLeft={<MuteIcon size={14} />}>Mute all</Button>
//   <Button variant="danger" iconLeft={<CloseIcon size={14} />}>Discard</Button>
