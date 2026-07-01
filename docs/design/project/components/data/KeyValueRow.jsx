import React from 'react';
import { OverrideMarkIcon } from '../icons'; // Lucide Diamond — per-cell override mark

// One inspector detail row: a dim label on the left and a mono, tabular-nums value
// on the right. Fills the inspector's Proxy / Identity / Session sections.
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
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '4px 0', font: '12.5px/1.3 var(--font-ui, inherit)', ...extra }}>
      <span style={{ color: 'var(--color-text-secondary, #9aa3b1)', flexShrink: 0 }}>{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
        <span
          onClick={onValueClick}
          style={{
            color: valueColor || 'var(--color-text-primary, #e7ebf2)',
            fontFamily: mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
            fontVariantNumeric: 'tabular-nums',
            cursor: onValueClick ? 'pointer' : 'default',
            textAlign: 'right',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {value}
        </span>
        {override && (
          <span title="Override — differs from the global default" style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--status-loading, #f3a52a)', flexShrink: 0 }}>
            <OverrideMarkIcon size={9} />
          </span>
        )}
        {action && (
          <span onClick={action.onClick} style={{ fontSize: '9.5px', color: 'var(--color-accent, #3b9bff)', cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}>
            {action.label}
          </span>
        )}
      </span>
    </div>
  );
}
