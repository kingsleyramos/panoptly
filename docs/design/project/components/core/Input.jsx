import React, { useState } from 'react';

const HEIGHT = { sm: '28px', md: '30px', lg: '32px' };

export function Input({
  value,
  onInput,
  onChange,
  placeholder,
  icon,
  mono = false,
  disabled = false,
  size = 'md',
  style: extra,
  inputStyle,
}) {
  const [focused, setFocused] = useState(false);

  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '7px',
      height: HEIGHT[size] || HEIGHT.md,
      padding: '0 10px',
      borderRadius: 'var(--radius-lg, 7px)',
      border: `1px solid ${focused ? 'var(--color-accent, #3b9bff)' : 'var(--color-border-default, #2a2f37)'}`,
      background: 'var(--color-canvas, #0f1217)',
      opacity: disabled ? 0.5 : 1,
      boxSizing: 'border-box',
      transition: 'border-color .1s',
      ...extra,
    }}>
      {icon && (
        <span style={{
          color: 'var(--color-text-tertiary, #646d7a)',
          fontSize: '13px',
          flexShrink: 0,
          lineHeight: 1,
        }}>
          {icon}
        </span>
      )}
      <input
        value={value}
        onInput={onInput}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          border: 'none',
          background: 'transparent',
          outline: 'none',
          color: 'var(--color-text-primary, #e7ebf2)',
          fontSize: mono ? '12px' : '12.5px',
          fontFamily: mono
            ? 'var(--font-mono, "IBM Plex Mono", monospace)'
            : 'inherit',
          width: '100%',
          minWidth: 0,
          ...inputStyle,
        }}
      />
    </div>
  );
}
