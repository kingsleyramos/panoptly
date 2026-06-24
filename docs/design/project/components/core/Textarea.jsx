import React, { useState } from 'react';

export function Textarea({
  value,
  onInput,
  onChange,
  placeholder,
  mono = false,
  rows = 6,
  disabled = false,
  style: extra,
}) {
  const [focused, setFocused] = useState(false);

  return (
    <textarea
      value={value}
      onInput={onInput}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      disabled={disabled}
      spellCheck={false}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{
        width: '100%',
        resize: 'vertical',
        boxSizing: 'border-box',
        padding: '10px 12px',
        borderRadius: 'var(--radius-lg, 7px)',
        border: `1px solid ${focused ? 'var(--color-accent, #3b9bff)' : 'var(--color-border-default, #2a2f37)'}`,
        background: 'var(--color-canvas, #0f1217)',
        color: 'var(--color-text-primary, #e7ebf2)',
        fontSize: mono ? '12px' : '12.5px',
        fontFamily: mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
        lineHeight: 1.5,
        outline: 'none',
        opacity: disabled ? 0.5 : 1,
        transition: 'border-color .1s',
        ...extra,
      }}
    />
  );
}
