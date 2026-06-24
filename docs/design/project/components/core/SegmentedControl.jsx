import React from 'react';

const HEIGHT = { sm: '26px', md: '28px', lg: '30px' };
const FS     = { sm: '11px', md: '11px', lg: '12px' };

export function SegmentedControl({ options = [], value, onChange, size = 'md' }) {
  return (
    <div style={{
      display: 'inline-flex',
      border: '1px solid var(--color-border-default, #2a2f37)',
      borderRadius: 'var(--radius-md, 6px)',
      overflow: 'hidden',
      height: HEIGHT[size] || HEIGHT.md,
      flexShrink: 0,
    }}>
      {options.map((opt, i) => {
        const active = opt.value === value;
        return (
          <span
            key={opt.value}
            onClick={() => onChange && onChange(opt.value)}
            style={{
              padding: '0 11px',
              fontSize: FS[size] || FS.md,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              whiteSpace: 'nowrap',
              userSelect: 'none',
              background: active ? 'var(--color-accent, #3b9bff)' : 'transparent',
              color: active ? '#fff' : 'var(--color-text-secondary, #9aa3b1)',
              borderRight: i < options.length - 1
                ? '1px solid var(--color-border-default, #2a2f37)'
                : 'none',
              transition: 'background .1s, color .1s',
            }}
          >
            {opt.label}
          </span>
        );
      })}
    </div>
  );
}
