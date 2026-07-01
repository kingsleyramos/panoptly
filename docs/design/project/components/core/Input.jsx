import React, { useState } from 'react';
import { SearchIcon } from '../icons';

// The shipped primitive is a bare <input class="input"> — full width, 30px
// tall, no built-in icon or size prop. Booleans `mono` + `invalid` are the
// only extras; everything else forwards to the native <input>.
export function Input({
  value,
  onChange,
  placeholder,
  mono = false,
  invalid = false,
  disabled = false,
  style: extra,
  ...rest
}) {
  const [focused, setFocused] = useState(false);

  return (
    <input
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...rest}
      style={{
        width: '100%',
        height: '30px',
        padding: '0 10px',
        boxSizing: 'border-box',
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
        outline: 'none',
        opacity: disabled ? 0.5 : 1,
        transition: 'border-color .1s',
        ...extra,
      }}
    />
  );
}

// Search fields are COMPOSED, not a built-in prop: the caller (e.g. SearchBox)
// lays a <SearchIcon size={15} /> over/next to the Input — the primitive has no
// leading-icon slot of its own.
export function SearchBox({ style: extra, ...props }) {
  return (
    <div style={{ position: 'relative', ...extra }}>
      <span
        style={{
          position: 'absolute',
          left: '9px',
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'inline-flex',
          color: 'var(--faint, #646d7a)',
          pointerEvents: 'none',
        }}
      >
        <SearchIcon size={15} />
      </span>
      <Input {...props} style={{ paddingLeft: '30px' }} />
    </div>
  );
}
