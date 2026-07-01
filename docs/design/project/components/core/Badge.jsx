import React from 'react';
import { Pill } from './Pill';
import { MirrorLeaderIcon, PointerIcon, MuteIcon, WarningIcon } from '../icons';

// "Badge" is NOT a separate primitive — it is the status/role/type badge PATTERN
// realized with the `Pill` primitive. This wrapper simply maps a status or a semantic
// role to Pill props (variant + color) and, for roles, a default Lucide icon.

// Cell lifecycle status → a `soft` Pill in the status color.
const STATUS_COLOR = {
  live:    '#33c46b',
  loading: '#f3a52a',
  idle:    '#7b8694',
  dead:    '#ff5a52',
  crashed: '#cf5ce8',
};

// Semantic roles → Pill variant + color (+ default icon).
const ROLE = {
  leader:        { variant: 'solid',   color: 'var(--accent-strong, #1f6feb)', icon: <MirrorLeaderIcon size={11} /> },
  sync:          { variant: 'outline', color: 'var(--accent, #3b9bff)',        icon: <PointerIcon size={11} /> },
  mute:          { variant: 'soft',    color: '#f3a52a',                        icon: <MuteIcon size={11} /> },
  warn:          { variant: 'solid',   color: 'var(--status-dead, #ff5a52)',   icon: <WarningIcon size={11} /> },
  'accent-soft': { variant: 'soft',    color: 'var(--accent, #3b9bff)' },
  neutral:       { variant: 'soft',    color: 'var(--dim, #9aa3b1)' },
};

export function Badge({ status, variant, icon, children, style: extra }) {
  const props = status
    ? { variant: 'soft', color: STATUS_COLOR[status] || STATUS_COLOR.idle }
    : (ROLE[variant] || ROLE.neutral);

  const leadingIcon = icon !== undefined ? icon : props.icon;

  return (
    <Pill variant={props.variant} color={props.color} style={extra}>
      {leadingIcon}
      {children}
    </Pill>
  );
}
