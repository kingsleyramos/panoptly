import React from 'react';

export function EmptyState({
  icon,
  title,
  hint,
  actionLabel,
  onAction,
  align = 'center',
  style: extra,
}) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: align === 'center' ? 'center' : 'flex-start',
      justifyContent: 'center',
      gap: '8px',
      textAlign: align === 'center' ? 'center' : 'left',
      padding: '24px 16px',
      ...extra,
    }}>
      {icon && <span style={{ display: 'inline-flex', opacity: 0.5, color: 'var(--color-text-secondary, #9aa3b1)' }}>{icon}</span>}
      {title && (
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary, #e7ebf2)' }}>
          {title}
        </span>
      )}
      {hint && (
        <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary, #646d7a)', lineHeight: 1.4, maxWidth: '280px' }}>
          {hint}
        </span>
      )}
      {actionLabel && (
        <span
          onClick={onAction}
          style={{
            marginTop: '2px',
            fontSize: '11.5px',
            color: 'var(--color-accent, #3b9bff)',
            cursor: 'pointer',
            padding: '4px 12px',
            borderRadius: 'var(--radius-md, 6px)',
            border: '1px solid var(--color-accent-border-strong, rgba(59,155,255,.5))',
          }}
        >
          {actionLabel}
        </span>
      )}
    </div>
  );
}
