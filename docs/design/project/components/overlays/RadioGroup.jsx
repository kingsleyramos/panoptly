import React from 'react';

/**
 * Single-choice vertical options (ships on Radix RadioGroup). 16px circular
 * radios; the checked one gets an accent border + an 8px accent inner dot.
 */
export function RadioGroup({
  value,
  onValueChange,
  options = [],
  style: extra,
}) {
  return (
    <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: '8px', ...extra }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <label
            key={o.value}
            onClick={() => onValueChange && onValueChange(o.value)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--color-text-primary, #e7ebf2)',
              font: '13px/1 var(--font-ui, sans-serif)',
              cursor: 'pointer',
            }}
          >
            <span style={{
              position: 'relative',
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              background: 'var(--color-bg-app, #0e1014)',
              border: `1px solid ${on ? 'var(--color-accent, #3b9bff)' : 'var(--color-border-default, #2a2f37)'}`,
              flexShrink: 0,
            }}>
              {on && (
                <span style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'var(--color-accent, #3b9bff)',
                  transform: 'translate(-50%, -50%)',
                }} />
              )}
            </span>
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
