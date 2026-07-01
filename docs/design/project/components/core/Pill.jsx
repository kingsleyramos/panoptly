import React from 'react';

// The current primitive is a small capsule chip: a variant + a color + children.
// `color` sets the `--pill-c` CSS var; each variant reads it differently.
//   solid   — fill = --pill-c (default --accent-strong), white text.
//   outline — --pill-c/--accent text + 55%-alpha colored border, transparent bg.
//   soft    — 16%-alpha tint of --pill-c/--accent bg + colored text. (default)
function withAlpha(color, alpha) {
  // doc-only helper; the shipped CSS uses color-mix() on --pill-c.
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

export function Pill({
  variant = 'soft',
  color,
  children,
  style: extra,
}) {
  const c = color || 'var(--accent, #3b9bff)';
  const strong = color || 'var(--accent-strong, #1f6feb)';

  const variantStyle =
    variant === 'solid'
      ? { background: strong, color: '#fff', border: '1px solid transparent' }
      : variant === 'outline'
        ? { background: 'transparent', color: c, border: `1px solid ${withAlpha(c, 0.55)}` }
        : { background: withAlpha(c, 0.16), color: c, border: '1px solid transparent' };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        height: '18px',
        padding: '0 7px',
        borderRadius: 'var(--radius-pill, 999px)',
        fontSize: '10.5px',
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        ...variantStyle,
        ...extra,
      }}
    >
      {children}
    </span>
  );
}
