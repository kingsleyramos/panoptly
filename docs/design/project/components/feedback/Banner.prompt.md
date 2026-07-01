Inline alert / callout box for in-context status, warnings, and security notes. A **composed CSS pattern** (1px border + tinted background over the design tokens), not a `ui/` primitive — used throughout the modals: import overflow warning, export secrets warnings, credential-store reassurance, and the missing-credentials note.

```jsx
<Banner type="warning">If cells exceed grid capacity, extras will be parked.</Banner>
<Banner type="danger" title="Usernames and passwords will be written in plaintext.">This file becomes a secrets file — share only over a trusted channel.</Banner>
<Banner type="secure" title="Passwords excluded.">Credentials stay in your system credential store; whoever opens this file re-enters them.</Banner>
<Banner type="success" align="center">System credential store available</Banner>
```

**Types** map to a color + default **Lucide** icon: `info` **InfoIcon** accent, `success` **CheckIcon** green, `warning` **WarningIcon** amber, `danger` **WarningIcon** red, `secure` **ShieldIcon** green (the credential-store motif). The `title` renders as a bold colored lead-in; the rest is secondary text. This is the static, in-flow counterpart to **Toast** (transient + floating). Use `danger` for anything that exposes secrets — it is a load-bearing safety signal in Panoptly. Colored by intent: red for cleartext-password / DANGER warnings, green for "passwords excluded" reassurance, amber for a cred-store-unavailable note.
