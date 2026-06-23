import * as React from 'react'
import {
  makeStyles,
  tokens,
  Button,
  MenuButton,
  Text,
  Textarea,
  Label,
  Spinner,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuItemCheckbox,
  MenuDivider,
} from '@fluentui/react-components'
import {
  ShieldCheckmark16Regular,
  ArrowClockwise16Regular,
  Speaker216Regular,
  SpeakerMute16Regular,
  Dismiss16Regular,
  Warning16Regular,
  MoreHorizontal20Regular,
} from '@fluentui/react-icons'
import type { ReloadMode } from '../../../shared/types'
import { ProxyPoolBar } from './ProxyPoolBar'

interface FilterState {
  values: string[]
  options: string[]
  onChange: (v: string[]) => void
  onOpenChange: (open: boolean) => void
}

export interface ConfigToolbarProps {
  toolbarRef: React.Ref<HTMLDivElement>
  compact: boolean
  // imports
  importProxyText: string
  onImportProxyText: (v: string) => void
  applyProxyImport: () => void
  overlayProxy: (open: boolean) => void
  importUrlText: string
  onImportUrlText: (v: string) => void
  applyUrlImport: () => void
  overlayUrl: (open: boolean) => void
  // filters — one per data column (C4 — each column filterable)
  filterProxy: FilterState
  filterIp: FilterState
  filterGeo: FilterState
  filterProxyStatus: FilterState
  filterUrl: FilterState
  filterBrowserStatus: FilterState
  clearAllFilters: () => void
  anyFilterActive: boolean
  // counts
  shownCount: number
  totalSlots: number
  validCount: number
  invalidCount: number
  // batch actions
  liveCellCount: number
  anyMuted: boolean
  onMuteAllToggle: () => void
  onVerifyAll: () => void
  onReloadAll: (mode: ReloadMode, label: string) => void
  onRelaunchAll: (reuse: boolean) => void
  onRelaunchDead: () => void
  deadCount: number
  onCloseAll: () => void
  closeAllConfirm: boolean
  setCloseAllConfirm: (b: boolean) => void
  overlayReloadAll: (open: boolean) => void
  // apply
  onApplyAll: () => void
  applyLoading: boolean
}

const RELOAD_MODES: ReadonlyArray<readonly [ReloadMode, string]> = [
  ['normal', 'Reload'],
  ['hard', 'Hard reload (ignore cache)'],
  ['hard-clear-cookies', 'Hard reload + clear cookies'],
  ['clear-all', 'Hard reload + clear all site data'],
]

const useStyles = makeStyles({
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalS,
    flexShrink: 0,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
  },
  grow: { flex: 1, minWidth: 0 },
  vdiv: {
    width: '1px',
    height: '20px',
    backgroundColor: tokens.colorNeutralStroke2,
    flexShrink: 0,
  },
  label: { color: tokens.colorNeutralForeground3, flexShrink: 0 },
  importSurface: { width: '600px', display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  hint: { color: tokens.colorNeutralForeground3 },
  // Numbered textarea
  nt: {
    display: 'flex',
    height: '176px',
    overflow: 'hidden',
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200, // #53 — Fluent ramp (12px)
  },
  ntNums: {
    flexShrink: 0,
    userSelect: 'none',
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground3,
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    paddingTop: tokens.spacingVerticalS,
    textAlign: 'right',
    color: tokens.colorNeutralForeground4,
    minWidth: '28px',
    lineHeight: '18px',
  },
  ntArea: {
    flex: 1,
    minWidth: 0,
    '& textarea': {
      fontFamily: tokens.fontFamilyMonospace,
      fontSize: tokens.fontSizeBase200, // #53 — Fluent ramp (12px)
      lineHeight: '18px',
      whiteSpace: 'pre',
      overflowX: 'auto',
    },
  },
  counts: { fontSize: tokens.fontSizeBase200, flexShrink: 0, fontVariantNumeric: 'tabular-nums' },
  ok: { color: tokens.colorStatusSuccessForeground1 },
  bad: { color: tokens.colorStatusDangerForeground1 },
  clearBtn: { flexShrink: 0 },
  // #26 — the armed "Confirm Close" is destructive; show it in danger tokens,
  // not brand-primary blue (which reads like a normal primary action).
  closeArmed: {
    backgroundColor: tokens.colorStatusDangerBackground3,
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': {
      backgroundColor: tokens.colorStatusDangerBackground3,
      color: tokens.colorNeutralForegroundOnBrand,
    },
  },
})

function NumberedTextarea({ value, onChange, placeholder, styles }: {
  value: string; onChange: (v: string) => void; placeholder?: string; styles: ReturnType<typeof useStyles>
}): JSX.Element {
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const numsRef = React.useRef<HTMLDivElement>(null)
  const lineCount = Math.max(value.split('\n').length, 8)
  const syncScroll = (): void => {
    if (areaRef.current && numsRef.current) numsRef.current.scrollTop = areaRef.current.scrollTop
  }
  return (
    <div className={styles.nt}>
      <div ref={numsRef} className={styles.ntNums}>
        {/* #12 — 1-based gutter: line 1 → cell 1 (matches the table "#" column). */}
        {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <Textarea
        ref={areaRef}
        className={styles.ntArea}
        appearance="filled-darker"
        value={value}
        placeholder={placeholder}
        onChange={(_e, d) => onChange(d.value)}
        onScroll={syncScroll}
        resize="none"
      />
    </div>
  )
}

function ImportPopover({ label, hint, text, onText, onApply, onOpenChange, placeholder, styles, extra }: {
  label: string; hint: string; text: string; onText: (v: string) => void; onApply: () => void
  onOpenChange: (o: boolean) => void; placeholder: string; styles: ReturnType<typeof useStyles>
  extra?: React.ReactNode
}): JSX.Element {
  return (
    <Popover onOpenChange={(_e, d) => onOpenChange(d.open)} positioning="below-start">
      <PopoverTrigger disableButtonEnhancement>
        <MenuButton size="small" appearance="subtle">{label}</MenuButton>
      </PopoverTrigger>
      <PopoverSurface>
        <div className={styles.importSurface}>
          <Label weight="semibold">{label}</Label>
          <Text size={200} className={styles.hint}>{hint}</Text>
          <NumberedTextarea value={text} onChange={onText} placeholder={placeholder} styles={styles} />
          {extra}
          <Button size="small" appearance="primary" onClick={onApply}>Apply to Table</Button>
        </div>
      </PopoverSurface>
    </Popover>
  )
}

/**
 * Label for a filter pill. #29 — when a single value is active, keep the column
 * name as a prefix ("Status: verified") so the pill says WHICH column it filters,
 * not just the bare value.
 */
export function filterLabel(f: { values: string[] }, placeholder: string, maxLen?: number): string {
  if (f.values.length === 0) return placeholder
  if (f.values.length === 1) {
    const v = f.values[0]
    const shown = maxLen && v.length > maxLen ? v.slice(0, maxLen - 1) + '…' : v
    return `${placeholder}: ${shown}`
  }
  return `${placeholder} (${f.values.length})`
}

/** Close-All button label. #26 — the armed state names the count about to close. */
export function closeAllLabel(confirm: boolean, liveCount: number): string {
  return confirm ? `Confirm Close (${liveCount})` : 'Close All'
}

function FilterMenu({ f, placeholder, maxLen }: { f: FilterState; placeholder: string; maxLen?: number }): JSX.Element {
  const active = f.values.length > 0
  return (
    <Menu
      onOpenChange={(_e, d) => f.onOpenChange(d.open)}
      checkedValues={{ f: f.values }}
      onCheckedValueChange={(_e, d) => f.onChange(d.checkedItems)}
    >
      <MenuTrigger disableButtonEnhancement>
        <MenuButton size="small" appearance={active ? 'primary' : 'subtle'}>
          {filterLabel(f, placeholder, maxLen)}
        </MenuButton>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          {f.options.length === 0 && <MenuItem disabled>No values</MenuItem>}
          {f.options.map((opt) => (
            <MenuItemCheckbox key={opt} name="f" value={opt}>
              {maxLen && opt.length > maxLen ? opt.slice(0, maxLen - 1) + '…' : opt}
            </MenuItemCheckbox>
          ))}
          {active && (
            <>
              <MenuDivider />
              <MenuItem onClick={() => f.onChange([])}>Clear filter</MenuItem>
            </>
          )}
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

export function ConfigToolbar(props: ConfigToolbarProps): JSX.Element {
  const styles = useStyles()
  const {
    toolbarRef, compact, importProxyText, onImportProxyText, applyProxyImport, overlayProxy,
    importUrlText, onImportUrlText, applyUrlImport, overlayUrl,
    filterProxy, filterIp, filterGeo, filterProxyStatus, filterUrl, filterBrowserStatus, clearAllFilters, anyFilterActive,
    shownCount, totalSlots, validCount, invalidCount,
    liveCellCount, anyMuted, onMuteAllToggle, onVerifyAll, onReloadAll, onRelaunchAll,
    onRelaunchDead, deadCount,
    onCloseAll, closeAllConfirm, setCloseAllConfirm, overlayReloadAll, onApplyAll, applyLoading,
  } = props

  const noLive = liveCellCount === 0

  return (
    <div ref={toolbarRef} className={styles.toolbar}>
      <ImportPopover label="Proxies" hint="One per line. Line 1 → cell 1, etc." text={importProxyText}
        onText={onImportProxyText} onApply={applyProxyImport} onOpenChange={overlayProxy}
        placeholder={'user:pass@host:port\nhost:port:user:pass'} styles={styles}
        extra={<ProxyPoolBar text={importProxyText} onText={onImportProxyText} />} />
      <ImportPopover label="URLs" hint="One per line. Line 1 → cell 1, etc." text={importUrlText}
        onText={onImportUrlText} onApply={applyUrlImport} onOpenChange={overlayUrl}
        placeholder={'https://example.com\nhttps://other.com'} styles={styles} />

      <div className={styles.vdiv} />

      <Text size={200} className={styles.label}>Filter:</Text>
      <FilterMenu f={filterProxy} placeholder="Proxy" maxLen={22} />
      <FilterMenu f={filterIp} placeholder="Exit IP" maxLen={20} />
      <FilterMenu f={filterGeo} placeholder="Location" maxLen={24} />
      <FilterMenu f={filterProxyStatus} placeholder="Proxy Status" />
      <FilterMenu f={filterUrl} placeholder="URL" maxLen={28} />
      <FilterMenu f={filterBrowserStatus} placeholder="Browser" />
      {anyFilterActive && (
        <Button className={styles.clearBtn} size="small" appearance="transparent" onClick={clearAllFilters}>clear</Button>
      )}

      <div className={styles.grow} />

      {shownCount < totalSlots && (
        <Text className={styles.counts} style={{ color: tokens.colorBrandForeground2 }}>{shownCount} of {totalSlots} slots</Text>
      )}
      {validCount > 0 && (
        <Text className={styles.counts}>
          <span className={styles.ok}>{validCount}✓</span>
          {invalidCount > 0 && <span className={styles.bad}> {invalidCount}✗</span>}
        </Text>
      )}

      <div className={styles.vdiv} />

      {compact ? (
        <Menu onOpenChange={(_e, d) => overlayReloadAll(d.open)}>
          <MenuTrigger disableButtonEnhancement>
            <MenuButton size="small" appearance="subtle" disabled={noLive} icon={<MoreHorizontal20Regular />}>Actions</MenuButton>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              <MenuItem icon={anyMuted ? <Speaker216Regular /> : <SpeakerMute16Regular />} onClick={onMuteAllToggle}>{anyMuted ? 'Unmute All' : 'Mute All'}</MenuItem>
              <MenuItem icon={<ShieldCheckmark16Regular />} onClick={onVerifyAll}>Verify All</MenuItem>
              <MenuDivider />
              {RELOAD_MODES.map(([mode, label]) => (
                <MenuItem key={mode} icon={<ArrowClockwise16Regular />} onClick={() => onReloadAll(mode, label)}>{label}</MenuItem>
              ))}
              <MenuDivider />
              <MenuItem icon={<ArrowClockwise16Regular />} onClick={() => onRelaunchAll(false)}>Relaunch All — fresh session</MenuItem>
              <MenuItem icon={<ArrowClockwise16Regular />} onClick={() => onRelaunchAll(true)}>Relaunch All — reuse session</MenuItem>
              <MenuItem icon={<Warning16Regular />} disabled={deadCount === 0} onClick={onRelaunchDead}>Relaunch cells with failed proxies{deadCount > 0 ? ` (${deadCount})` : ''}</MenuItem>
              <MenuDivider />
              <MenuItem icon={closeAllConfirm ? <Warning16Regular /> : <Dismiss16Regular />} onClick={onCloseAll}>{closeAllLabel(closeAllConfirm, liveCellCount)}</MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      ) : (
        <>
          <Button size="small" appearance="subtle" disabled={noLive}
            icon={anyMuted ? <Speaker216Regular /> : <SpeakerMute16Regular />} onClick={onMuteAllToggle}>
            {anyMuted ? 'Unmute All' : 'Mute All'}
          </Button>
          <Button size="small" appearance="subtle" disabled={noLive} icon={<ShieldCheckmark16Regular />} onClick={onVerifyAll}>Verify All</Button>
          <Menu onOpenChange={(_e, d) => overlayReloadAll(d.open)}>
            <MenuTrigger disableButtonEnhancement>
              <MenuButton size="small" appearance="subtle" disabled={noLive} icon={<ArrowClockwise16Regular />}>Reload / Relaunch</MenuButton>
            </MenuTrigger>
            <MenuPopover>
              <MenuList>
                {RELOAD_MODES.map(([mode, label]) => (
                  <MenuItem key={mode} onClick={() => onReloadAll(mode, label)}>{label}</MenuItem>
                ))}
                <MenuDivider />
                <MenuItem onClick={() => onRelaunchAll(false)}>Relaunch All — fresh session</MenuItem>
                <MenuItem onClick={() => onRelaunchAll(true)}>Relaunch All — reuse session</MenuItem>
                <MenuItem disabled={deadCount === 0} onClick={onRelaunchDead}>Relaunch cells with failed proxies{deadCount > 0 ? ` (${deadCount})` : ''}</MenuItem>
              </MenuList>
            </MenuPopover>
          </Menu>
          <Button size="small" appearance="subtle" disabled={noLive}
            className={closeAllConfirm ? styles.closeArmed : undefined}
            icon={closeAllConfirm ? <Warning16Regular /> : <Dismiss16Regular />}
            onClick={onCloseAll} onBlur={() => setCloseAllConfirm(false)}>
            {closeAllLabel(closeAllConfirm, liveCellCount)}
          </Button>
        </>
      )}

      <div className={styles.vdiv} />

      {/* #7 — this is the table's primary "launch all"; the toolbar's URL-bar
          Launch is hidden whenever Advanced is open, so the two are never both on
          screen. The visible text is the accessible name (WCAG "Label in Name");
          no aria-label override that would diverge from it. */}
      {/* M2 / D11 — the toolbar "Launch all" is the primary, always-visible action;
          this in-table button is a secondary duplicate. "Launch all" (no slash). */}
      <Button size="small" appearance="secondary" disabled={applyLoading} onClick={onApplyAll}
        icon={applyLoading ? <Spinner size="tiny" /> : undefined} style={{ minWidth: '128px' }}>
        {applyLoading ? 'Applying…' : 'Launch all'}
      </Button>
    </div>
  )
}
