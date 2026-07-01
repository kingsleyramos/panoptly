The uppercase structural micro-heading that titles rail groups, inspector sections, and modal subsections. Renders a single `<span class="section-label">`.

```jsx
<SectionLabel>PROXY POOLS</SectionLabel>
<SectionLabel>BROWSER STATUS</SectionLabel>
<SectionLabel>VIEWPORT PRESETS</SectionLabel>
```

Uppercase, font weight 700, 9.5px/1, letter-spacing 0.5px, color `--faint` (tertiary). Tracking is fixed at 0.5px — there is no `tracking` prop. The component renders only the label type: it adds no icon or divider line, and the surrounding head/layout (spacing before the group's content) stays with the caller.
