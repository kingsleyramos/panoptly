import React from 'react';

/**
 * A focusable trigger → portaled free-content panel (ships on Radix Popover).
 * The card renders the panel inline anchored under the trigger.
 */
export function Popover({
  trigger,
  children,
  side = 'bottom',
  align = 'start',
  defaultOpen = false,
  style: extra,
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <span onClick={() => setOpen((o) => !o)} style={{ display: 'inline-flex', cursor: 'pointer' }}>
        {trigger}
      </span>
      {open && (
        <div style={{
          position: 'absolute',
          top: side === 'bottom' ? 'calc(100% + 6px)' : 'auto',
          bottom: side === 'top' ? 'calc(100% + 6px)' : 'auto',
          left: align === 'end' ? 'auto' : 0,
          right: align === 'end' ? 0 : 'auto',
          zIndex: 60,
          minWidth: '200px',
          padding: '8px',
          background: 'var(--color-surface-panel, #181b20)',
          border: '1px solid var(--color-border-default, #2a2f37)',
          borderRadius: 'var(--radius-2xl, 10px)',
          boxShadow: '0 12px 40px rgba(0,0,0,.4)',
          color: 'var(--color-text-primary, #e7ebf2)',
          ...extra,
        }}>
          {children}
        </div>
      )}
    </div>
  );
}
