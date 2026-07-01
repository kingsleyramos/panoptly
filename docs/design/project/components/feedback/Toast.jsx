import React from 'react';
import { SpinnerIcon, CloseIcon } from '../icons';

const KIND_COLOR = {
  info:    'var(--color-accent, #3b9bff)',
  success: 'var(--color-status-live, #33c46b)',
  error:   'var(--color-status-dead, #ff5a52)',
  warning: 'var(--color-status-loading, #f3a52a)',
  loading: 'var(--color-accent, #3b9bff)',
};

// Auto-dismiss defaults (ms); loading persists until updated/dismissed.
export const TOAST_DURATION = {
  info: 3500,
  success: 3500,
  error: 6000,
  warning: 5000,
  loading: -1,
};

export function Toast({
  kind = 'info',
  message,
  description,
  action,
  onDismiss,
  style: extra,
}) {
  const accent = KIND_COLOR[kind] || KIND_COLOR.info;

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: '10px',
      padding: '11px 12px 11px 13px',
      background: 'var(--color-surface-panel, #181b20)',
      border: '1px solid var(--color-border-default, #2a2f37)',
      borderLeft: `3px solid ${accent}`,
      borderRadius: 'var(--radius-xl, 8px)',
      boxShadow: '0 8px 28px rgba(0,0,0,.4)',
      width: '360px',
      boxSizing: 'border-box',
      ...extra,
    }}>
      {kind === 'loading' && (
        <SpinnerIcon size={16} style={{ flexShrink: 0, marginTop: '1px', color: accent, animation: 'pan-spin .6s linear infinite' }} />
      )}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary, #e7ebf2)', lineHeight: 1.4 }}>
          {message}
        </div>
        {description != null && (
          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary, #9aa3b1)', lineHeight: 1.4 }}>
            {description}
          </div>
        )}
        {action && (
          <button
            onClick={action.onClick}
            style={{
              alignSelf: 'flex-start',
              marginTop: '4px',
              border: 'none',
              background: 'transparent',
              padding: 0,
              fontSize: '12.5px',
              fontWeight: 600,
              color: accent,
              cursor: 'pointer',
            }}
          >
            {action.label}
          </button>
        )}
      </div>
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        style={{
          flexShrink: 0,
          display: 'inline-flex',
          border: 'none',
          background: 'transparent',
          padding: '0 2px',
          color: 'var(--color-text-tertiary, #646d7a)',
          cursor: 'pointer',
        }}
      >
        <CloseIcon size={14} />
      </button>
    </div>
  );
}
