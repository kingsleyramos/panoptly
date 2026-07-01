import React from 'react';
import { CloseIcon } from '../icons';

export function Modal({
  open = true,
  title,
  description,
  onClose,
  children,
  footer,
  width = 520,
  blur = true,
  style: extra,
}) {
  if (!open) return null;

  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      zIndex: 70,
      background: 'rgba(0,0,0,.5)',
      backdropFilter: blur ? 'blur(2px)' : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
    }}>
      <div style={{
        width: width + 'px',
        maxWidth: 'calc(100% - 32px)',
        maxHeight: 'calc(100% - 64px)',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--color-surface-panel, #181b20)',
        border: '1px solid var(--color-border-default, #2a2f37)',
        borderRadius: 'var(--radius-2xl, 12px)',
        overflow: 'hidden',
        boxShadow: '0 40px 110px rgba(0,0,0,.55)',
        ...extra,
      }}>
        {(title || onClose) && (
          <div style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '13px 12px 13px 18px',
            borderBottom: '1px solid var(--color-border-subtle, #23272f)',
          }}>
            {title && <div style={{ fontSize: '15px', fontWeight: 600, lineHeight: 1.2, color: 'var(--color-text-primary, #e7ebf2)' }}>{title}</div>}
            {onClose && (
              <button
                onClick={onClose}
                aria-label="Close"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '26px',
                  height: '26px',
                  border: 'none',
                  borderRadius: 'var(--radius-md, 6px)',
                  background: 'transparent',
                  color: 'var(--color-text-tertiary, #646d7a)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <CloseIcon size={16} />
              </button>
            )}
          </div>
        )}
        {description && (
          <div style={{ flex: 'none', padding: '12px 18px 0', fontSize: '13px', lineHeight: 1.5, color: 'var(--color-text-secondary, #9aa3b1)' }}>
            {description}
          </div>
        )}
        <div style={{ flex: 1, minHeight: 0, padding: '16px 18px', overflowY: 'auto' }}>
          {children}
        </div>
        {footer && (
          <div style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '8px',
            padding: '13px 18px',
            borderTop: '1px solid var(--color-border-subtle, #23272f)',
          }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
