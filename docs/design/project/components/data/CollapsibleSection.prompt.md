Accordion section with a rotating chevron + ALLCAPS header and an optional header action. Builds the inspector's stacked sections (Live page, Proxy verification, Proxy, Identity & emulation, Session & resources).

```jsx
<CollapsibleSection label="PROXY VERIFICATION" action={{ label: 'Re-test', onClick: retest }}>
  {/* KeyValueRows, verify status block, checklist… */}
</CollapsibleSection>

<CollapsibleSection label="PROXY" action={{ label: 'Edit', onClick: editProxy }}>
  …
</CollapsibleSection>
```

A single **ChevronDownIcon** (Lucide, size 12) leads the header and rotates -90° when collapsed (never a separate right-chevron glyph). Header label uses the wide-tracking caps treatment (like **SectionLabel**); the optional `action` is a right-aligned 600/11px accent link. Works uncontrolled (`defaultOpen`) or controlled (`open` + `onToggle`). Each section draws a top divider so they stack flush in the inspector's scroll area (header padding 10px 12px, body `0 12px 13px`). Put **KeyValueRow**s inside for the common detail layout.
