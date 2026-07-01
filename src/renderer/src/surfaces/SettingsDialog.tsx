import { useEffect, useRef, useState, type ReactNode } from 'react'
import { InfoIcon, ProxyOkIcon, ProxyAlertIcon, HelpIcon } from '../ui/icons'
import {
  Dialog,
  DialogContent,
  Button,
  Input,
  Slider,
  SegmentedControl,
  Select,
  Pill,
  SectionLabel,
  Tooltip,
  cx,
} from '../ui'
import { SwitchField } from './fields'
import { LOCATIONS, applyPresetToIdentity } from '../../../shared/locations'
import type { AppSettings, SessionMode, IdentityConfig } from '../../../shared/types'
import type { ThemeMode } from '../theme/tokens'
import './settings.css'

/** Deep-link target: 'performance' scrolls to the Launch / Memory area. */
export type SettingsSection = 'general' | 'performance'

export interface SettingsDialogProps {
  open: boolean
  /** Current persisted settings — reseeds the editable draft each open. */
  initial: AppSettings
  defaultIpEchoUrl: string
  /** Persist the edited settings + close (handled by the container). */
  onSave: (next: AppSettings) => void
  /** Dismiss without saving — also fires on Escape / backdrop / close button. */
  onClose: () => void
  /** Open scrolled to a section (e.g. the Parked tray → memory governor). */
  initialTab?: SettingsSection
  /** Current theme + toggle — applied live (not part of the saved draft). */
  themeMode: ThemeMode
  onToggleTheme: () => void
  /** Whether the OS credential backend is unavailable (status shown at the bottom). */
  credStoreUnavailable: boolean
  /** Open the F1 user guide (a separate modal) from the link at the bottom. */
  onOpenUserGuide: () => void
}

const RETRY_OPTIONS = [
  { value: '3', label: '3' },
  { value: '5', label: '5' },
  { value: '10', label: '10' },
  { value: 'inf', label: '∞' },
]
const INFINITE_RETRIES = 999

function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <Tooltip content={text}>
      <span className="settings__info" tabIndex={0} role="img" aria-label="More info">
        <InfoIcon size={13} />
      </span>
    </Tooltip>
  )
}

function SliderRow({
  label,
  info,
  hint,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  disabled,
}: {
  label: string
  info?: string
  hint?: ReactNode
  value: number
  min: number
  max: number
  step?: number
  format: (v: number) => string
  onChange: (v: number) => void
  disabled?: boolean
}): JSX.Element {
  return (
    <div className="settings__row">
      <div className="settings__row-text">
        <span className="settings__row-label">
          {label}
          {info && <InfoTip text={info} />}
        </span>
        {hint && <span className="settings__row-hint">{hint}</span>}
      </div>
      <div className="settings__slider-control">
        <Slider aria-label={label} value={value} min={min} max={max} step={step} onValueChange={onChange} disabled={disabled} />
        <span className="settings__slider-value">{format(value)}</span>
      </div>
    </div>
  )
}

/**
 * App settings — a single scrollable column of labelled sections. The dialog
 * owns an editable draft seeded from the persisted settings on open; the
 * container persists it on Save.
 */
export function SettingsDialog({
  open,
  initial,
  defaultIpEchoUrl,
  onSave,
  onClose,
  initialTab = 'general',
  themeMode,
  onToggleTheme,
  credStoreUnavailable,
  onOpenUserGuide,
}: SettingsDialogProps): JSX.Element {
  const [draft, setDraft] = useState<AppSettings>(initial)
  const perfRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) setDraft(initial)
  }, [open, initial])
  // Deep-link: scroll the Launch/Memory area into view once the dialog mounts.
  useEffect(() => {
    if (open && initialTab === 'performance') {
      requestAnimationFrame(() => perfRef.current?.scrollIntoView({ block: 'start' }))
    }
  }, [open, initialTab])

  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void =>
    setDraft((d) => ({ ...d, [key]: value }))

  const fresh = draft.defaultSessionMode === 'fresh'
  const retriesValue = draft.crashMaxRetries >= INFINITE_RETRIES
    ? 'inf'
    : [3, 5, 10].includes(draft.crashMaxRetries)
      ? String(draft.crashMaxRetries)
      : draft.crashMaxRetries > 10
        ? 'inf'
        : '3'

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Settings"
        width={720}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={() => onSave({ ...draft, ipEchoUrl: draft.ipEchoUrl.trim() || defaultIpEchoUrl })}>
              Save settings
            </Button>
          </>
        }
      >
        <div className="settings__scroll">
          {/* ── APPEARANCE ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Appearance</SectionLabel></div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">Theme</span>
                <span className="settings__row-hint">Applies immediately — no need to save.</span>
              </div>
              <SegmentedControl
                aria-label="Theme"
                value={themeMode}
                onValueChange={(v) => v !== themeMode && onToggleTheme()}
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
              />
            </div>
          </section>

          {/* ── DEFAULTS ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Defaults</SectionLabel></div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">Default URL</span>
                <span className="settings__row-hint">Pre-fills the launch bar for a new grid; leave blank to start empty.</span>
              </div>
              <Input mono value={draft.defaultUrl} onChange={(e) => set('defaultUrl', e.target.value)} style={{ width: 320, flex: 'none' }} />
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">Grid & Table density</span>
                <span className="settings__row-hint">Scales the cell chrome and the Table view.</span>
              </div>
              <SegmentedControl
                aria-label="Grid & Table density"
                value={draft.cellDensity}
                onValueChange={(v) => set('cellDensity', v as AppSettings['cellDensity'])}
                options={[
                  { value: 'compact', label: 'Compact' },
                  { value: 'cozy', label: 'Cozy' },
                  { value: 'roomy', label: 'Roomy' },
                ]}
              />
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">
                  Default session
                  <InfoTip text="Persistent keeps cookies and logins between launches. Ephemeral starts every launch from a clean, cookie-free store that is wiped when the cell closes." />
                </span>
              </div>
              <SegmentedControl
                aria-label="Default session"
                value={draft.defaultSessionMode}
                onValueChange={(v) => set('defaultSessionMode', v as SessionMode)}
                options={[
                  { value: 'persistent', label: 'Persistent' },
                  { value: 'fresh', label: 'Ephemeral' },
                ]}
              />
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">Default grid size</span>
                <span className="settings__row-hint">Columns × rows a new grid opens with.</span>
              </div>
              <span className="settings__grid-dims">
                <Input mono type="number" min={1} max={30} value={String(draft.defaultCols)} aria-label="Default columns"
                  onChange={(e) => { const v = parseInt(e.target.value, 10); if (Number.isFinite(v)) set('defaultCols', Math.max(1, Math.min(30, v))) }}
                  style={{ width: 64 }} />
                <span className="settings__grid-x">×</span>
                <Input mono type="number" min={1} max={20} value={String(draft.defaultRows)} aria-label="Default rows"
                  onChange={(e) => { const v = parseInt(e.target.value, 10); if (Number.isFinite(v)) set('defaultRows', Math.max(1, Math.min(20, v))) }}
                  style={{ width: 64 }} />
              </span>
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">New cell label</span>
                <span className="settings__row-hint">What an unlabelled cell shows for its name.</span>
              </div>
              <SegmentedControl
                aria-label="New cell label"
                value={draft.newCellLabelMode ?? 'number'}
                onValueChange={(v) => set('newCellLabelMode', v as AppSettings['newCellLabelMode'])}
                options={[
                  { value: 'number', label: 'Number' },
                  { value: 'dash', label: 'Dash' },
                ]}
              />
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">Active cell name</span>
                <span className="settings__row-hint">What the inspector shows as the primary name for a live cell.</span>
              </div>
              <SegmentedControl
                aria-label="Active cell name"
                value={draft.activeCellNameMode ?? 'hostname'}
                onValueChange={(v) => set('activeCellNameMode', v as AppSettings['activeCellNameMode'])}
                options={[
                  { value: 'hostname', label: 'Hostname' },
                  { value: 'title', label: 'Page title' },
                ]}
              />
            </div>
            <div className="settings__row">
              <div className="settings__row-text">
                <span className="settings__row-label">
                  Default location for new cells
                  <InfoTip text="Identity applied to each newly launched cell (geolocation + language + timezone). 'Auto' matches each cell's proxy country; 'Block' denies geolocation. Fine-tune per cell in the inspector." />
                </span>
              </div>
              <Select
                aria-label="Default location for new cells"
                value={
                  draft.defaultIdentity?.geoSource?.kind === 'preset'
                    ? draft.defaultIdentity.geoSource.presetId
                    : draft.defaultIdentity?.geoPosture === 'block'
                      ? 'block'
                      : 'off'
                }
                onValueChange={(v) =>
                  set(
                    'defaultIdentity',
                    (v === 'off'
                      ? undefined
                      : v === 'block'
                        ? { geoPosture: 'block' }
                        : applyPresetToIdentity({}, v)) as IdentityConfig | undefined,
                  )
                }
                options={[
                  { value: 'off', label: 'Auto (match each proxy)' },
                  { value: 'block', label: 'Block geolocation' },
                  ...LOCATIONS.map((l) => ({ value: l.id, label: l.label })),
                ]}
              />
            </div>
            <SwitchField checked={draft.restoreOnStartup} onChange={(v) => set('restoreOnStartup', v)}
              label="Restore last session on startup"
              hint="Cells come back parked — nothing auto-navigates until you relaunch them." />
          </section>

          {/* ── LAUNCH ── */}
          <section className="settings__section" ref={perfRef}>
            <div className="settings__section-head"><SectionLabel>Launch</SectionLabel></div>
            <SliderRow label="Concurrency" info="How many cells begin loading at the same time."
              value={Math.min(16, draft.launchConcurrency)} min={1} max={16} format={(v) => String(v)}
              onChange={(v) => set('launchConcurrency', v)} />
            <SliderRow label="Inter-launch delay" info="Pause inserted between each wave of launches."
              value={Math.min(2000, draft.launchDelayMs)} min={0} max={2000} step={50} format={(v) => `${v}ms`}
              onChange={(v) => set('launchDelayMs', v)} />
          </section>

          {/* ── PRIVACY ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Privacy</SectionLabel></div>
            <SwitchField checked={draft.disableWebRtc} onChange={(v) => set('disableWebRtc', v)}
              label="WebRTC leak guard"
              info="WebRTC can reveal your real IP even through a proxy. On blocks that leak so cells only expose the proxy's IP." />
            <SwitchField
              checked={fresh ? true : draft.clearCookiesOnLaunch}
              disabled={fresh}
              onChange={(v) => set('clearCookiesOnLaunch', v)}
              label="Clear cookies on launch"
              info="Wipes cookies before each launch so no logged-in state carries over. Ephemeral mode already does this."
              hint={fresh ? 'Ephemeral mode always starts clean; switch to Persistent to keep cookies.' : undefined} />
            <SwitchField checked={draft.blockImages} onChange={(v) => set('blockImages', v)}
              label="Block images & media"
              info="Skips downloading images and video so pages load faster and use less memory." />
            <SwitchField checked={draft.cityGeocoderEnabled} onChange={(v) => set('cityGeocoderEnabled', v)}
              label="Online city search"
              info="OFF (default): city search uses only the bundled offline dataset, so nothing leaves this machine. ON: obscure places are looked up via an online geocoder, which sends your typed query to a third party." />
            <SwitchField checked={draft.proxyEnforcementWarn} onChange={(v) => set('proxyEnforcementWarn', v)}
              label="Proxy enforcement warnings"
              info="OFF (default): a direct / leaking cell shows a quiet amber label. ON: it shows a loud red ⚠ DIRECT with a red cell ring — enable if you rely on strict proxy isolation." />
            <SwitchField checked={draft.proxyFallbackDirect} onChange={(v) => set('proxyFallbackDirect', v)}
              label={<>Allow direct fallback <Pill variant="solid" color="var(--status-dead)">DANGER</Pill></>}
              info="OFF (default): a failed proxy stays fail-closed, so the page never falls back to your real IP. ON: the cell falls back to a DIRECT connection, which egresses on your real IP." />
          </section>

          {/* ── CRASH RECOVERY ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Crash recovery</SectionLabel></div>
            <SwitchField checked={draft.crashAutoRecover} onChange={(v) => set('crashAutoRecover', v)}
              label="Auto-recovery"
              info="When a cell's browser process crashes, reload it automatically (with a growing delay) instead of leaving it crashed." />
            {draft.crashAutoRecover && (
              <div className="settings__sub">
                <div className="settings__row">
                  <div className="settings__row-text">
                    <span className="settings__row-label">
                      Max retries
                      <InfoTip text="How many times to auto-reload a crashed cell before giving up." />
                    </span>
                  </div>
                  <SegmentedControl
                    aria-label="Max retries"
                    value={retriesValue}
                    onValueChange={(v) => set('crashMaxRetries', v === 'inf' ? INFINITE_RETRIES : Number(v))}
                    options={RETRY_OPTIONS}
                  />
                </div>
                <SliderRow label="Retry delay" info="Delay before the first auto-reload; it doubles each subsequent try."
                  value={Math.min(10000, draft.crashRetryDelayMs)} min={0} max={10000} step={500} format={(v) => `${v}ms`}
                  onChange={(v) => set('crashRetryDelayMs', v)} />
              </div>
            )}
          </section>

          {/* ── MEMORY GOVERNOR ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Memory governor</SectionLabel></div>
            <p className="settings__machine-note">
              These limits are specific to this machine and are <b>not saved</b> in workspace files.
            </p>
            <SwitchField checked={draft.memGovernorEnabled} onChange={(v) => set('memGovernorEnabled', v)}
              label="Auto-park over a cap"
              info="On large grids, once more than the cap are live the extra cells are auto-parked (suspended, ~0 memory). Restore them from the parked tray anytime." />
            {draft.memGovernorEnabled && (
              <div className="settings__sub">
                <SliderRow label="Max awake cells" info="The most cells kept live at once; launches past this park the oldest-launched cells down to the cap."
                  value={Math.min(64, draft.memMaxAwakeCells)} min={1} max={64} format={(v) => String(v)}
                  onChange={(v) => set('memMaxAwakeCells', v)} />
                <SliderRow label="RAM budget" info="Soft total-app RAM budget. When app memory stays above this, the governor parks one cell at a time (oldest first). Off disables it."
                  value={Math.min(32768, draft.memRamBudgetMb)} min={0} max={32768} step={1024}
                  format={(v) => (v === 0 ? 'Off' : `${(v / 1024).toFixed(0)} GB`)}
                  onChange={(v) => set('memRamBudgetMb', v)} />
                <SliderRow label="System memory cap" info="Park cells when total SYSTEM memory use stays above this percent. One cell per action, oldest first. Off disables it."
                  value={draft.memSystemPct} min={0} max={100} step={5}
                  format={(v) => (v === 0 ? 'Off' : `${v}%`)}
                  onChange={(v) => set('memSystemPct', v)} />
                <SliderRow label="RAM warning" info="Show a toast when total app memory crosses this. Off disables the warning."
                  value={Math.min(32768, draft.memRamWarnMb)} min={0} max={32768} step={512}
                  format={(v) => (v === 0 ? 'Off' : `${(v / 1024).toFixed(1)} GB`)}
                  onChange={(v) => set('memRamWarnMb', v)} />
              </div>
            )}
          </section>

          {/* ── VERIFICATION ENDPOINT ── */}
          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Verification endpoint</SectionLabel></div>
            <Input mono value={draft.ipEchoUrl} onChange={(e) => set('ipEchoUrl', e.target.value)} aria-label="Verification endpoint" />
            <span className="settings__row-hint">The IP-echo service fetched through each cell's proxy to verify its exit IP and location. Must return JSON containing an &quot;ip&quot; field (e.g. ipapi.co/json).</span>
            <button type="button" className="settings__reset-link" onClick={() => set('ipEchoUrl', defaultIpEchoUrl)}>Reset to default</button>
          </section>

          <section className="settings__section">
            <div className="settings__section-head"><SectionLabel>Credential store</SectionLabel></div>
            <div className={cx('settings__cred-status', credStoreUnavailable && 'settings__cred-status--warn')}>
              {credStoreUnavailable ? <ProxyAlertIcon size={15} /> : <ProxyOkIcon size={15} />}
              <span>{credStoreUnavailable ? "Unavailable — proxy passwords won't persist on this system" : 'Available — proxy passwords are stored encrypted'}</span>
            </div>
            <span className="settings__row-hint">
              Proxy passwords are encrypted by your OS keychain (Windows DPAPI / macOS Keychain / Linux libsecret) and re-attached automatically when a cell launches. They are never written to workspace files or exports, which keep only the proxy endpoint. If no OS keychain is available, passwords are held in memory for the session and not saved. See the F1 user guide for details.
            </span>
          </section>

          <button type="button" className="settings__guide-link" onClick={onOpenUserGuide}>
            <HelpIcon size={14} /> Open the user guide
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
