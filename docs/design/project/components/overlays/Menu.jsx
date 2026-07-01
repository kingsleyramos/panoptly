import React from 'react';
import { CheckIcon, CircleIcon } from '../icons';

const PANEL = {
  minWidth: '184px',
  padding: '4px',
  background: 'var(--color-surface-panel, #181b20)',
  border: '1px solid var(--color-border-default, #2a2f37)',
  borderRadius: 'var(--radius-xl, 8px)',
  boxShadow: '0 12px 40px rgba(0,0,0,.4)',
};

function useHover() {
  const [h, setH] = React.useState(false);
  return [h, { onMouseEnter: () => setH(true), onMouseLeave: () => setH(false) }];
}

/** The portaled menu panel. In code this is <MenuContent> (Radix, sideOffset 6). */
export function MenuContent({ children, minWidth = 184, style: extra }) {
  return <div style={{ ...PANEL, minWidth: minWidth + 'px', ...extra }}>{children}</div>;
}

/** A menu row. `danger` reds the label; `shortcut` is a trailing dim hint. */
export function MenuItem({ children, danger, shortcut, disabled, indented, onSelect }) {
  const [hover, bind] = useHover();
  return (
    <div
      {...bind}
      onClick={disabled ? undefined : onSelect}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        height: '30px',
        padding: indented ? '0 8px 0 26px' : '0 8px',
        borderRadius: 'var(--radius-md, 6px)',
        fontSize: '13px',
        cursor: disabled ? 'default' : 'pointer',
        userSelect: 'none',
        color: disabled
          ? 'var(--color-text-tertiary, #646d7a)'
          : danger ? 'var(--color-status-dead, #ff5a52)' : 'var(--color-text-primary, #e7ebf2)',
        background: !disabled && hover
          ? (danger ? 'color-mix(in srgb, var(--color-status-dead, #ff5a52) 14%, transparent)' : 'var(--color-btn-bg, #23272f)')
          : 'transparent',
      }}
    >
      {children}
      {shortcut && (
        <span style={{ marginLeft: 'auto', paddingLeft: '16px', color: 'var(--color-text-tertiary, #646d7a)', fontSize: '11px' }}>
          {shortcut}
        </span>
      )}
    </div>
  );
}

/** Toggle row — leading CheckIcon when checked. */
export function MenuCheckboxItem({ children, checked, onSelect }) {
  return (
    <MenuItem indented onSelect={onSelect}>
      {checked && (
        <span style={{ position: 'absolute', left: '7px', display: 'inline-flex', color: 'var(--color-accent, #3b9bff)' }}>
          <CheckIcon size={14} />
        </span>
      )}
      {children}
    </MenuItem>
  );
}

/** Radio row — filled 7px CircleIcon when selected. */
export function MenuRadioItem({ children, selected, onSelect }) {
  return (
    <MenuItem indented onSelect={onSelect}>
      {selected && (
        <span style={{ position: 'absolute', left: '7px', display: 'inline-flex', color: 'var(--color-accent, #3b9bff)' }}>
          <CircleIcon size={7} fill="currentColor" />
        </span>
      )}
      {children}
    </MenuItem>
  );
}

export function MenuSeparator() {
  return <div style={{ height: '1px', margin: '4px 6px', background: 'var(--color-border-subtle, #23272f)' }} />;
}

export function MenuLabel({ children }) {
  return (
    <div style={{
      padding: '6px 8px 4px',
      color: 'var(--color-text-tertiary, #646d7a)',
      font: '600 10.5px/1 var(--font-ui, sans-serif)',
      letterSpacing: '.05em',
      textTransform: 'uppercase',
    }}>
      {children}
    </div>
  );
}
