import React from 'react';

const TYPE_COLOR = {
  success: '#33c46b',
  info:    'var(--color-accent, #3b9bff)',
  warning: '#f3a52a',
  error:   '#ff5a52',
};

export function Toast({
  type = 'info',
  message,
  actionLabel,
  onAction,
  onDismiss,
  style: extra,
}) {
  const accent = TYPE_COLOR[type] || TYPE_COLOR.info;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: '10px',
      padding: '12px 13px',
      background: 'var(--color-surface-rail, #181b20)',
      border: '1px solid var(--color-border-default, #2a2f37)',
      borderLeft: `3px solid ${accent}`,
      borderRadius: 'var(--radius-2xl, 10px)',
      boxShadow: '0 8px 28px rgba(0,0,0,.22)',
      width: '336px',
      boxSizing: 'border-box',
      ...extra,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '12.5px', color: 'var(--color-text-primary, #e7ebf2)', lineHeight: 1.4 }}>
          {message}
        </div>
        {actionLabel && (
          <div style={{ marginTop: '7px', display: 'flex', gap: '8px' }}>
            <span
              onClick={onAction}
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                color: accent,
                cursor: 'pointer',
                padding: '3px 10px',
                borderRadius: 'var(--radius-md, 6px)',
                border: `1px solid ${accent}`,
              }}
            >
              {actionLabel}
            </span>
          </div>
        )}
      </div>
      <span
        onClick={onDismiss}
        style={{ color: 'var(--color-text-tertiary, #626b78)', fontSize: '13px', cursor: 'pointer', padding: '1px 3px', flexShrink: 0 }}
      >
        ✕
      </span>
    </div>
  );
}
