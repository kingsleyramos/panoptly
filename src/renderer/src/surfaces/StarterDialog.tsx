import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  Button,
  Input,
  Textarea,
  SpinButton,
  Text,
  makeStyles,
  mergeClasses,
  tokens,
  type SpinButtonOnChangeData,
} from '@fluentui/react-components'
import { Rocket20Regular, AppsList20Regular, Grid20Regular, ChevronRight20Regular, Dismiss20Regular } from '@fluentui/react-icons'

export interface StarterDialogProps {
  open: boolean
  defaultUrl: string
  /** Start blank / Esc / backdrop — marks onboarding seen and closes. */
  onDismiss: () => void
  /** Open one URL across N tabs. `proxies` map one-per-tab; [] = explicit direct. */
  onSameUrl: (url: string, tabs: number, proxies: string[]) => void
  /** Proceed to the "open a list of URLs" flow. */
  onUrlList: () => void
  /** Open the advanced per-cell config table. */
  onAdvanced: () => void
}

const useStyles = makeStyles({
  surface: { maxWidth: '560px' },
  sub: {
    display: 'block',
    marginBottom: tokens.spacingVerticalL,
    color: tokens.colorNeutralForeground2,
  },
  cards: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingVerticalM,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    textAlign: 'left',
  },
  cardClickable: {
    cursor: 'pointer',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' },
  },
  head: { display: 'inline-flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  // #52 — neutral caption, not brand-blue: brand blue here read as a clickable
  // link but it's a static annotation. Only interactive elements carry brand.
  tag: {
    marginLeft: 'auto',
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
  // #31 — a visible "this is actionable" affordance on the clickable cards.
  chevron: { color: tokens.colorNeutralForeground3, flexShrink: 0 },
  chevronEnd: { marginLeft: 'auto', color: tokens.colorNeutralForeground3, flexShrink: 0 },
  desc: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200 },
  row: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  cardActions: { display: 'flex', justifyContent: 'flex-end', marginTop: tokens.spacingVerticalXS },
  url: { flex: 1, minWidth: 0 },
  label: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, flexShrink: 0 },
  spin: { width: '72px', minWidth: '72px' },
  footer: { display: 'flex', justifyContent: 'center', marginTop: tokens.spacingVerticalL },
})

/**
 * First-run starter — three on-ramps from "dead simple" to "power". Proxies are
 * explicitly optional (the middle card needs none). Shown once on first launch;
 * summonable later via "New session…".
 */
export function StarterDialog({
  open,
  defaultUrl,
  onDismiss,
  onSameUrl,
  onUrlList,
  onAdvanced,
}: StarterDialogProps): JSX.Element {
  const styles = useStyles()
  const [url, setUrl] = useState(defaultUrl)
  const [tabs, setTabs] = useState(6)
  const [proxies, setProxies] = useState('')

  useEffect(() => {
    if (open) {
      setUrl(defaultUrl)
      setTabs(6)
      setProxies('')
    }
  }, [open, defaultUrl])

  // M6 / D3 — the primary card now carries the proxy choice, so a proxy-armed
  // user can't launch real-IP traffic before discovering Proxies. Blank = direct.
  const submitSameUrl = (): void => {
    if (!url.trim()) return
    const lines = proxies.split('\n').map((l) => l.trim()).filter(Boolean)
    onSameUrl(url, tabs, lines)
  }

  const num = (data: SpinButtonOnChangeData): number | null => {
    const v = data.value ?? parseInt(data.displayValue ?? '', 10)
    return Number.isFinite(v) ? (v as number) : null
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(_e, d) => {
        if (!d.open) onDismiss()
      }}
    >
      <DialogSurface className={styles.surface}>
        <DialogBody>
          {/* P8 — a visible dismiss (X) alongside the existing Esc/backdrop close. */}
          <DialogTitle
            action={
              <Button
                appearance="subtle"
                aria-label="Close"
                icon={<Dismiss20Regular />}
                onClick={onDismiss}
              />
            }
          >
            Welcome to Panoptly
          </DialogTitle>
          <DialogContent>
            <Text className={styles.sub}>
              Open many isolated browsers in one window — proxies optional.
            </Text>

            <div className={styles.cards}>
              {/* Same URL × N tabs */}
              <div className={styles.card}>
                <span className={styles.head}>
                  <Rocket20Regular />
                  <Text weight="semibold">Same URL across cells</Text>
                </span>
                <div className={styles.row}>
                  <Input
                    className={styles.url}
                    value={url}
                    placeholder="example.com"
                    onChange={(_e, d) => setUrl(d.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitSameUrl()
                    }}
                    input={{ style: { fontFamily: tokens.fontFamilyMonospace } }}
                  />
                  <Text className={styles.label}>Cells</Text>
                  <SpinButton
                    className={styles.spin}
                    aria-label="Number of cells"
                    min={1}
                    max={600}
                    value={tabs}
                    displayValue={String(tabs)}
                    onChange={(_e, data) => {
                      const v = num(data)
                      if (v !== null) setTabs(v)
                    }}
                  />
                </div>
                {/* M6 / D3 — proxy choice on the primary card; blank = direct */}
                <Textarea
                  value={proxies}
                  placeholder="user:pass@host:port — one proxy per tab"
                  aria-label="Proxies (one per tab, optional)"
                  resize="vertical"
                  textarea={{ style: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200 } }}
                  onChange={(_e, d) => setProxies(d.value)}
                />
                <Text className={styles.desc}>
                  One proxy per tab. Leave blank to connect directly — your real IP.
                </Text>
                <div className={styles.cardActions}>
                  <Button appearance="primary" disabled={!url.trim()} onClick={submitSameUrl}>
                    Open
                  </Button>
                </div>
              </div>

              {/* A list of URLs (no proxy) */}
              <button className={mergeClasses(styles.card, styles.cardClickable)} onClick={onUrlList}>
                {/* P9 — dropped the "no proxy needed" tag: it implied the other
                    cards REQUIRE a proxy, contradicting "proxies optional" above. */}
                <span className={styles.head}>
                  <AppsList20Regular />
                  <Text weight="semibold">A list of URLs</Text>
                  <ChevronRight20Regular className={styles.chevronEnd} />
                </span>
                <Text className={styles.desc}>Paste many sites — one per tab.</Text>
              </button>

              {/* Advanced: URLs × proxies */}
              <button className={mergeClasses(styles.card, styles.cardClickable)} onClick={onAdvanced}>
                <span className={styles.head}>
                  <Grid20Regular />
                  <Text weight="semibold">Advanced: URLs × proxies</Text>
                  <ChevronRight20Regular className={styles.chevronEnd} />
                </span>
                <Text className={styles.desc}>Pair proxies with URLs and customise per cell.</Text>
              </button>
            </div>

            <div className={styles.footer}>
              <Button appearance="subtle" onClick={onDismiss}>
                Start blank
              </Button>
            </div>
          </DialogContent>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
