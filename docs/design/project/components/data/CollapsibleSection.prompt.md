Accordion section with a chevron + ALLCAPS header and an optional header action. Builds the inspector's stacked sections (Live Page, Proxy Verification, Proxy, Identity & Emulation, Session & Resources).

```jsx
<CollapsibleSection label="PROXY VERIFICATION" action={{ label: 'Re-test', onClick: retest }}>
  {/* KeyValueRows, status block, checklist… */}
</CollapsibleSection>

<CollapsibleSection label="PROXY" action={{ label: 'Edit', onClick: editProxy }}>
  …
</CollapsibleSection>
```

The header chevron rotates between open (▾) and collapsed (▸). Header label uses the wide-tracking caps treatment (like **SectionLabel**); the optional `action` is a right-aligned accent link. Works uncontrolled (`defaultOpen`) or controlled (`open` + `onToggle`). Each section draws a bottom divider so they stack flush in the inspector's scroll area. Put **KeyValueRow**s inside for the common detail layout.
