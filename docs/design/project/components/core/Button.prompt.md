Use for all click-triggering actions in Panoptly. Every toolbar control, modal action, inspector button, and filter chip action is a Button.

```jsx
<Button variant="primary" size="lg">Launch ▾</Button>
<Button variant="secondary">Verify all</Button>
<Button variant="ghost">Mute all</Button>
<Button variant="accent-ghost">↩ Restore 3</Button>
<Button variant="danger">✕ Discard</Button>
<Button variant="primary" disabled>Disabled</Button>
```

**Variants**
- `primary` — blue fill; main CTA (Launch, Apply, Save)
- `secondary` — default; toolbar controls, inspector actions
- `ghost` — de-emphasized; destructive-adjacent (Mute all, Park)
- `danger` — red tint; destructive (Discard, Close, Clear all storage)
- `accent-ghost` — blue outline/tint; confirmations, restore actions

**Sizes**
- `sm` 26px — compact inline contexts (filter panel, parked row)
- `md` 28px — toolbar default
- `lg` 30px — prominent toolbar CTA
- `xl` 32px — modals and dialogs
