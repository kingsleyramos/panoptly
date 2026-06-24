Inline alert / callout box for in-context status, warnings, and security notes. Used throughout the modals: import overflow warning, export secrets warnings, credential-store reassurance, missing-credentials note, and the rail's "credential store available" banner.

```jsx
<Banner type="warning">If cells exceed grid capacity, extras will be parked.</Banner>
<Banner type="danger" title="Usernames and passwords will be written in plaintext.">This file becomes a secrets file — share only over a trusted channel.</Banner>
<Banner type="secure" title="Passwords excluded.">Credentials stay in your system credential store; whoever opens this file re-enters them.</Banner>
<Banner type="success" icon="✓" align="center">System credential store available</Banner>
```

**Types** map to color + default icon: `info` ℹ blue, `success` ✓ green, `warning` ⚠ amber, `danger` ⚠ red, `secure` ⚷ green (the credential-store padlock motif). The `title` renders as a bold colored lead-in; the rest is secondary text. This is the static, in-flow counterpart to **Toast** (which is transient and floats). Use `danger` for anything that exposes secrets — it is a load-bearing safety signal in Panoptly.
