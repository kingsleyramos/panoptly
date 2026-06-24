import React from 'react';

const TYPES = {
  info:    { color: 'var(--color-accent, #3b9bff)', bg: 'var(--color-accent-soft, rgba(59,155,255,.1))', border: 'var(--color-accent-border, rgba(59,155,255,.4))', icon: 'ℹ' },
  success: { color: '#33c46b', bg: 'rgba(51,196,107,.08)',  border: 'rgba(51,196,107,.3)',  icon: '✓' },
  warning: { color: '#f3a52a', bg: 'rgba(243,165,42,.1)',   border: 'rgba(243,165,42,.3)',  icon: '⚠' },
  danger:  { color: '#ff5a52', bg: 'rgba(255,90,82,.08)',   border: 'rgba(255,90,82,.35)',  icon: '⚠' },
  secure:  { color: '#33c46b', bg: 'rgba(51,196,107,.07)',  border: 'rgba(51,196,107,.22)', icon: '⚷' },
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
  const glyph = icon !== undefined ? icon : t.icon;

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
      {glyph && <span style={{ color: t.color, fontSize: '14px', flexShrink: 0, lineHeight: 1.2 }}>{glyph}</span>}
      <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary, #9aa3b1)', lineHeight: 1.5, minWidth: 0 }}>
        {title && <b style={{ color: t.color }}>{title} </b>}
        {children}
      </div>
    </div>
  );
}
