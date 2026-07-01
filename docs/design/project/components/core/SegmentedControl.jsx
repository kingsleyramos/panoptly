import React from 'react';

// Radix ToggleGroup, single-select. Radix emits '' when the active item is
// re-clicked; the component ignores that so a selection is always kept.
export function SegmentedControl({
  options = [],
  value,
  onValueChange,
  'aria-label': ariaLabel,
  style: extra,
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      style={{
        display: 'inline-flex',
        gap: '2px',
        padding: '2px',
        background: 'var(--color-btn-bg, #2a2f38)',
        border: '1px solid var(--color-border-default, #2a2f37)',
        borderRadius: 'var(--radius-lg, 7px)',
        flexShrink: 0,
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            aria-label={opt['aria-label']}
            aria-pressed={active}
            data-testid={opt.testid}
            // ignore Radix's '' de-select — always keep a selection
            onClick={() => onValueChange && opt.value !== value && onValueChange(opt.value)}
            style={{
              height: '20px',
              padding: '0 10px',
              borderRadius: 'var(--radius-md, 6px)',
              border: 'none',
              fontWeight: 500,
              fontSize: '12.5px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              whiteSpace: 'nowrap',
              userSelect: 'none',
              background: active ? 'var(--accent-strong, #1f6feb)' : 'transparent',
              color: active ? '#fff' : 'var(--color-text-secondary, #9aa3b1)',
              transition: 'background .1s, color .1s',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// Usage — label is a ReactNode (text, or icon+text):
//   <SegmentedControl
//     value={view}
//     onValueChange={setView}
//     options={[
//       { value: 'grid', label: 'Grid' },
//       { value: 'split', label: 'Split' },
//       { value: 'table', label: 'Table' },
//     ]}
//   />
