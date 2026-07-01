import React from 'react';
import { CheckIcon, ChevronDownIcon } from '../icons';

/**
 * Token-styled value picker (ships on Radix Select, portaled + keyboard-
 * accessible). The card renders the list inline under the trigger.
 */
export function Select({
  value,
  onValueChange,
  options = [],
  placeholder,
  disabled,
  style: extra,
}) {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <div style={{ position: 'relative', display: 'inline-block', ...extra }}>
      <button
        onClick={() => !disabled && setOpen((o) => !o)}
        aria-label="Select"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          height: '30px',
          minWidth: '120px',
          padding: '0 10px',
          background: 'var(--color-bg-app, #0e1014)',
          border: '1px solid var(--color-border-default, #2a2f37)',
          borderRadius: 'var(--radius-md, 6px)',
          color: 'var(--color-text-primary, #e7ebf2)',
          font: '13px/1 var(--font-ui, sans-serif)',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <span style={{ color: selected ? 'inherit' : 'var(--color-text-tertiary, #646d7a)' }}>
          {selected ? selected.label : (placeholder || 'Select…')}
        </span>
        <span style={{ display: 'inline-flex', color: 'var(--color-text-secondary, #9aa3b1)' }}>
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          left: 0,
          zIndex: 60,
          minWidth: '100%',
          padding: '4px',
          background: 'var(--color-surface-panel, #181b20)',
          border: '1px solid var(--color-border-default, #2a2f37)',
          borderRadius: 'var(--radius-xl, 8px)',
          boxShadow: '0 12px 40px rgba(0,0,0,.4)',
        }}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <div
                key={o.value}
                onClick={() => { onValueChange && onValueChange(o.value); setOpen(false); }}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  height: '28px',
                  padding: '0 8px 0 26px',
                  borderRadius: 'var(--radius-md, 6px)',
                  fontSize: '13px',
                  color: 'var(--color-text-primary, #e7ebf2)',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-btn-bg, #23272f)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {on && (
                  <span style={{ position: 'absolute', left: '7px', display: 'inline-flex', color: 'var(--color-accent, #3b9bff)' }}>
                    <CheckIcon size={14} />
                  </span>
                )}
                {o.label}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
