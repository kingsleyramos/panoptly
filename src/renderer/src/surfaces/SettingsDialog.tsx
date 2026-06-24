import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  Button,
  Input,
  RadioGroup,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '../ui'
import { Field, SwitchField, NumberField } from './fields'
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
  initialTab?: TabValue
}

type TabValue = 'general' | 'sessions' | 'performance' | 'verification'

// P11 — size the tab body to the tallest tab so Save/Cancel don't re-center.
const tabBody: React.CSSProperties = {
  minHeight: 430,
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
  paddingTop: 16,
}
const row: React.CSSProperties = { display: 'flex', gap: 14 }
const sub: React.CSSProperties = { marginLeft: 22, display: 'flex', flexDirection: 'column', gap: 14 }

/**
 * App settings, tabbed. The dialog owns an editable draft seeded from the
 * persisted settings on open; the container persists on Save.
 */
export function SettingsDialog({
  open,
  initial,
  defaultIpEchoUrl,
  onSave,
  onClose,
  initialTab = 'general',
}: SettingsDialogProps): JSX.Element {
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

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Settings"
        width={540}
        footer={
          <>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={() => onSave({ ...draft, ipEchoUrl: draft.ipEchoUrl.trim() || defaultIpEchoUrl })}>
              Save
            </Button>
          </>
        }
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabValue)}>
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="sessions">Sessions &amp; Privacy</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="verification">Verification</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <div style={tabBody}>
              <Field label="Default URL" info="Pre-fills the URL bar each time you start fresh. Leave blank to start with an empty bar." hint="Pre-fills the launch bar for a new grid.">
                <Input mono value={draft.defaultUrl} onChange={(e) => set('defaultUrl', e.target.value)} />
              </Field>
              <div style={row}>
                <div style={{ flex: 1 }}>
                  <NumberField label="Default rows" info="Number of grid rows a new grid opens with." value={draft.defaultRows} min={1} max={20} onChange={(v) => set('defaultRows', v)} />
                </div>
                <div style={{ flex: 1 }}>
                  <NumberField label="Default columns" info="Number of grid columns a new grid opens with." value={draft.defaultCols} min={1} max={30} onChange={(v) => set('defaultCols', v)} />
                </div>
              </div>
              <SwitchField checked={draft.restoreOnStartup} onChange={(v) => set('restoreOnStartup', v)} label="Restore last workspace on startup" info="Reopen the cells from your last workspace on startup, brought back parked (dormant) so nothing auto-loads until you relaunch them." />
            </div>
          </TabsContent>

          <TabsContent value="sessions">
            <div style={tabBody}>
              <Field label="Default session mode" info="Persistent keeps cookies and logins between launches. Fresh starts every launch from a clean, cookie-free store." hint="Fresh = clean each launch; Persistent = keep cookies between launches.">
                <RadioGroup
                  value={draft.defaultSessionMode}
                  onValueChange={(v) => set('defaultSessionMode', v as SessionMode)}
                  options={[
                    { value: 'persistent', label: 'Persistent' },
                    { value: 'fresh', label: 'Fresh' },
                  ]}
                />
              </Field>
              <div style={sub}>
                <SwitchField
                  checked={draft.defaultSessionMode === 'fresh' ? true : draft.clearCookiesOnLaunch}
                  disabled={draft.defaultSessionMode === 'fresh'}
                  onChange={(v) => set('clearCookiesOnLaunch', v)}
                  label="Clear cookies before every launch"
                  info="Wipes cookies before each launch so no logged-in state carries over. Fresh mode already does this every launch."
                  hint={draft.defaultSessionMode === 'fresh' ? 'Fresh mode always starts clean; switch to Persistent to keep cookies between launches.' : undefined}
                />
              </div>
              <SwitchField checked={draft.disableWebRtc} onChange={(v) => set('disableWebRtc', v)} label="Disable WebRTC (prevents real-IP leak around the proxy)" info="WebRTC can reveal your real IP even through a proxy. Turning this on blocks that leak so cells only expose the proxy's IP." />
              <SwitchField checked={draft.proxyFallbackDirect} onChange={(v) => set('proxyFallbackDirect', v)} label="Fall back to a direct connection if the proxy fails" info="OFF (default): a failed proxy stays fail-closed, so the page never falls back to your real IP. ON: the cell falls back to a DIRECT connection, which egresses on your real IP." />
            </div>
          </TabsContent>

          <TabsContent value="performance">
            <div style={tabBody}>
              <div style={row}>
                <div style={{ flex: 1 }}>
                  <NumberField label="Launch concurrency" info="How many cells begin loading at the same time." hint="Max parallel launches per wave." value={draft.launchConcurrency} min={1} max={50} onChange={(v) => set('launchConcurrency', v)} />
                </div>
                <div style={{ flex: 1 }}>
                  <NumberField label="Launch delay (ms)" info="Pause inserted between each wave of launches." hint="Pause between waves." value={draft.launchDelayMs} min={0} max={10000} step={50} onChange={(v) => set('launchDelayMs', v)} />
                </div>
              </div>
              <SwitchField checked={draft.blockImages} onChange={(v) => set('blockImages', v)} label="Block images & media for speed" info="Skips downloading images and video so pages load faster and use less memory." hint="Takes effect on the next request, so a reload may be needed for open cells." />

              <SwitchField checked={draft.crashAutoRecover} onChange={(v) => set('crashAutoRecover', v)} label="Auto-recover crashed cells" info="When a cell's browser process crashes, reload it automatically (with a growing delay) instead of leaving it crashed." />
              {draft.crashAutoRecover && (
                <div style={{ ...sub, ...row }}>
                  <div style={{ flex: 1 }}>
                    <NumberField label="Max retries" info="How many times to auto-reload a crashed cell before giving up." value={draft.crashMaxRetries} min={0} max={10} onChange={(v) => set('crashMaxRetries', v)} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <NumberField label="Retry delay (ms)" info="Delay before the first auto-reload. It doubles each subsequent try." value={draft.crashRetryDelayMs} min={0} max={60000} step={500} onChange={(v) => set('crashRetryDelayMs', v)} />
                  </div>
                </div>
              )}

              <SwitchField checked={draft.memGovernorEnabled} onChange={(v) => set('memGovernorEnabled', v)} label="Memory governor: auto-park over a cap" info="On large grids, once more than the cap are live the extra cells are auto-parked (suspended, ~0 memory). Restore them from the parked tray anytime." />
              {draft.memGovernorEnabled && (
                <div style={sub}>
                  <NumberField label="Max awake cells" info="The most cells kept live at once; launches past this park the oldest-launched cells down to the cap." value={draft.memMaxAwakeCells} min={1} max={600} onChange={(v) => set('memMaxAwakeCells', v)} />
                  <NumberField label="Keep memory around (MB; 0 = off)" info="Soft total-app RAM budget. When app memory stays above this for ~10s, the governor parks one cell at a time (oldest first). 0 = off." value={draft.memRamBudgetMb} min={0} max={1000000} step={500} onChange={(v) => set('memRamBudgetMb', v)} />
                  <NumberField label="Park above system memory % (0 = off)" info="Park cells when total SYSTEM memory use stays above this percent for ~10s. One cell per action, oldest first. 0 = off." value={draft.memSystemPct} min={0} max={100} onChange={(v) => set('memSystemPct', v)} />
                </div>
              )}
              <NumberField label="RAM-usage warning (MB; 0 = off)" info="Show a toast when total app memory crosses this many megabytes. 0 turns the warning off." value={draft.memRamWarnMb} min={0} max={1000000} step={500} onChange={(v) => set('memRamWarnMb', v)} />
            </div>
          </TabsContent>

          <TabsContent value="verification">
            <div style={tabBody}>
              <Field label="Proxy verification URL" info="Endpoint fetched through each cell's proxy to detect its exit IP and location. Must return JSON containing an 'ip' field (e.g. ipapi.co/json)." hint="Fetched through each cell's proxy to verify its exit IP.">
                <Input mono value={draft.ipEchoUrl} onChange={(e) => set('ipEchoUrl', e.target.value)} />
              </Field>
              <div>
                <Button variant="subtle" onClick={() => set('ipEchoUrl', defaultIpEchoUrl)}>Reset to default</Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
