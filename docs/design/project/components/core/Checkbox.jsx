import React from 'react';
import { CheckIcon, MinusIcon } from '../icons';

// Radix-based (Checkbox.Root) in the app. Fixed 16×16 — no size prop.
// Checked OR indeterminate → --accent-strong fill + border. Indicator is a
// white Lucide icon: CheckIcon when checked, MinusIcon when indeterminate.
export function Checkbox({
  checked = false,
  onCheckedChange,
  disabled = false,
  id,
  'aria-label': ariaLabel,
  className,
}) {
  const on = checked === true || checked === 'indeterminate';

  return (
    <button
      type="button"
      role="checkbox"
      id={id}
      aria-label={ariaLabel}
      aria-checked={checked === 'indeterminate' ? 'mixed' : checked}
      disabled={disabled}
      className={className}
      onClick={() => onCheckedChange && onCheckedChange(!(checked === true))}
      style={{
        width: '16px',
        height: '16px',
        padding: 0,
        borderRadius: 'var(--radius-sm, 4px)',
        border: `1px solid ${on ? 'var(--accent-strong, #1f6feb)' : 'var(--border, #2a2f37)'}`,
        background: on ? 'var(--accent-strong, #1f6feb)' : 'var(--page, #0f1217)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        cursor: disabled ? 'default' : 'pointer',
        color: '#fff',
        opacity: disabled ? 0.5 : 1,
        transition: 'background .1s, border-color .1s',
      }}
    >
      {checked === 'indeterminate' ? (
        <MinusIcon size={12} strokeWidth={3} />
      ) : checked ? (
        <CheckIcon size={12} strokeWidth={3} />
      ) : null}
    </button>
  );
}
