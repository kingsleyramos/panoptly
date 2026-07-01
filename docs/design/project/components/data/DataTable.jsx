import React, { useState } from 'react';
import { ArrowUpIcon, ArrowDownIcon } from '../icons'; // Lucide sort arrows

function Row({ columns, row, template, index, rowHeight }) {
  const [hover, setHover] = useState(false);
  return (
    <div
      onClick={row.onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'grid',
        gridTemplateColumns: template,
        minHeight: rowHeight + 'px',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',
        background: hover ? 'var(--color-surface-hover, #23272f)' : 'transparent',
        borderBottom: '1px solid var(--color-border-subtle, #23272f)',
        cursor: row.onClick ? 'pointer' : 'default',
        transition: 'background .1s',
      }}
    >
      {/* Left status accent bar (3px), painted per-row from its browser status. */}
      {row.accent && <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px', background: row.accent }} />}
      {columns.map((col, ci) => {
        const content = col.render ? col.render(row, index) : row[col.key];
        return (
          <span
            key={col.key != null ? col.key : ci}
            style={{
              padding: '0 8px',
              fontSize: '11px',
              fontFamily: col.mono ? 'var(--font-mono, "IBM Plex Mono", monospace)' : 'inherit',
              color: 'var(--color-text-secondary, #9aa3b1)',
              textAlign: col.align || 'left',
              minWidth: 0,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {content}
          </span>
        );
      })}
    </div>
  );
}

export function DataTable({
  columns = [],
  rows = [],
  sortKey,
  sortDir = 'asc',
  onSort,
  minWidth = 900,
  rowHeight = 36,
  emptyState,
  style: extra,
}) {
  const template = columns
    .map((c) => (c.width != null ? (typeof c.width === 'number' ? c.width + 'px' : c.width) : '1fr'))
    .join(' ');

  return (
    <div style={{ overflowX: 'auto', overflowY: 'auto', ...extra }}>
      <div style={{ minWidth: minWidth + 'px' }}>
        {/* sticky header */}
        <div style={{
          position: 'sticky',
          top: 0,
          zIndex: 5,
          display: 'grid',
          gridTemplateColumns: template,
          background: 'var(--color-surface-hover, #23272f)',
          borderBottom: '2px solid var(--color-border-default, #2a2f37)',
        }}>
          {columns.map((col, i) => {
            const active = col.sortable && col.key != null && col.key === sortKey;
            return (
              <span
                key={col.key != null ? col.key : i}
                onClick={col.sortable && onSort && col.key != null ? () => onSort(col.key) : undefined}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  padding: '8px',
                  fontSize: '9px',
                  fontWeight: 700,
                  letterSpacing: '.5px',
                  textTransform: 'uppercase',
                  color: active ? 'var(--color-text-secondary, #9aa3b1)' : 'var(--color-text-tertiary, #646d7a)',
                  textAlign: col.align || 'left',
                  cursor: col.sortable && onSort ? 'pointer' : 'default',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {col.label}
                {active && (sortDir === 'asc' ? <ArrowUpIcon size={11} /> : <ArrowDownIcon size={11} />)}
              </span>
            );
          })}
        </div>

        {/* rows / empty */}
        {rows.length === 0 && emptyState
          ? emptyState
          : rows.map((r, i) => (
              <Row key={r.id != null ? r.id : i} columns={columns} row={r} template={template} index={i} rowHeight={rowHeight} />
            ))}
      </div>
    </div>
  );
}
