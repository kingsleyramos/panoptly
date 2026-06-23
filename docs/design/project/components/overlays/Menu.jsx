import React, { useState } from 'react';

function MenuRow({ item, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const danger = item.danger;
  return (
    <div
      onClick={() => { if (item.onClick) item.onClick(); if (onSelect) onSelect(item.value); }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        padding: '8px 14px',
        fontSize: '12.5px',
        cursor: 'pointer',
        background: hovered ? 'var(--color-surface-hover, #23272f)' : 'transparent',
        borderBottom: item.divider ? '1px solid var(--color-border-subtle, #23272f)' : 'none',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', color: danger ? 'var(--color-danger, #ff5a52)' : 'var(--color-text-primary, #e7ebf2)' }}>
        {item.icon && <span style={{ fontSize: '12px', width: '14px', textAlign: 'center', flexShrink: 0 }}>{item.icon}</span>}
        {item.label}
        {item.hint && <span style={{ fontSize: '10px', color: 'var(--color-text-tertiary, #626b78)' }}>{item.hint}</span>}
      </span>
      {item.active && <span style={{ color: 'var(--color-accent, #3b9bff)', fontSize: '11px' }}>✓</span>}
    </div>
  );
}

export function Menu({ items = [], value, onSelect, style: extra }) {
  return (
    <div style={{ ...extra }}>
      {items.map((it, i) => (
        <MenuRow key={it.value != null ? it.value : i} item={{ ...it, active: it.active != null ? it.active : it.value === value }} onSelect={onSelect} />
      ))}
    </div>
  );
}
