import React, { useState } from 'react';
import { ChevronDownIcon } from '../icons'; // Lucide chevron — rotates -90° when closed

// The inspector accordion pattern: a SectionLabel-style header with a single
// rotating chevron and an optional accent action, over a collapsible body.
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
    <div style={{ borderTop: '1px solid var(--color-border-default, #2a2f37)', ...extra }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '10px 12px', cursor: 'pointer' }}>
        <span onClick={toggle} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', flex: 1, minWidth: 0 }}>
          <span style={{ display: 'inline-flex', flex: 'none', color: 'var(--color-text-tertiary, #646d7a)', transform: open ? 'none' : 'rotate(-90deg)', transition: 'transform .12s ease' }}>
            <ChevronDownIcon size={12} />
          </span>
          <span style={{ fontSize: 'var(--text-xs, 10px)', fontWeight: 700, letterSpacing: '.7px', color: 'var(--color-text-tertiary, #646d7a)' }}>{label}</span>
        </span>
        {action && (
          <span onClick={action.onClick} style={{ fontSize: '11px', color: 'var(--color-accent, #3b9bff)', cursor: 'pointer', fontWeight: 600, flexShrink: 0 }}>
            {action.label}
          </span>
        )}
      </div>
      {open && (
        <div style={{ padding: '0 12px 13px' }}>
          {children}
        </div>
      )}
    </div>
  );
}
