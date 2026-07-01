import React, { useState } from 'react';

// Shipped primitive: a bare <textarea class="textarea"> — min-height 72px,
// vertically resizable. Booleans `mono` + `invalid` are the only extras;
// everything else forwards to the native <textarea>.
export function Textarea({
  value,
  onChange,
  placeholder,
  mono = false,
  invalid = false,
  rows,
  disabled = false,
  style: extra,
  ...rest
}) {
  const [focused, setFocused] = useState(false);

  return (
    <textarea
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      disabled={disabled}
      spellCheck={false}
      aria-invalid={invalid || undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...rest}
      style={{
        width: '100%',
        minHeight: '72px',
        resize: 'vertical',
        boxSizing: 'border-box',
        padding: '8px 10px',
        borderRadius: 'var(--radius-control, 7px)',
        border: `1px solid ${
          invalid
            ? 'var(--status-dead, #ff5a52)'
            : focused
              ? 'var(--accent, #3b9bff)'
              : 'var(--border, #2a2f37)'
        }`,
        background: 'var(--page, #0f1217)',
        color: 'var(--text, #e7ebf2)',
        fontSize: '13px',
        fontFamily: mono
          ? 'var(--font-mono, "IBM Plex Mono", monospace)'
          : 'inherit',
        lineHeight: 1.5,
        outline: 'none',
        opacity: disabled ? 0.5 : 1,
        transition: 'border-color .1s',
        ...extra,
      }}
    />
  );
}
