import { type ReactNode } from 'react'
import { Dialog, DialogContent, Button } from '../ui'
import {
  ReloadIcon,
  MuteIcon,
  CloseIcon,
  ParkIcon,
  SoloIcon,
  SearchIcon,
  SettingsIcon,
  PointerIcon,
  ChevronDownIcon,
  OverrideMarkIcon,
  type LucideIcon,
} from '../ui/icons'
import './help.css'

export interface HelpDialogProps {
  open: boolean
  onClose: () => void
}

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className="help__section">
      <span className="help__section-title">{title}</span>
      <div className="help__body">{children}</div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="help__row">
      <span className="help__row-label">{label}</span>
      <span className="help__row-body">{children}</span>
    </div>
  )
}

/**
 * In-app user guide (F1). Content tracks the redesigned UI (flat toolbar +
 * left WORKSPACE rail + right inspector + Grid/Split/Table views); `App` hides
 * the native cell views while it is open so the modal isn't occluded. Icons are
 * drawn from the central registry (../ui/icons) so they match the real chrome.
 */
export function HelpDialog({ open, onClose }: HelpDialogProps): JSX.Element {
  const C = ({ children }: { children: ReactNode }): JSX.Element => <code className="help__code">{children}</code>
  const K = ({ children }: { children: ReactNode }): JSX.Element => <kbd className="help__kbd">{children}</kbd>
  const B = ({ children }: { children: ReactNode }): JSX.Element => <span className="help__strong">{children}</span>
  // Inline icon matching a real button in the chrome.
  const I = ({ icon: Icon }: { icon: LucideIcon }): JSX.Element => <Icon size={13} className="help__icon" aria-hidden />

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <DialogContent
        title="Panoptly user guide"
        width={760}
        footer={
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        }
      >
        {/* The scroll region must be keyboard-focusable so a keyboard-only user
            can scroll the guide (WCAG 2.1.1 keyboard accessibility). */}
        <div className="help__scroll" tabIndex={0} role="region" aria-label="User guide content">
          <p className="help__lede">
            A multi-browser grid tool that opens many fully isolated browser
            sessions in one window. Each cell has its own proxy, cookies, and
            session, completely separate from every other cell. Use it to test
            websites across many proxy exit IPs simultaneously.
          </p>

          <Section title="Quick Start">
            <ol className="help__list">
              <li>
                Click <B>Launch</B> in the toolbar to open the <B>Launch from list</B>{' '}
                sheet. Paste your URLs and (optionally) proxies — one per line, line 1 →
                cell 1 — set the grid <B>columns × rows</B>, and launch them all at once.
              </li>
              <li>
                Or build the grid by hand: use the <B>+ Add cell</B> on the first empty
                pad to add an empty cell, then give it a URL and proxy in the right{' '}
                <B>inspector</B>.
              </li>
              <li>
                Size the grid from the <B>sizing</B> menu in the view bar
                (<I icon={ChevronDownIcon} /> next to <B>Fit</B>): set columns × rows and
                pick how overflow is handled (<B>Fit</B>, <B>Pages</B>, or <B>Snap-scroll</B>).
              </li>
            </ol>
          </Section>

          <Section title="The Toolbar">
            The flat toolbar across the top carries the workspace name and every
            app-wide action (there is no in-window menu bar; the keyboard shortcuts
            below still work anywhere):
            <ul className="help__list">
              <li>
                <B>Launch</B>: opens the <B>Launch from list</B> sheet. Its chevron
                (<I icon={ChevronDownIcon} />) holds <B>Reset grid…</B>, which closes
                every cell back to a blank grid — parked cells included, and their
                saved sessions are deleted. Your workspace name, app settings, and
                saved workspace files are untouched.
              </li>
              <li>
                <B>Verify all</B> / <B>Reload all</B> / <B>Mute all</B>: re-verify every
                proxy, reload every live cell, or silence all cell audio at once.{' '}
                <K>Ctrl+Shift+E</K> / <K>Ctrl+Shift+R</K>.
              </li>
              <li>
                <B>Mirror</B> (<I icon={PointerIcon} />): drive one cell and have the
                rest follow — see <B>Mirror / Co-pilot</B> below.
              </li>
              <li>
                <B>Emulation</B>: force a mobile or desktop user-agent, set a render{' '}
                <B>Viewport</B>, or spoof a <B>Location</B> — see <B>Rendering &amp; Viewport</B>.
              </li>
              <li>
                <B>Search cells</B> (<I icon={SearchIcon} />): filter across label, status,
                geo, exit IP, proxy host, URL, and page title; press <K>Enter</K> to pin the
                match as a grid filter.
              </li>
              <li>
                <B>Settings</B> (<I icon={SettingsIcon} />): the proxy verification URL,
                appearance / theme, restore-last-session, and more. <K>Ctrl+,</K>
              </li>
            </ul>
          </Section>

          <Section title="Workspaces &amp; the Left Rail">
            The collapsible left rail is your <B>WORKSPACE</B> home.
            <ul className="help__list">
              <li>
                <B>Workspace</B>: the one saved-arrangement concept. <B>Save</B>{' '}
                (<K>Ctrl+S</K>) re-saves the whole workspace to its file; <B>Save As…</B>{' '}
                (<K>Ctrl+Shift+S</K>) opens a dialog to <B>pick what to include</B> then write
                a new file; <B>Open Workspace…</B> (<K>Ctrl+O</K>) reads one back. Saved
                workspaces also reopen by name in one click. A failed save / bad file shows an
                error and never wipes your current grid.
              </li>
              <li>
                <B>A workspace remembers everything</B> — your cells (URLs, proxies, names,
                mute, per-cell emulation), the <B>view/table layout</B> (which view, split
                size, sidebar widths and collapse, table columns), and your behavioral{' '}
                <B>settings</B>. Open it on another machine and you pick up exactly where you
                left off. Machine-specific limits (memory governor, window size) stay local.
              </li>
              <li>
                <B>Export…</B> writes a shareable copy and lets you <B>tick exactly which
                fields travel</B> (names, URLs, proxies, emulation, session mode, settings) —
                all on by default, and your choice is remembered. Proxy{' '}
                <B>passwords stay in your OS credential store</B> by default (whoever opens the
                file re-enters them); tick <B>Proxy passwords</B> to embed them in cleartext
                so it opens elsewhere with no re-entry (anyone with the file can then read them).
              </li>
              <li>
                <B>Parked</B>: suspended cells set aside out of the grid (see <B>Parked
                Cells</B>).
              </li>
              <li>
                <B>Restore last session</B>: reopens your last arrangement on startup —
                cells that were live reopen <B>live</B> (reconnecting through their
                proxies immediately); only cells you had parked come back parked. An
                accidental close is recoverable. Toggle it in{' '}
                <B>Settings → General</B>.
              </li>
            </ul>
          </Section>

          <Section title="Views: Grid, Split &amp; Table">
            The view bar switches the main area between three views:
            <ul className="help__list">
              <li>
                <B>Grid</B>: the live browser cells. They pack in order, so closing a
                middle cell shifts the rest forward; trailing empty pads carry the{' '}
                <B>+ Add cell</B> affordance.
              </li>
              <li>
                <B>Table</B>: one row per cell with its status, result, label, proxy, exit
                IP, geo, latency, and URL. Click a field to <B>edit it inline</B> (label,
                proxy, URL — <K>Enter</K> commits and relaunches / navigates that cell);
                row actions reload, solo, mute, park, or close. <B>Columns</B> chooses
                which columns show and their order.
              </li>
              <li>
                <B>Split</B>: the table over the live grid, divided by a draggable bar.
              </li>
              <li>
                <B>Grid sizing</B>: the <B>Fit</B> menu sets <B>columns × rows</B> and the
                overflow behaviour — <B>Fit</B> (everything on one screen, cells shrink),{' '}
                <B>Pages</B> (whole cells, flip a screen at a time), or <B>Snap-scroll</B>{' '}
                (scroll, snapping to complete rows / columns), plus the scroll direction.
                Presets are also on <K>Ctrl+1</K> (1×1), <K>Ctrl+2</K> (2×2),{' '}
                <K>Ctrl+3</K> (3×4), <K>Ctrl+6</K> (5×6).
              </li>
              <li>
                <B>Select</B>: multi-select cells (in either Grid or Table) for bulk
                actions from the bottom bar.
              </li>
            </ul>
          </Section>

          <Section title="The Inspector">
            The collapsible right panel shows everything about the selected cell:
            <ul className="help__list">
              <li>
                <B>Nav &amp; actions</B>: back / forward, reload (the chevron offers hard
                reload, clear-cookies, and relaunch), solo, mute, park, and close.
              </li>
              <li>
                <B>Verification</B>: the proxy result — verified exit IP + location, or the
                failure reason — with a button to re-verify without relaunching.
              </li>
              <li>
                <B>Live page</B>: the cell&apos;s current URL as an editable field
                (<K>Enter</K> loads it) with the page title beneath. For a no-URL
                placeholder, setting a URL here launches it.
              </li>
              <li>
                <B>Proxy &amp; identity</B>: the cell&apos;s proxy endpoint and session
                mode, plus per-cell overrides for <B>Viewport</B>, <B>Zoom</B>, and{' '}
                <B>Device</B> (a <I icon={OverrideMarkIcon} />-marked field overrides the
                global default).
              </li>
            </ul>
          </Section>

          <Section title="Per-Cell Browser Chrome">
            Each live cell has a compact strip at the top — back / forward, the URL
            bar, and proxy verification live in the <B>inspector</B>, not here:
            <ul className="help__list">
              <li>
                <B>Status dot</B> + <B>name</B>: a colour-coded status light and the
                cell&apos;s label; hover the name to see its current URL.
              </li>
              <li>
                <B>Leak warning</B>: if a cell ends up on your real IP (no proxy in use),
                the strip flags it here with that IP.
              </li>
              <li>
                Action buttons: <I icon={ReloadIcon} /> reload (hard reload,
                clear-cookies, and relaunch live in the inspector's reload menu),{' '}
                <I icon={SoloIcon} /> solo,{' '}
                <I icon={MuteIcon} /> mute, <I icon={ParkIcon} /> park, and{' '}
                <I icon={CloseIcon} /> close (destroys the cell and its session).
              </li>
            </ul>
          </Section>

          <Section title="Rendering &amp; Viewport">
            Toolbar emulation controls that apply to every live cell:
            <ul className="help__list">
              <li>
                <B>Mobile</B> / <B>Desktop</B>: force a mobile or desktop user-agent
                (and, for mobile, device metrics).
              </li>
              <li>
                <B>Viewport</B> (<C>Auto</C> / <C>1440</C> / custom): render the page at a
                target width and scale it to fit the cell, so a full desktop layout
                previews inside a small tile. <C>Auto</C> uses the cell&apos;s own width.
                The choice persists across restarts.
              </li>
              <li>
                <B>Location</B>: spoof every cell&apos;s browser geolocation + locale
                (<C>Accept-Language</C>) to a chosen city. Note: this is the{' '}
                <B>browser</B> signal only; IP-based geo still follows the proxy exit IP.
              </li>
              <li>
                <B>Per-cell override</B>: the inspector overrides the global viewport,
                zoom, or device for just one cell.
              </li>
            </ul>
          </Section>

          <Section title="Mirror / Co-pilot mode">
            Toggle <B>Mirror</B> (<I icon={PointerIcon} />) in the toolbar (needs at least
            two live cells) to drive one cell and have the rest follow.
            <ul className="help__list">
              <li>
                <B>Leader &amp; followers</B>: the leader has a solid ring + <B>LEADER</B>{' '}
                pill; followers a dashed ring. Click <B>Lead</B> on a follower (or
                click into it) to take the wheel.
              </li>
              <li>
                <B>Live cursor</B>: your pointer over the leader appears as a{' '}
                <B>gliding ghost cursor</B> in every follower, smoothed per-cell and
                mapped to each cell&apos;s own size.
              </li>
              <li>
                <B>Live scroll</B>: scrolling the leader scrolls every follower in sync,
                eased per-cell so different content heights still track.
              </li>
              <li>
                <B>Click mirroring</B>: clicking the leader clicks the <B>same element</B>{' '}
                in every follower (matched by selector, not pixel), delivered as a trusted
                event so sites still respond.
              </li>
              <li>
                <B>Typing mirroring</B>: typing into a field on the leader types the same
                text into the matching field in every follower.
              </li>
              <li>
                <B>Nav broadcast</B>: Back / Forward and Reload all hit every cell at once.
              </li>
              <li>
                <B>Followers are input-locked</B> while mirroring (a click just promotes
                them). It mirrors <B>actions, not logins</B>; each cell keeps its own
                session / proxy.
              </li>
            </ul>
          </Section>

          <Section title="Proxy Formats">
            Paste proxies one per line. Several forms are accepted:
            <pre className="help__pre">
              {`user:pass@host:port      (@ separator)
host:port:user:pass      (colon separated)
host:port                (unauthenticated)
socks5://user:pass@host:port   (scheme prefix:
https://host:port               http/https/socks5/socks4)`}
            </pre>
            Invalid lines are flagged per-row and skipped; they never fail the whole batch.
            Lines starting with <C>#</C> or <C>//</C> are treated as comments.
          </Section>

          <Section title="Proxy Verification">
            When a cell launches, Panoptly fetches the <B>Proxy verification URL</B>{' '}
            (default <C>https://ipapi.co/json/</C>) through that cell&apos;s own proxy
            session to confirm the proxy works and reveal its exit IP and location. Results
            appear in the cell chrome, the inspector, and the Table&apos;s status / exit-IP
            columns. Use <B>Verify all</B> in the toolbar (<K>Ctrl+Shift+E</K>) to re-run
            every cell. Panoptly is <B>fail-closed</B>: a cell whose valid proxy can&apos;t
            be reached does not silently fall back to a direct connection.
          </Section>

          <Section title="Credential store">
            Proxies that need a username + password are handled securely. The password is
            pulled out of the line and kept in your <B>OS credential store</B> — Windows{' '}
            <B>DPAPI</B>, macOS <B>Keychain</B>, or Linux <B>libsecret</B> — encrypted at
            rest and never exposed to the page or the renderer.
            <ul className="help__list">
              <li>
                <B>Saved files are share-safe by default</B>: workspaces, proxy pools, and
                exports record only the proxy <B>endpoint</B> (<C>host:port:user</C>), never the
                password — so you can hand off a workspace without leaking credentials. (The
                one exception is opt-in: ticking <B>Proxy passwords</B> in <B>Export…</B> embeds
                them in cleartext for a no-re-entry handoff — use it only for files you trust.)
              </li>
              <li>
                <B>Auto re-attach</B>: when a cell launches (or a workspace / parked cell is
                restored), the password is re-hydrated from the store by{' '}
                <C>host:port:user</C> and applied to that cell&apos;s proxy session — you
                never re-enter it.
              </li>
              <li>
                <B>Secrets stay in the main process</B>: passwords live only in the OS
                keychain and the main process; the UI only ever handles redacted lines.
              </li>
              <li>
                <B>No backend? Fail safe.</B> If the OS has no encryption backend, passwords
                are held <B>in memory for the session only and never written</B> — a password
                lost on quit beats a cleartext file on disk. <B>Settings → Credential store</B>{' '}
                shows whether the secure backend is active on your machine.
              </li>
            </ul>
          </Section>

          <Section title="Parked Cells">
            <B>Parking</B> a cell suspends it — its session is preserved but the browser
            is released — while a card <B>stays in its grid slot</B> showing why it was
            parked. Park a cell with the <I icon={ParkIcon} /> button in its chrome, its
            inspector, or its Table row; <B>Activate</B> it to remount into its slot, or{' '}
            <B>Delete</B> it to discard the saved session. Solo
            (<I icon={SoloIcon} />) temporarily expands one cell to fill the grid
            without parking the rest.
          </Section>

          <Section title="Keyboard Shortcuts">
            <Row label="Workspace">
              <K>Ctrl+S</K> Save · <K>Ctrl+Shift+S</K> Save As · <K>Ctrl+O</K> Open
            </Row>
            <Row label="Cells">
              <K>Ctrl+Shift+E</K> Verify all · <K>Ctrl+Shift+R</K> Reload all ·{' '}
              <K>Ctrl+Shift+F5</K> Hard reload all · <K>Ctrl+Shift+I</K> Copy exit IPs
            </Row>
            <Row label="Grid presets">
              <K>Ctrl+1</K> 1×1 · <K>Ctrl+2</K> 2×2 · <K>Ctrl+3</K> 3×4 · <K>Ctrl+6</K> 5×6
            </Row>
            <Row label="App">
              <K>Ctrl+,</K> Settings · <K>F1</K> this guide · <K>Esc</K> close a dialog
            </Row>
          </Section>

          <p className="help__footer">
            Panoptly · Press <K>F1</K> to reopen this guide · Press <K>Esc</K> or
            click outside to close.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
