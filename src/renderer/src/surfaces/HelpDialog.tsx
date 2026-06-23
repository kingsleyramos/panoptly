import * as React from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Text,
  Divider,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import { Dismiss24Regular } from '@fluentui/react-icons'

export interface HelpDialogProps {
  open: boolean
  onClose: () => void
}

const useStyles = makeStyles({
  surface: { maxWidth: '760px', width: '90vw' },
  content: { maxHeight: '70vh', overflowY: 'auto' },
  lede: {
    color: tokens.colorNeutralForeground2,
    lineHeight: tokens.lineHeightBase300,
  },
  section: { marginTop: tokens.spacingVerticalXL },
  sectionTitle: {
    display: 'block',
    marginBottom: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalXS,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground3,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightSemibold,
  },
  body: { color: tokens.colorNeutralForeground2, lineHeight: tokens.lineHeightBase300 },
  list: {
    margin: `${tokens.spacingVerticalXS} 0`,
    paddingLeft: tokens.spacingHorizontalXL,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXXS,
    color: tokens.colorNeutralForeground2,
  },
  row: {
    display: 'flex',
    gap: tokens.spacingHorizontalM,
    marginBottom: tokens.spacingVerticalXS,
    alignItems: 'baseline',
  },
  rowLabel: {
    minWidth: '152px',
    flexShrink: 0,
    color: tokens.colorNeutralForeground1,
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase200,
  },
  rowBody: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200 },
  code: {
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusSmall,
    padding: `1px 6px`,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorBrandForeground2,
  },
  pre: {
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    margin: `${tokens.spacingVerticalS} 0`,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorBrandForeground2,
    lineHeight: tokens.lineHeightBase300,
    overflowX: 'auto',
  },
  kbd: {
    display: 'inline-block',
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderBottomWidth: '2px',
    borderRadius: tokens.borderRadiusSmall,
    padding: `0 6px`,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase100,
    color: tokens.colorNeutralForeground2,
  },
  ok: { color: tokens.colorStatusSuccessForeground1, fontWeight: tokens.fontWeightSemibold },
  warn: { color: tokens.colorStatusWarningForeground1, fontWeight: tokens.fontWeightSemibold },
  bad: { color: tokens.colorStatusDangerForeground1, fontWeight: tokens.fontWeightSemibold },
  footer: {
    marginTop: tokens.spacingVerticalXL,
    paddingTop: tokens.spacingVerticalM,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground4,
    fontSize: tokens.fontSizeBase200,
  },
  strong: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
})

type Styles = ReturnType<typeof useStyles>

function Section({
  styles,
  title,
  children,
}: {
  styles: Styles
  title: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className={styles.section}>
      <Text className={styles.sectionTitle}>{title}</Text>
      <div className={styles.body}>{children}</div>
    </div>
  )
}

function Row({
  styles,
  label,
  children,
}: {
  styles: Styles
  label: string
  children: React.ReactNode
}): JSX.Element {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowBody}>{children}</span>
    </div>
  )
}

/**
 * In-app user guide. Replaces the previous standalone native help window so the
 * guide shares the app theme; `App` hides the native cell views while it is open
 * (the same treatment the Settings dialog gets) so the modal isn't occluded.
 */
export function HelpDialog({ open, onClose }: HelpDialogProps): JSX.Element {
  const styles = useStyles()
  const C = ({ children }: { children: React.ReactNode }): JSX.Element => (
    <code className={styles.code}>{children}</code>
  )
  const K = ({ children }: { children: React.ReactNode }): JSX.Element => (
    <kbd className={styles.kbd}>{children}</kbd>
  )
  const B = ({ children }: { children: React.ReactNode }): JSX.Element => (
    <span className={styles.strong}>{children}</span>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(_e, d) => {
        if (!d.open) onClose()
      }}
    >
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle
            action={
              <Button
                appearance="subtle"
                aria-label="Close"
                icon={<Dismiss24Regular />}
                onClick={onClose}
              />
            }
          >
            Panoptly — User Guide
          </DialogTitle>

          {/* M18 — the scroll region must be keyboard-focusable so a keyboard-only
              user can scroll the guide (WCAG 2.1.1). */}
          <DialogContent className={styles.content} tabIndex={0} role="region" aria-label="User guide content">
            <Text className={styles.lede}>
              A multi-browser grid tool that opens many fully isolated browser
              sessions in one window. Each cell has its own proxy, cookies, and
              session — completely separate from every other cell. Use it to test
              websites across many proxy exit IPs simultaneously.
            </Text>

            <Section styles={styles} title="Quick Start">
              <ol className={styles.list}>
                <li>
                  Set <B>Rows</B> and <B>Cols</B> in the toolbar to define your
                  grid size.
                </li>
                <li>
                  Type a URL in the <B>Quick Launch</B> field (e.g.{' '}
                  <C>https://example.com</C>).
                </li>
                <li>
                  Click <B>Quick Launch</B> to open that URL in every empty cell.
                </li>
                <li>
                  Or open the <B>Config</B> panel: import proxies + URLs, then
                  click <B>Launch / Navigate All</B>.
                </li>
              </ol>
            </Section>

            <Section styles={styles} title="Menu Bar">
              <Row styles={styles} label="File → Save / Save As / Open Workspace">
                A <B>Workspace</B> is the one saved-arrangement concept (it
                replaces the separate Session / Pool / Workspace ideas). Standard
                document commands: <B>Save</B> (<K>Ctrl+S</K>) writes the whole
                workspace to the current file (prompts the first time);{' '}
                <B>Save As…</B> (<K>Ctrl+Shift+S</K>) writes a new file;{' '}
                <B>Open Workspace…</B> (<K>Ctrl+O</K>) reads one back (cells return
                parked). <B>Export Workspace…</B> opens a dialog to tick exactly
                which fields travel (URLs, proxy endpoints, mobile emulation) into
                a file to share. Proxy <B>passwords are never written to any
                file</B> — they're kept in your OS credential store and re-attached on
                relaunch. A failed save / bad file shows an error and never wipes
                your current grid.
              </Row>
              <Row styles={styles} label="File → Workspaces">
                Save the current arrangement under a name and reopen it in one
                click (no file dialog); restored cells return parked. The list is
                stored by the app (no proxy passwords — those stay in your OS
                credential store) and is migrated from older builds automatically.
              </Row>
              <Row styles={styles} label="Restore last session">
                Reopens your last arrangement on startup (cells return parked) and
                remembers the launch bar's URL + proxies — so an accidental close is
                recoverable. On by default; toggle in <B>Settings → General</B>.
              </Row>
              <Row styles={styles} label="File → Export Results">
                Opens a dialog to pick which columns (exit IP, location, status, …)
                and which format (<B>CSV</B>, <B>TSV</B>, or <B>JSON</B>) to write,
                then saves the per-cell results table to a file.
              </Row>
              <Row styles={styles} label="File → Settings">
                Configure the Proxy verification URL (the endpoint used to detect
                each cell&apos;s exit IP), and more.{' '}
                <K>Ctrl+,</K>
              </Row>
              <Row styles={styles} label="Cells → Verify / Reload">
                Re-verify or reload every live cell. <K>Ctrl+Shift+E</K> /{' '}
                <K>Ctrl+Shift+R</K>
              </Row>
              <Row styles={styles} label="Layout → Presets">
                Jump to a common layout: 1×1, 2×3, 3×4, 5×6. <K>Ctrl+1–6</K>
              </Row>
              <Row styles={styles} label="View toggles">
                Show proxy labels, toggle the per-cell browser bars, choose table
                columns, or enter fullscreen.
              </Row>
              <Row styles={styles} label="Help → User Guide">
                Opens this guide. <K>F1</K>
              </Row>
            </Section>

            <Section styles={styles} title="Config Panel">
              Open with the <B>Config</B> toggle. The table always lists every
              grid slot.
              <ul className={styles.list}>
                <li>
                  <B>Proxies ▾ / URLs ▾</B> — paste a list (one per line); line 1
                  → cell 1, and so on. Apply fills the matching column.
                </li>
                <li>
                  <B>Proxy pools</B> — inside <B>Proxies ▾</B>, save the current
                  list as a named pool and reload it later, or{' '}
                  <B>Import file…</B> / <B>Export file</B> a <C>.txt</C>/
                  <C>.csv</C> of proxies (<C>#</C> and <C>//</C> lines are
                  comments). Pools are de-duplicated and persist between sessions;
                  a saved pool keeps the <B>endpoint</B> only — the password is
                  kept in your OS credential store and re-attached on launch. <B>Test</B>
                  probes each proxy before launch (exit-IP · latency, or a
                  failure reason).
                </li>
                <li>
                  <B>Launch / Navigate All</B> — applies every row&apos;s proxy +
                  URL: valid-proxy rows launch/relaunch, URL-only rows navigate
                  live cells or launch empty ones direct.
                </li>
                <li>
                  <B>Proxy / URL columns</B> — editable; press <K>Enter</K> to
                  relaunch (proxy) or navigate (URL) that cell.
                </li>
                <li>
                  <B>Proxy Status</B> — <span className={styles.ok}>Verified</span>
                  , <span className={styles.bad}>Unreachable</span> (hover for
                  detail), or <span className={styles.warn}>Checking…</span>
                </li>
                <li>
                  <B>Browser</B> — <span className={styles.ok}>live</span> /{' '}
                  <span className={styles.warn}>loading</span> /{' '}
                  <span className={styles.bad}>error</span> / empty.
                </li>
              </ul>
              <B>Hover highlighting:</B> hover a table row to highlight the
              matching grid cell with a brand border, and vice versa.
            </Section>

            <Section styles={styles} title="Per-Cell Browser Chrome">
              Each live cell has a compact strip at the top:
              <ul className={styles.list}>
                <li>
                  <B>← →</B> back / forward · <B>⟳</B> reload — click the chevron
                  (or right-click) for hard reload, clear-cookies &amp; relaunch.
                </li>
                <li>
                  <B>URL bar</B> — shows the current page; edit and press{' '}
                  <K>Enter</K> to navigate.
                </li>
                <li>
                  <B>IP badge</B> — verified exit IP + geo; click to copy. An
                  unreachable proxy is flagged here, with its failure reason.
                </li>
                <li>
                  <B>Shield ✓</B> — re-verify this cell&apos;s proxy without
                  relaunching (also under the <B>⋯</B> menu as{' '}
                  <B>Re-verify proxy</B>).
                </li>
                <li>
                  <B>Mute</B> toggles cell audio · <B>✕</B> closes the cell and
                  destroys its session.
                </li>
              </ul>
            </Section>

            <Section styles={styles} title="Rendering &amp; Viewport">
              Toolbar controls that apply to every live cell:
              <ul className={styles.list}>
                <li>
                  <B>📱 Mobile</B> / <B>🖥 Desktop</B> — force a mobile or desktop
                  user-agent (and, for mobile, device metrics).
                </li>
                <li>
                  <B>Viewport</B> (<C>Auto</C> / <C>1440</C> / custom) — render the
                  page at a target width and scale it to fit the cell, so a full
                  desktop layout previews inside a small tile. <C>Auto</C> uses the
                  cell&apos;s own width. The choice persists across restarts.
                </li>
                <li>
                  <B>Location</B> (globe) — spoof every cell&apos;s browser
                  geolocation + locale (<C>Accept-Language</C>) to a chosen city.
                  Note: this is the <B>browser</B> signal only — IP-based geo still
                  follows the proxy exit IP.
                </li>
                <li>
                  <B>Per-cell override</B> — a cell&apos;s <B>⋯</B> menu has{' '}
                  <B>Cell viewport…</B> and <B>Cell zoom…</B> to override the global
                  viewport / zoom for just that cell.
                </li>
              </ul>
            </Section>

            <Section styles={styles} title="Mirror / Co-pilot mode">
              Toggle the <B>cursor button</B> in the toolbar (needs at least two
              live cells) to drive one cell and have the rest follow.
              <ul className={styles.list}>
                <li>
                  <B>Leader &amp; followers</B> — the leader has a solid ring +{' '}
                  <B>LEADER</B> pill; followers a dashed ring. Click <B>Take lead</B> on a
                  follower (or click into it) to take the wheel.
                </li>
                <li>
                  <B>Live cursor</B> — your pointer over the leader appears as a{' '}
                  <B>gliding ghost cursor</B> in every follower, smoothed per-cell
                  and mapped to each cell&apos;s own size.
                </li>
                <li>
                  <B>Live scroll</B> — scrolling the leader scrolls every follower in
                  sync, eased per-cell so different content heights still track.
                </li>
                <li>
                  <B>Click mirroring</B> — clicking the leader clicks the{' '}
                  <B>same element</B> in every follower (matched by selector, not
                  pixel), delivered as a trusted event so sites still respond.
                </li>
                <li>
                  <B>Typing mirroring</B> — typing into a field on the leader types
                  the same text into the matching field in every follower.
                </li>
                <li>
                  <B>Nav broadcast</B> — Back / Forward (toolbar) and Reload All hit
                  every cell at once.
                </li>
                <li>
                  <B>Followers are input-locked</B> while mirroring (a click just
                  promotes them). It mirrors{' '}
                  <B>actions, not logins</B> — each cell keeps its own session/proxy.
                </li>
              </ul>
            </Section>

            <Section styles={styles} title="Proxy Formats">
              Paste proxies one per line. Three forms are accepted:
              <pre className={styles.pre}>
                {`user:pass@host:port      (@ separator)
host:port:user:pass      (colon separated)
host:port                (unauthenticated)
socks5://user:pass@host:port   (scheme prefix:
https://host:port               http/https/socks5/socks4)`}
              </pre>
              Invalid lines are flagged per-row and skipped — they never fail the
              whole batch.
            </Section>

            <Section styles={styles} title="Proxy Verification">
              When a cell launches, Panoptly fetches the <B>Proxy verification URL</B>{' '}
              (default <C>https://ipapi.co/json/</C>) through that cell&apos;s own
              proxy session to confirm the proxy works and reveal its exit IP and
              location. Results appear in the cell chrome and the Config table; use{' '}
              <B>Cells → Verify all proxies</B> to re-run.
            </Section>

            <Section styles={styles} title="Parked Cells">
              Shrinking the grid <B>parks</B> excess cells — their session is
              preserved but suspended. A bar at the bottom of the window reports
              parked cells; open <B>Manage</B> to <B>Restore</B> one into an empty
              slot or <B>Destroy</B> it. Growing the grid back auto-restores parked
              cells at their original slot.
            </Section>

            <Divider />
            <Text className={styles.footer}>
              Panoptly · Press <K>F1</K> to reopen this guide · Press{' '}
              <K>Esc</K> or click outside to close.
            </Text>
          </DialogContent>

          <DialogActions>
            <Button appearance="primary" onClick={onClose}>
              Close
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
