import React from 'react';

export function KeyValueRow({
  label,
  value,
  valueColor,
  mono = false,
  override = false,
  onValueClick,
  action,
  style: extra,
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', ...extra }}>
      <span style={{ fontSize: '11.5px', color: 'var(--color-text-secondary, #9aa3b1)', flexShrink: 0 }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
        <span
          onClick={onValueClick}
          style={{
            fontSize: '11.5px',
            color: valueColor || 'var(--color-text-primary, #e7ebf2)',
            fontFamily: mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
            fontWeight: mono ? 600 : 400,
            cursor: onValueClick ? 'pointer' : 'default',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {value}
        </span>
        {override && <span title="Override — differs from the global default" style={{ fontSize: '9px', color: '#f3a52a', flexShrink: 0 }}>◆</span>}
        {action && (
          <span onClick={action.onClick} style={{ fontSize: '9.5px', color: 'var(--color-accent, #3b9bff)', cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}>
            {action.label}
          </span>
        )}
      </span>
    </div>
  );
}
