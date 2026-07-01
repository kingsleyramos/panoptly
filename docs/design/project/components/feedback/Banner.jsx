import React from 'react';
import { InfoIcon, CheckIcon, WarningIcon, ShieldIcon } from '../icons';

const TYPES = {
  info:    { color: 'var(--color-accent, #3b9bff)',       bg: 'var(--color-accent-soft, rgba(59,155,255,.1))', border: 'var(--color-accent-border, rgba(59,155,255,.4))', Icon: InfoIcon },
  success: { color: 'var(--color-status-live, #33c46b)',  bg: 'rgba(51,196,107,.08)', border: 'rgba(51,196,107,.3)',  Icon: CheckIcon },
  warning: { color: 'var(--color-status-loading, #f3a52a)', bg: 'rgba(243,165,42,.1)', border: 'rgba(243,165,42,.3)',  Icon: WarningIcon },
  danger:  { color: 'var(--color-status-dead, #ff5a52)',  bg: 'rgba(255,90,82,.08)', border: 'rgba(255,90,82,.35)', Icon: WarningIcon },
  secure:  { color: 'var(--color-status-live, #33c46b)',  bg: 'rgba(51,196,107,.07)', border: 'rgba(51,196,107,.22)', Icon: ShieldIcon },
};

export function Banner({
  type = 'info',
  icon,
  title,
  children,
  align = 'start',
  style: extra,
}) {
  const t = TYPES[type] || TYPES.info;
  const Icon = t.Icon;
  const glyph = icon !== undefined ? icon : <Icon size={14} />;

  return (
    <div style={{
      display: 'flex',
      alignItems: align === 'center' ? 'center' : 'flex-start',
      gap: '9px',
      padding: '10px 13px',
      borderRadius: 'var(--radius-xl, 8px)',
      background: t.bg,
      border: `1px solid ${t.border}`,
      ...extra,
    }}>
      {glyph && (
        <span style={{ color: t.color, flexShrink: 0, display: 'inline-flex', marginTop: align === 'center' ? 0 : '1px' }}>
          {glyph}
        </span>
      )}
      <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary, #9aa3b1)', lineHeight: 1.5, minWidth: 0 }}>
        {title && <b style={{ color: t.color }}>{title} </b>}
        {children}
      </div>
    </div>
  );
}
