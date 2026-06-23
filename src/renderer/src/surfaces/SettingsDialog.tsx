import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Field,
  Input,
  SpinButton,
  RadioGroup,
  Radio,
  Switch,
  TabList,
  Tab,
  Text,
  InfoLabel,
  makeStyles,
  tokens,
  type SpinButtonOnChangeData,
} from '@fluentui/react-components'
import { Dismiss24Regular } from '@fluentui/react-icons'
import type { AppSettings, SessionMode } from '../../../shared/types'

export interface SettingsDialogProps {
  open: boolean
  /** Current persisted settings — reseeds the editable draft each open. */
  initial: AppSettings
  defaultIpEchoUrl: string
  /** Persist the edited settings + close (handled by the container). */
  onSave: (next: AppSettings) => void
  /** Dismiss without saving — also fires on Escape / backdrop / close button. */
  onClose: () => void
  /** Which tab to open on (deep-link, e.g. the Parked tray → Performance). Default 'general'. */
  initialTab?: 'general' | 'sessions' | 'performance' | 'verification'
}

const useStyles = makeStyles({
  surface: { maxWidth: '520px' },
  // P11 — size the tab body to the tallest tab (Performance, with the crash-
  // recovery + memory-governor groups) so Save/Cancel don't re-center when you
  // switch to a sparse tab like Verification.
  body: { minHeight: '440px' },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    marginTop: tokens.spacingVerticalL,
  },
  row: { display: 'flex', gap: tokens.spacingHorizontalL },
  grow: { flex: 1 },
  // Indented sub-option (clear-cookies under session mode) — D5.
  subOption: {
    marginLeft: tokens.spacingHorizontalXL,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
  },
  hint: {
    display: 'block',
    marginTop: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
    lineHeight: tokens.lineHeightBase200,
  },
  mono: { fontFamily: tokens.fontFamilyMonospace },
  spin: { width: '100%' },
})

type TabValue = 'general' | 'sessions' | 'performance' | 'verification'

/**
 * App settings, tabbed. The dialog owns an editable draft seeded from the
 * persisted settings on open; the container persists on Save. Purely
 * presentational beyond its own draft so it stays a reusable Fluent shell.
 */
export function SettingsDialog({
  open,
  initial,
  defaultIpEchoUrl,
  onSave,
  onClose,
  initialTab = 'general',
}: SettingsDialogProps): JSX.Element {
  const styles = useStyles()
  const [tab, setTab] = useState<TabValue>('general')
  const [draft, setDraft] = useState<AppSettings>(initial)

  useEffect(() => {
    if (open) {
      setDraft(initial)
      setTab(initialTab)
    }
  }, [open, initial, initialTab])

  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void =>
    setDraft((d) => ({ ...d, [key]: value }))

  const num = (data: SpinButtonOnChangeData): number | null => {
    const v = data.value ?? parseInt(data.displayValue ?? '', 10)
    return Number.isFinite(v) ? (v as number) : null
  }

  return (
    <Dialog open={open} onOpenChange={(_e, d) => { if (!d.open) onClose() }}>
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle
            action={
              <Button appearance="subtle" aria-label="Close" icon={<Dismiss24Regular />} onClick={onClose} />
            }
          >
            Settings
          </DialogTitle>

          <DialogContent className={styles.body}>
            <TabList selectedValue={tab} onTabSelect={(_e, d) => setTab(d.value as TabValue)}>
              <Tab value="general">General</Tab>
              <Tab value="sessions">Sessions &amp; Privacy</Tab>
              <Tab value="performance">Performance</Tab>
              <Tab value="verification">Verification</Tab>
            </TabList>

            {tab === 'general' && (
              <div className={styles.section}>
                <Field
                  label={<InfoLabel info="Pre-fills the URL bar each time you start fresh. Leave blank to start with an empty bar.">Default URL</InfoLabel>}
                  hint="Pre-fills the launch bar for a new grid."
                >
                  <Input
                    value={draft.defaultUrl}
                    input={{ className: styles.mono }}
                    onChange={(_e, d) => set('defaultUrl', d.value)}
                  />
                </Field>

                <div className={styles.row}>
                  <Field
                    label={<InfoLabel info="Number of grid rows a new grid opens with. You can still resize the grid anytime from the toolbar.">Default rows</InfoLabel>}
                    className={styles.grow}
                  >
                    <SpinButton
                      className={styles.spin}
                      min={1}
                      max={20}
                      value={draft.defaultRows}
                      displayValue={String(draft.defaultRows)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('defaultRows', v) }}
                    />
                  </Field>
                  <Field
                    label={<InfoLabel info="Number of grid columns a new grid opens with. You can still resize the grid anytime from the toolbar.">Default columns</InfoLabel>}
                    className={styles.grow}
                  >
                    <SpinButton
                      className={styles.spin}
                      min={1}
                      max={30}
                      value={draft.defaultCols}
                      displayValue={String(draft.defaultCols)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('defaultCols', v) }}
                    />
                  </Field>
                </div>

                <Switch
                  checked={draft.restoreOnStartup}
                  onChange={(_e, d) => set('restoreOnStartup', d.checked)}
                  label={<InfoLabel info="When Panoptly starts, reopen the cells from your last workspace, brought back parked (dormant) so nothing auto-loads or burns proxy bandwidth until you relaunch them.">Restore last workspace on startup</InfoLabel>}
                />
              </div>
            )}

            {tab === 'sessions' && (
              <div className={styles.section}>
                {/* N12 / D5 — cookie behaviour lives in ONE group, with clear-cookies
                    as a sub-option of the session mode (no contradictory combos). */}
                <Field
                  label={<InfoLabel info="Persistent keeps cookies and logins between launches (each proxy slot reuses its own cookie store). Fresh starts every launch from a clean, cookie-free store, good for testing as a brand-new visitor.">Default session mode</InfoLabel>}
                  hint="A cell's cookie store. Fresh = clean each launch; Persistent = keep cookies between launches."
                >
                  <RadioGroup
                    layout="horizontal"
                    value={draft.defaultSessionMode}
                    onChange={(_e, d) => set('defaultSessionMode', d.value as SessionMode)}
                  >
                    <Radio value="persistent" label="Persistent" />
                    <Radio value="fresh" label="Fresh" />
                  </RadioGroup>
                </Field>
                <div className={styles.subOption}>
                  <Switch
                    // Fresh mode already wipes cookies each launch, so the toggle is
                    // forced-on + disabled there — eliminating the contradictory
                    // "Fresh + don't clear" combo (D5).
                    checked={draft.defaultSessionMode === 'fresh' ? true : draft.clearCookiesOnLaunch}
                    disabled={draft.defaultSessionMode === 'fresh'}
                    onChange={(_e, d) => set('clearCookiesOnLaunch', d.checked)}
                    label={<InfoLabel info="Wipes cookies before each launch so no logged-in state or tracking carries over. Fresh mode already does this every launch, so it's only a choice in Persistent mode.">Clear cookies before every launch</InfoLabel>}
                  />
                  {draft.defaultSessionMode === 'fresh' && (
                    <Text size={200} className={styles.hint}>
                      Fresh mode always starts from a clean cookie store; switch to Persistent to keep cookies between launches.
                    </Text>
                  )}
                </div>
                <Switch
                  checked={draft.disableWebRtc}
                  onChange={(_e, d) => set('disableWebRtc', d.checked)}
                  label={<InfoLabel info="WebRTC can reveal your real IP address even when traffic goes through a proxy. Turning this on blocks that leak so cells only expose the proxy's IP.">Disable WebRTC (prevents real-IP leak around the proxy)</InfoLabel>}
                />
                {/* #9 — fail-closed by default; opt in to a direct fallback. */}
                <Switch
                  checked={draft.proxyFallbackDirect}
                  onChange={(_e, d) => set('proxyFallbackDirect', d.checked)}
                  label={<InfoLabel info="OFF (default): if a cell's proxy fails, the cell stays fail-closed, so the page can't load and never falls back to your real IP. ON: the cell falls back to a DIRECT (no-proxy) connection when the proxy fails, which is faster, but the page then egresses on your real IP.">Fall back to a direct connection if the proxy fails</InfoLabel>}
                />
              </div>
            )}

            {tab === 'performance' && (
              <div className={styles.section}>
                <div className={styles.row}>
                  <Field
                    label={<InfoLabel info="How many cells begin loading at the same time. Lower this if your proxies or network get overwhelmed when launching many cells at once.">Launch concurrency</InfoLabel>}
                    hint="Max parallel launches per wave."
                    className={styles.grow}
                  >
                    <SpinButton
                      className={styles.spin}
                      min={1}
                      max={50}
                      value={draft.launchConcurrency}
                      displayValue={String(draft.launchConcurrency)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('launchConcurrency', v) }}
                    />
                  </Field>
                  <Field
                    label={<InfoLabel info="Pause inserted between each wave of launches. Increase it to be gentler on proxies and target sites (avoids rate-limiting).">Launch delay (ms)</InfoLabel>}
                    hint="Pause between waves."
                    className={styles.grow}
                  >
                    <SpinButton
                      className={styles.spin}
                      min={0}
                      max={10000}
                      step={50}
                      value={draft.launchDelayMs}
                      displayValue={String(draft.launchDelayMs)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('launchDelayMs', v) }}
                    />
                  </Field>
                </div>
                <Switch
                  checked={draft.blockImages}
                  onChange={(_e, d) => set('blockImages', d.checked)}
                  label={<InfoLabel info="Skips downloading images and video so pages load faster and use less memory and bandwidth, useful when running many cells. Takes effect on the next request.">Block images & media for speed</InfoLabel>}
                />
                <Text size={200} className={styles.hint}>
                  Image/media blocking takes effect on the next request, so a reload may be
                  needed for already-open cells.
                </Text>

                {/* D8 / N17 — auto-recover crashed cells. */}
                <Switch
                  checked={draft.crashAutoRecover}
                  onChange={(_e, d) => set('crashAutoRecover', d.checked)}
                  label={<InfoLabel info="When a cell's browser process crashes, reload it automatically (with a growing delay between tries) instead of leaving it crashed until you relaunch it by hand.">Auto-recover crashed cells</InfoLabel>}
                />
                {draft.crashAutoRecover && (
                  <div className={styles.subOption}>
                    <div className={styles.row}>
                      <Field
                        label={<InfoLabel info="How many times to auto-reload a crashed cell before giving up and leaving it crashed (a hard crash loop won't retry forever).">Max retries</InfoLabel>}
                        className={styles.grow}
                      >
                        <SpinButton
                          className={styles.spin}
                          min={0}
                          max={10}
                          value={draft.crashMaxRetries}
                          displayValue={String(draft.crashMaxRetries)}
                          onChange={(_e, data) => { const v = num(data); if (v !== null) set('crashMaxRetries', v) }}
                        />
                      </Field>
                      <Field
                        label={<InfoLabel info="Delay before the first auto-reload. It doubles each subsequent try (e.g. 3s, then 6s).">Retry delay (ms)</InfoLabel>}
                        className={styles.grow}
                      >
                        <SpinButton
                          className={styles.spin}
                          min={0}
                          max={60000}
                          step={500}
                          value={draft.crashRetryDelayMs}
                          displayValue={String(draft.crashRetryDelayMs)}
                          onChange={(_e, data) => { const v = num(data); if (v !== null) set('crashRetryDelayMs', v) }}
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {/* D6 — memory governor (Phase 1): cap awake cells + RAM warning. */}
                <Switch
                  checked={draft.memGovernorEnabled}
                  onChange={(_e, d) => set('memGovernorEnabled', d.checked)}
                  label={<InfoLabel info="Keep memory in check on large grids: once more than the cap below are live, the extra cells are automatically parked (suspended, ~0 memory); restore them from the parked tray anytime. Off by default.">Memory governor: auto-park over a cap</InfoLabel>}
                />
                {draft.memGovernorEnabled && (
                  <div className={styles.subOption}>
                    <Field
                      label={<InfoLabel info="The most cells kept live at once. When a launch pushes past this, the oldest-launched cells are parked down to the cap.">Max awake cells</InfoLabel>}
                    >
                      <SpinButton
                        className={styles.spin}
                        min={1}
                        max={600}
                        value={draft.memMaxAwakeCells}
                        displayValue={String(draft.memMaxAwakeCells)}
                        onChange={(_e, data) => { const v = num(data); if (v !== null) set('memMaxAwakeCells', v) }}
                      />
                    </Field>
                    {/* D6 Phase 2 — pressure triggers. Soft, park-only, with a sustained
                        breach + cooldown so they can't flap. 0 = off. */}
                    <Field
                      label={<InfoLabel info="Soft total-app RAM budget. When app memory stays above this for ~10s, the governor parks one cell at a time (oldest first) to ease back under; it never auto-restores. Memory is an approximate cross-process sum, so treat this as 'keep around', not a hard cap. 0 = off.">Keep memory around (MB; 0 = off)</InfoLabel>}
                    >
                      <SpinButton
                        className={styles.spin}
                        min={0}
                        max={1000000}
                        step={500}
                        value={draft.memRamBudgetMb}
                        displayValue={String(draft.memRamBudgetMb)}
                        onChange={(_e, data) => { const v = num(data); if (v !== null) set('memRamBudgetMb', v) }}
                      />
                    </Field>
                    <Field
                      label={<InfoLabel info="Park cells when total SYSTEM memory use stays above this percent for ~10s (e.g. 90 = park once the whole machine passes 90%). One cell per action, oldest first, with a cooldown. 0 = off.">Park above system memory %  (0 = off)</InfoLabel>}
                    >
                      <SpinButton
                        className={styles.spin}
                        min={0}
                        max={100}
                        value={draft.memSystemPct}
                        displayValue={String(draft.memSystemPct)}
                        onChange={(_e, data) => { const v = num(data); if (v !== null) set('memSystemPct', v) }}
                      />
                    </Field>
                  </div>
                )}
                <Field
                  label={<InfoLabel info="Show a toast when total app memory crosses this many megabytes (e.g. 4000 = ~4 GB). Set 0 to turn the warning off. Memory is an approximate sum across processes.">RAM-usage warning (MB; 0 = off)</InfoLabel>}
                >
                  <SpinButton
                    className={styles.spin}
                    min={0}
                    max={1000000}
                    step={500}
                    value={draft.memRamWarnMb}
                    displayValue={String(draft.memRamWarnMb)}
                    onChange={(_e, data) => { const v = num(data); if (v !== null) set('memRamWarnMb', v) }}
                  />
                </Field>
              </div>
            )}

            {tab === 'verification' && (
              <div className={styles.section}>
                <Field
                  label={<InfoLabel info="Endpoint fetched through each cell's proxy to detect its exit IP and location. It must return JSON containing an 'ip' field (e.g. ipapi.co/json). Shown as the exit-IP badge on each cell.">Proxy verification URL</InfoLabel>}
                >
                  <Input
                    value={draft.ipEchoUrl}
                    input={{ className: styles.mono }}
                    onChange={(_e, d) => set('ipEchoUrl', d.value)}
                  />
                </Field>
                <Text size={200} className={styles.hint}>
                  Fetched through each cell&apos;s proxy to verify its exit IP. The endpoint must
                  return JSON containing an <code>ip</code> field.
                </Text>
                <div>
                  <Button appearance="subtle" onClick={() => set('ipEchoUrl', defaultIpEchoUrl)}>
                    Reset to default
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>

          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              appearance="primary"
              onClick={() => onSave({ ...draft, ipEchoUrl: draft.ipEchoUrl.trim() || defaultIpEchoUrl })}
            >
              Save
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
