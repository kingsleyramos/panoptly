import React from 'react';

export function Modal({
  open = true,
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 580,
  height,
  blur = true,
  style: extra,
}) {
  if (!open) return null;

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      zIndex: 50,
      background: 'rgba(0,0,0,.45)',
      backdropFilter: blur ? 'blur(3px)' : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
    }}>
      <div style={{
        width: typeof width === 'number' ? width + 'px' : width,
        height: height ? (typeof height === 'number' ? height + 'px' : height) : undefined,
        maxHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--color-surface-rail, #181b20)',
        border: '1px solid var(--color-border-default, #2a2f37)',
        borderRadius: 'var(--radius-3xl, 14px)',
        overflow: 'hidden',
        boxShadow: '0 40px 110px rgba(0,0,0,.55)',
        ...extra,
      }}>
        {(title || onClose) && (
          <div style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '17px 20px',
            borderBottom: '1px solid var(--color-border-default, #2a2f37)',
          }}>
            <div>
              {title && <div style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-text-primary, #e7ebf2)' }}>{title}</div>}
              {subtitle && <div style={{ fontSize: '12px', color: 'var(--color-text-secondary, #9aa3b1)', marginTop: '3px', lineHeight: 1.4 }}>{subtitle}</div>}
            </div>
            {onClose && (
              <span onClick={onClose} style={{ cursor: 'pointer', color: 'var(--color-text-tertiary, #646d7a)', fontSize: '16px', padding: '2px 5px', flexShrink: 0 }}>✕</span>
            )}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {children}
        </div>
        {footer && (
          <div style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px',
            padding: '14px 20px',
            borderTop: '1px solid var(--color-border-default, #2a2f37)',
          }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
