import React from 'react'

interface Props {
  onClose: () => void
}

export default function HelpModal({ onClose }: Props): JSX.Element {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#12122a', border: '1px solid #3a3a6a', borderRadius: 8,
          width: 680, maxHeight: '80vh', overflow: 'auto',
          padding: 28, color: '#c8c8e8', fontSize: 13, lineHeight: 1.6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 18, color: '#e8e8ff' }}>Panoptly — User Guide</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        <Section title="What is Panoptly?">
          Panoptly is a QA tool that displays a grid of fully-functional, independently-proxied browsers in a single window.
          Each cell is a real browser with its own proxy, cookies, and session — completely isolated from every other cell.
          Use it to test websites across many different proxy exit IPs simultaneously.
        </Section>

        <Section title="Quick Start">
          <ol style={{ margin: '4px 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <li>Set the number of <b>Rows</b> and <b>Cols</b> in the toolbar to define your grid.</li>
            <li>Type a URL in the toolbar URL field (e.g. <code>https://example.com</code>).</li>
            <li>Click <b>⚡ Launch All</b> to open that URL in every cell with a direct (no-proxy) connection.</li>
            <li>Or open <b>☰ Config</b>, paste proxies in the <b>Proxies ▾</b> import, set a URL, and click <b>Apply All to Grid</b> to fan out proxies to all cells.</li>
          </ol>
        </Section>

        <Section title="Toolbar Controls">
          <Row label="Rows / Cols">Number of grid rows and columns. Change and press Enter (or click away) to resize instantly. Shrinking parks excess cells; growing remounts them.</Row>
          <Row label="Proxy field">A single proxy line to use with ⚡ Launch All. Formats: <code>user:pass@host:port</code> or <code>host:port:user:pass</code> or <code>host:port</code>.</Row>
          <Row label="URL field">The URL to load when using ⚡ Launch All.</Row>
          <Row label="⚡ Launch All">Opens the URL in every grid slot. If a proxy is typed, every cell uses that proxy. If no proxy, existing live cells just navigate to the new URL; empty cells open with a direct connection.</Row>
          <Row label="📱 Mobile">Toggles mobile emulation: switches user-agent to iPhone and enables device emulation (390×844 viewport). Green = enabled.</Row>
          <Row label="💾 Save / 📂 Load">Save the current grid layout, cell proxies, and URLs to a JSON file. Load restores a saved session — cells come back as parked (dormant) for you to remount.</Row>
          <Row label="☰ Config">Opens/closes the configuration panel below the toolbar.</Row>
          <Row label="⚙ Settings">Configure the IP Echo URL (the endpoint used to verify proxy exit IPs).</Row>
          <Row label="❓ Help">This guide.</Row>
        </Section>

        <Section title="Config Panel">
          Open with <b>☰ Config</b>. The table always shows every grid slot.
          <br /><br />
          <Row label="Proxies ▾">Opens an import dialog. Paste a list of proxies (one per line). Line 0 → slot 0, line 1 → slot 1, etc. Click <b>Apply to Table</b> to fill the Proxy column for each row.</Row>
          <Row label="URLs ▾">Same as Proxies ▾ but for URLs.</Row>
          <Row label="Apply All to Grid">Applies every row's proxy + URL to the corresponding cell. Rows with a valid proxy launch/relaunch the cell. Rows with only a URL navigate live cells or launch empty ones directly.</Row>
          <br />
          <b>Table columns:</b>
          <ul style={{ margin: '4px 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <li><b>#</b> — Slot index (0-based).</li>
            <li><b>Proxy</b> — Editable proxy field. Press Enter to relaunch the cell with the new proxy.</li>
            <li><b>IP / Geo</b> — The verified exit IP and location (City, Region, Country) after proxy verification.</li>
            <li><b>Proxy Status</b> — <span style={{color:'#22c55e'}}>● Verified</span> (proxy works, IP confirmed), <span style={{color:'#ef4444', fontWeight:700}}>● Unreachable</span> (proxy verification failed — hover for details), <span style={{color:'#f59e0b'}}>● Checking…</span> (verifying).</li>
            <li><b>URL</b> — Editable URL field. Press Enter to navigate the live cell immediately.</li>
            <li><b>Browser</b> — <span style={{color:'#22c55e'}}>● live</span> / <span style={{color:'#f59e0b'}}>● loading</span> / <span style={{color:'#ef4444'}}>● error</span> / empty.</li>
            <li><b>Quick Actions</b> — ← back, → forward, ⟳ reload, ✕ close for live cells; <b>+ Launch</b> for empty cells.</li>
          </ul>
          <br />
          <b>Hover highlighting:</b> hover a table row to highlight the matching browser cell with a blue border, and vice versa.
        </Section>

        <Section title="Per-Cell Browser Chrome">
          Each live cell has a 32px strip at the top:
          <ul style={{ margin: '4px 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <li><b>← →</b> — Back and forward navigation.</li>
            <li><b>⟳ ▾</b> — Reload (left = normal reload). Click ▾ for options: Hard reload, Hard + clear cookies, Clear all & reload.</li>
            <li><b>URL bar</b> — Shows the current page URL. Click to edit and press Enter to navigate.</li>
            <li><b>IP badge</b> — Shows the verified exit IP of the proxy. <b>✗ Unreachable</b> means verification failed.</li>
            <li><b>✓</b> — Re-run proxy verification for this cell.</li>
            <li><b>↺ ▾</b> — Relaunch: Fresh session (clean, no cookies) or Reuse session (keeps cookies from the persist: partition).</li>
            <li><b>✕</b> — Close the cell completely (destroys session).</li>
          </ul>
        </Section>

        <Section title="Proxy Formats">
          Paste proxies one per line. Two formats are accepted:
          <pre style={{ background: '#0a0a1e', padding: '8px 12px', borderRadius: 4, fontSize: 11, margin: '6px 0' }}>
{`user:pass@host:port      (@ separator)
host:port:user:pass      (colon separated)
host:port                (unauthenticated)`}
          </pre>
          Invalid lines are flagged per-row and skipped — they never fail the whole batch.
        </Section>

        <Section title="Proxy Verification">
          When a cell launches, Panoptly automatically fetches the <b>IP Echo URL</b> (default: <code>https://ipapi.co/json/</code>) through the cell's own proxy session. This confirms the proxy works and reveals its real exit IP and location. Results appear in the cell chrome and in the Config Panel table. To re-verify manually, click <b>✓</b> in the cell chrome.
        </Section>

        <Section title="Parked Cells">
          When the grid shrinks, excess cells are <b>parked</b> — their session is preserved but the browser is suspended. A tray at the bottom of the window lists parked cells. Click <b>↩ Remount</b> to restore a parked cell into an empty slot, or <b>✕ Destroy</b> to permanently close it. Growing the grid back automatically remounts parked cells at their original slot.
        </Section>

        <Section title="Save / Load Sessions">
          <b>💾 Save</b> writes a <code>.json</code> file containing the grid layout, cell proxies, and current URLs. If parked cells exist, you'll be asked to confirm before saving (they are preserved in the file). <b>📂 Load</b> restores a session — all cells come back as parked/dormant; use ↩ Remount or Apply All to activate them. Session files are saved to <code>%APPDATA%\Panoptly\sessions\</code> by default.
        </Section>

        <div style={{ marginTop: 20, color: '#4a4a6a', fontSize: 11, borderTop: '1px solid #2a2a3a', paddingTop: 12 }}>
          Panoptly v0.1.0 · Close this dialog by pressing Escape or clicking outside.
        </div>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <div style={{ marginBottom: 18 }}>
      <h3 style={{ margin: '0 0 6px', fontSize: 13, color: '#9090e0', borderBottom: '1px solid #2a2a4a', paddingBottom: 4 }}>{title}</h3>
      <div style={{ color: '#b0b0d0' }}>{children}</div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }): JSX.Element {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
      <span style={{ color: '#8888c8', minWidth: 130, flexShrink: 0, fontWeight: 600 }}>{label}</span>
      <span style={{ color: '#b0b0d0' }}>{children}</span>
    </div>
  )
}
