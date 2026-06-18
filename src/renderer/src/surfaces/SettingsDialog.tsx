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
}

const useStyles = makeStyles({
  surface: { maxWidth: '520px' },
  body: { minHeight: '300px' },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    marginTop: tokens.spacingVerticalL,
  },
  row: { display: 'flex', gap: tokens.spacingHorizontalL },
  grow: { flex: 1 },
  hint: {
    display: 'block',
    marginTop: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
    lineHeight: tokens.lineHeightBase200,
  },
  mono: { fontFamily: tokens.fontFamilyMonospace },
  spin: { width: '100%' },
})

type TabValue = 'general' | 'privacy' | 'verification'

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
}: SettingsDialogProps): JSX.Element {
  const styles = useStyles()
  const [tab, setTab] = useState<TabValue>('general')
  const [draft, setDraft] = useState<AppSettings>(initial)

  useEffect(() => {
    if (open) {
      setDraft(initial)
      setTab('general')
    }
  }, [open, initial])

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
              <Tab value="privacy">Privacy &amp; perf</Tab>
              <Tab value="verification">Verification</Tab>
            </TabList>

            {tab === 'general' && (
              <div className={styles.section}>
                <Field label="Default URL" hint="Pre-fills the launch bar for new sessions.">
                  <Input
                    value={draft.defaultUrl}
                    input={{ className: styles.mono }}
                    onChange={(_e, d) => set('defaultUrl', d.value)}
                  />
                </Field>

                <div className={styles.row}>
                  <Field label="Default rows" className={styles.grow}>
                    <SpinButton
                      className={styles.spin}
                      min={1}
                      max={20}
                      value={draft.defaultRows}
                      displayValue={String(draft.defaultRows)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('defaultRows', v) }}
                    />
                  </Field>
                  <Field label="Default columns" className={styles.grow}>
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

                <Field
                  label="Default session mode"
                  hint="Fresh = a clean session each launch; Persistent = keep cookies between launches."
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

                <div className={styles.row}>
                  <Field label="Launch concurrency" hint="Max parallel launches per wave." className={styles.grow}>
                    <SpinButton
                      className={styles.spin}
                      min={1}
                      max={50}
                      value={draft.launchConcurrency}
                      displayValue={String(draft.launchConcurrency)}
                      onChange={(_e, data) => { const v = num(data); if (v !== null) set('launchConcurrency', v) }}
                    />
                  </Field>
                  <Field label="Launch delay (ms)" hint="Pause between waves." className={styles.grow}>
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
              </div>
            )}

            {tab === 'privacy' && (
              <div className={styles.section}>
                <Switch
                  checked={draft.disableWebRtc}
                  onChange={(_e, d) => set('disableWebRtc', d.checked)}
                  label="Disable WebRTC (prevents real-IP leak around the proxy)"
                />
                <Switch
                  checked={draft.clearCookiesOnLaunch}
                  onChange={(_e, d) => set('clearCookiesOnLaunch', d.checked)}
                  label="Clear cookies on every launch"
                />
                <Switch
                  checked={draft.blockImages}
                  onChange={(_e, d) => set('blockImages', d.checked)}
                  label="Block images & media for speed"
                />
                <Text size={200} className={styles.hint}>
                  Applied to each cell at launch. Image/media blocking takes effect on the
                  next request, so a reload may be needed for already-open cells.
                </Text>
              </div>
            )}

            {tab === 'verification' && (
              <div className={styles.section}>
                <Field label="IP Echo URL">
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
