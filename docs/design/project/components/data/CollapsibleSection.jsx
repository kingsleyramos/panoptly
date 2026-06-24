import React, { useState } from 'react';

export function CollapsibleSection({
  label,
  action,
  defaultOpen = true,
  open: controlledOpen,
  onToggle,
  children,
  style: extra,
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = controlledOpen != null;
  const open = isControlled ? controlledOpen : internalOpen;

  const toggle = () => {
    if (onToggle) onToggle(!open);
    if (!isControlled) setInternalOpen(!open);
  };

  return (
    <div style={{ borderBottom: '1px solid var(--color-border-default, #2a2f37)', ...extra }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 16px', cursor: 'pointer' }}>
        <span onClick={toggle} style={{ display: 'flex', alignItems: 'center', gap: '7px', flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: '8px', color: 'var(--color-text-secondary, #9aa3b1)', width: '10px', textAlign: 'center', lineHeight: 1, transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform .12s' }}>▾</span>
          <span style={{ fontSize: 'var(--text-xs, 10px)', fontWeight: 700, letterSpacing: '.7px', color: 'var(--color-text-tertiary, #646d7a)' }}>{label}</span>
        </span>
        {action && (
          <span onClick={action.onClick} style={{ fontSize: '10px', color: 'var(--color-accent, #3b9bff)', cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}>
            {action.label}
          </span>
        )}
      </div>
      {open && (
        <div style={{ padding: '0 16px 13px' }}>
          {children}
        </div>
      )}
    </div>
  );
}
