import React from 'react';

// Design name "Toggle"; ships in code as Switch.tsx (Radix Switch.Root +
// Switch.Thumb). 44×24 track, 20px thumb sliding 2px → 20px on check.
export function Toggle({
  checked = false,
  onCheckedChange,
  disabled = false,
  id,
  'aria-label': ariaLabel,
  className,
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-label={ariaLabel}
      aria-checked={checked}
      disabled={disabled}
      className={className}
      onClick={() => onCheckedChange && onCheckedChange(!checked)}
      style={{
        width: '44px',
        height: '24px',
        padding: 0,
        borderRadius: '9999px',
        border: `1px solid ${checked ? 'var(--accent-strong, #1f6feb)' : 'var(--border, #2a2f37)'}`,
        background: checked ? 'var(--accent-strong, #1f6feb)' : 'var(--btn, #2a2f38)',
        position: 'relative',
        cursor: disabled ? 'default' : 'pointer',
        flexShrink: 0,
        display: 'inline-block',
        opacity: disabled ? 0.5 : 1,
        transition: 'background .15s, border-color .15s',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: '2px',
          left: '2px',
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          background: '#fff',
          boxShadow: '0 1px 3px rgba(0,0,0,.3)',
          transform: checked ? 'translateX(20px)' : 'translateX(0)',
          transition: 'transform .15s',
        }}
      />
    </button>
  );
}
