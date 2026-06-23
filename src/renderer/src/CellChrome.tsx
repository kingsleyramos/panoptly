import * as React from 'react'
import { useState, useEffect, useCallback } from 'react'
import {
  makeStyles,
  mergeClasses,
  tokens,
  Button,
  SplitButton,
  Input,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
  type MenuButtonProps,
} from '@fluentui/react-components'
import {
  ChevronLeft16Regular,
  ChevronRight16Regular,
  ArrowClockwise16Regular,
  ArrowSync16Regular,
  Edit16Regular,
  Dismiss16Regular,
  Globe16Regular,
  ShieldProhibitedRegular,
  ShieldCheckmark16Regular,
  Speaker216Regular,
  SpeakerMute16Regular,
  MoreHorizontal16Regular,
} from '@fluentui/react-icons'
import { useCellOverlay } from './hooks/useCellOverlay'
import { CellActionItems } from './cells/CellActionItems'
import { ProxyEditDialog } from './surfaces/ProxyEditDialog'
import { getProxyErrorLabel, getProxyErrorMessage } from './lib/proxyErrorMessages'
import { STATUS_TOKEN, STATUS_ICON } from './lib/cellStatus'
import { browserStatusTip } from './lib/loadErrors'
import { CELL_CHROME_HEIGHT } from '../../shared/constants'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus, CellLabelMode, ReloadMode } from '../../shared/types'

interface Props {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  /** Browser navigation status — drives a dot that matches the table's column. */
  browserStatus?: CellStatus
  /** Last page-load failure (matches the table + the cell badge). */
  loadError?: { code: number; description: string }
  muted?: boolean
  hasProxy?: boolean
  /** Raw proxy line (for "copy proxy" in the overflow menu). */
  proxyRaw?: string
  /** This cell is expanded to fill the grid area. */
  soloed?: boolean
  /** Mirror/co-pilot mode is on (Phase M) — show the leader/lead indicator. */
  mirroring?: boolean
  /** This cell is the mirror leader. */
  isLeader?: boolean
  /** Promote this cell to mirror leader. */
  onMakeLeader?: () => void
  /** D4 — what to emphasize: 'url' (URL bar, IP glyph only), 'exitip' (exit IP,
   *  no URL bar), or 'both' (default). Lets dense grids drop chrome they don't need. */
  cellLabel?: CellLabelMode
}

const useStyles = makeStyles({
  chrome: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXXS,
    paddingLeft: tokens.spacingHorizontalXS,
    paddingRight: tokens.spacingHorizontalXS,
    flexShrink: 0,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground3,
  },
  chromeDead: {
    backgroundColor: tokens.colorStatusDangerBackground1,
    borderBottomColor: tokens.colorStatusDangerBorder1,
  },
  urlInput: { flex: 1, minWidth: 0 },
  none: {
    // #34 — Foreground3 (matches other secondary strip text); Foreground4 made
    // the "no proxy configured" signal nearly invisible.
    color: tokens.colorNeutralForeground3,
    paddingLeft: tokens.spacingHorizontalXS,
    paddingRight: tokens.spacingHorizontalXS,
    flexShrink: 0,
    userSelect: 'none',
    fontSize: tokens.fontSizeBase200,
  },
  ipBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    flexShrink: 0,
    border: 'none',
    background: 'transparent',
    borderRadius: tokens.borderRadiusSmall,
    paddingLeft: tokens.spacingHorizontalXS,
    paddingRight: tokens.spacingHorizontalXS,
    height: '22px',
    // #32 — the exit IP is the headline datum; let it flex up to ~40% (cap 320px)
    // and truncate the URL input first instead of clipping the IP at a fixed 110px.
    maxWidth: 'min(40%, 320px)',
    fontSize: tokens.fontSizeBase200,
    cursor: 'pointer',
    outlineStyle: 'none',
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '1px',
    },
  },
  ipText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  ipOk: {
    color: tokens.colorStatusSuccessForeground1,
    ':hover': { backgroundColor: tokens.colorStatusSuccessBackground1 },
  },
  ipDead: { color: tokens.colorStatusDangerForeground1, cursor: 'default' },
  ipPending: { color: tokens.colorNeutralForeground3, cursor: 'default' },
  // #7 — the real (no-proxy) IP is amber to read as "exposed", distinct from the
  // green/neutral proxy exit IP.
  ipReal: { color: tokens.colorStatusWarningForeground1 },
  mutedBtn: { color: tokens.colorBrandForeground1 },
  // Browser-status indicator — a distinct shape per state (#16) in the status
  // color, so it reads without relying on color alone.
  statusDot: {
    display: 'inline-flex',
    alignItems: 'center',
    flexShrink: 0,
    marginLeft: tokens.spacingHorizontalXXS,
    marginRight: tokens.spacingHorizontalXXS,
  },
  statusPulse: { animationName: { '50%': { opacity: 0.35 } }, animationDuration: '1s', animationIterationCount: 'infinite' },
  // #16 — the mirror leader/lead indicator lives INSIDE the chrome row (a flex
  // child), not a floating overlay, so it can never sit on top of the back /
  // forward / reload buttons.
  mirrorPill: {
    flexShrink: 0,
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.04em',
    color: tokens.colorNeutralForegroundOnBrand,
    backgroundColor: tokens.colorBrandBackground,
    padding: '1px 6px',
    borderRadius: tokens.borderRadiusCircular,
    userSelect: 'none',
  },
  mirrorLeadBtn: {
    flexShrink: 0,
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '0.04em',
    color: tokens.colorNeutralForeground2,
    backgroundColor: tokens.colorNeutralBackground3,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    padding: '1px 6px',
    borderRadius: tokens.borderRadiusCircular,
    cursor: 'pointer',
    outlineStyle: 'none',
    ':hover': { backgroundColor: tokens.colorNeutralBackground3Hover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '1px' },
  },
})

export default function CellChrome({ slotIndex, navState, proxyVerified, browserStatus, loadError, muted = false, hasProxy = false, proxyRaw, soloed = false, mirroring = false, isLeader = false, onMakeLeader, cellLabel = 'both' }: Props): JSX.Element {
  // D4 — emphasis modes: 'url' drops the exit-IP text (glyph stays as status),
  // 'exitip' drops the URL bar so the exit IP gets the room (dense grids).
  const showUrl = cellLabel !== 'exitip'
  const showIpText = cellLabel !== 'url'
  const styles = useStyles()
  const [urlInput, setUrlInput] = useState(navState?.url ?? '')
  const [focused, setFocused] = useState(false)
  const [reloadOpen, setReloadOpen] = useState(false)
  const [overflowOpen, setOverflowOpen] = useState(false)
  const [editProxyOpen, setEditProxyOpen] = useState(false)
  const overlayDropdown = useCellOverlay()

  const handleReloadOpenChange = useCallback((open: boolean) => {
    setReloadOpen(open)
    overlayDropdown(open)
  }, [overlayDropdown])

  const handleOverflowOpenChange = useCallback((open: boolean) => {
    setOverflowOpen(open)
    overlayDropdown(open)
  }, [overlayDropdown])

  useEffect(() => {
    if (!focused && navState?.url !== undefined) setUrlInput(navState.url)
  }, [navState?.url, focused])

  const commitUrl = (): void => {
    const raw = urlInput.trim(); if (!raw) return
    const url = raw.startsWith('http') ? raw : `https://${raw}`
    window.panoptly.cell.loadUrl(slotIndex, url); setFocused(false)
  }

  const reload = (mode: ReloadMode): void => {
    void window.panoptly.cell.reload(slotIndex, mode)
  }

  const isDead = proxyVerified?.dead === true
  // M4 — a crashed renderer makes any prior proxy verification stale. Keep the
  // last-known exit IP visible but neutralized ("last verified"), never a healthy
  // green badge that reads as all-clear on a dead cell.
  const crashed = browserStatus === 'crashed'
  const ipStale = crashed && !!proxyVerified && !isDead
  const ipLabel = proxyVerified && !isDead
    ? [proxyVerified.ip, proxyVerified.geo].filter(Boolean).join(' · ')
    : proxyVerified ? getProxyErrorLabel(proxyVerified)
    : '…'

  const proxyTitle = proxyVerified
    ? isDead
      ? getProxyErrorMessage(proxyVerified)
      : ipStale
        ? `Last verified ${proxyVerified.ip} · ${proxyVerified.geo} — this cell crashed; relaunch to re-check`
        : `${proxyVerified.ip} · ${proxyVerified.geo} — click to copy`
    : 'Verifying proxy…'

  // Browser-status dot — identical key/colors/tooltip to the table's Browser
  // column (the chrome only renders for live cells, so never 'empty').
  // #14 — browser-load and proxy-health are separate signals: when the proxy is
  // dead, neutralize the browser dot so a "loaded page" doesn't read as healthy
  // (the red shield carries the proxy-failure signal).
  const browserKey = browserStatus === 'dead' ? 'error' : (browserStatus ?? 'idle')
  const browserColor = isDead
    ? STATUS_TOKEN.empty
    : STATUS_TOKEN[browserKey] ?? STATUS_TOKEN.idle
  const BrowserStatusIcon = STATUS_ICON[browserKey] ?? STATUS_ICON.idle
  const browserDesc = isDead
    ? 'Proxy down — browser status not meaningful'
    : browserStatusTip(browserKey, loadError)

  return (
    <div
      style={{ height: CELL_CHROME_HEIGHT }}
      className={mergeClasses(
        styles.chrome,
        // M4 — danger-weight the strip for a crashed renderer too, not only a
        // dead proxy, so a crash is unmistakable in a dense grid.
        (isDead || crashed) && styles.chromeDead,
        // #35 — no muted tint: Background3Hover vs Background3 is imperceptible.
        // The brand-coloured mute icon is the reliable "muted" signal.
      )}
      onContextMenu={(e) => { e.preventDefault(); handleOverflowOpenChange(true) }}
    >
      {/* #16 — mirror leader/lead lives in the chrome flow (first child), so it
          never overlaps the nav buttons the way the old floating badge did. */}
      {mirroring && (
        isLeader ? (
          <span className={styles.mirrorPill}>LEADER</span>
        ) : (
          <Tooltip content="Make this cell the mirror leader" relationship="label">
            <button
              type="button"
              className={styles.mirrorLeadBtn}
              aria-label={`Make cell ${slotIndex + 1} the mirror leader`}
              onClick={onMakeLeader}
            >
              Take lead
            </button>
          </Tooltip>
        )
      )}

      <Tooltip content="Back" relationship="label">
        <Button appearance="subtle" size="small" icon={<ChevronLeft16Regular />}
          disabled={!navState?.canGoBack}
          onClick={() => window.panoptly.cell.navigateBack(slotIndex)} />
      </Tooltip>

      <Tooltip content="Forward" relationship="label">
        <Button appearance="subtle" size="small" icon={<ChevronRight16Regular />}
          disabled={!navState?.canGoForward}
          onClick={() => window.panoptly.cell.navigateForward(slotIndex)} />
      </Tooltip>

      {/* Reload / Stop — #17: a real SplitButton. Left part = default reload
          (or stop while loading); the chevron part is a keyboard-reachable menu
          trigger (aria-haspopup) for hard-reload / clear-cookies / relaunch.
          Right-clicking the primary still opens the same menu. */}
      <Menu open={reloadOpen} onOpenChange={(_e, d) => handleReloadOpenChange(d.open)}>
        <MenuTrigger disableButtonEnhancement>
          {(triggerProps: MenuButtonProps) => (
            <SplitButton
              appearance="subtle"
              size="small"
              // M4 — a crashed renderer can't reload; greying the control points
              // the user at the inline Relaunch (which mints a fresh wc) instead.
              disabled={crashed}
              menuButton={{ ...triggerProps, 'aria-label': 'More reload options' }}
              primaryActionButton={{
                onClick: () => reload('normal'),
                onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); handleReloadOpenChange(true) },
                title: navState?.isLoading ? 'Stop' : 'Reload',
                'aria-label': navState?.isLoading ? 'Stop loading' : 'Reload',
              }}
              icon={navState?.isLoading ? <Dismiss16Regular /> : <ArrowClockwise16Regular />}
            />
          )}
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem onClick={() => reload('normal')}>Reload</MenuItem>
            <MenuItem onClick={() => reload('hard')}>Hard reload (ignore cache)</MenuItem>
            <MenuDivider />
            <MenuItem onClick={() => reload('hard-clear-cookies')}>Hard reload + clear cookies</MenuItem>
            <MenuItem onClick={() => reload('clear-all')}>Hard reload + clear all site data</MenuItem>
            <MenuDivider />
            <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', false)}>
              Relaunch — fresh session
            </MenuItem>
            <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, '', navState?.url ?? '', true)}>
              Relaunch — reuse session
            </MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>

      {/* Browser-status indicator — distinct shape + color per state (#16).
          N15 — NOT a tab stop: a status indicator isn't actionable (30 wasted
          stops at scale); the tooltip + role="img" still label it for AT. */}
      <Tooltip content={browserDesc} relationship="label">
        <span
          className={mergeClasses(
            styles.statusDot,
            browserKey === 'loading' && styles.statusPulse,
          )}
          style={{ color: browserColor }}
          role="img"
          aria-label={`Browser status: ${browserKey}`}
          data-status={browserKey}
        >
          <BrowserStatusIcon />
        </span>
      </Tooltip>

      {/* #5 — a crashed renderer can't reload; offer an inline Relaunch (fresh wc) */}
      {browserStatus === 'crashed' && (
        <Tooltip content="This cell crashed — relaunch it" relationship="label">
          <Button
            appearance="subtle"
            size="small"
            icon={<ArrowClockwise16Regular />}
            aria-label="Relaunch crashed cell"
            onClick={() =>
              window.panoptly.cell.launch(slotIndex, proxyRaw ?? '', navState?.url ?? 'about:blank', false)
            }
          >
            Relaunch
          </Button>
        </Tooltip>
      )}

      {/* URL bar — hidden in 'exitip' label mode (D4) to free room for the IP */}
      {showUrl && (
        <Input
          className={styles.urlInput}
          size="small"
          appearance="filled-darker"
          value={urlInput}
          placeholder="URL"
          onChange={(_e, d) => setUrlInput(d.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); if (navState?.url) setUrlInput(navState.url) }}
          onKeyDown={(e) => { if (e.key === 'Enter') commitUrl() }}
          input={{ style: { fontSize: tokens.fontSizeBase200 } }}
        />
      )}

      {/* IP / geo badge — click to copy IP. #7 — with no proxy, show the user's
          REAL detected IP in amber (it's exposed), not just "—". */}
      {!hasProxy ? (
        proxyVerified?.direct && proxyVerified.ip && !crashed ? (
          <Tooltip content={`Your real IP — no proxy on this cell. Click to copy.`} relationship="label">
            <button
              className={mergeClasses(styles.ipBtn, styles.ipReal)}
              onClick={() => navigator.clipboard.writeText(proxyVerified.ip).catch(() => {})}
            >
              <Globe16Regular style={{ fontSize: '16px' }} />
              {showIpText && <span className={styles.ipText}>{proxyVerified.ip}</span>}
            </button>
          </Tooltip>
        ) : (
          <span className={styles.none}>—</span>
        )
      ) : (
        <>
          <Tooltip content={proxyTitle} relationship="label">
            <button
              className={mergeClasses(
                styles.ipBtn,
                isDead ? styles.ipDead : (proxyVerified && !crashed) ? styles.ipOk : styles.ipPending,
              )}
              onClick={() => {
                // M4 — don't copy a stale IP from a crashed cell as if verified.
                if (!proxyVerified || isDead || crashed) return
                navigator.clipboard.writeText(proxyVerified.ip).catch(() => {})
              }}
            >
              {/* N44 — the proxy-health glyph is one shield family: prohibited when
                  down, checkmark when verified (the old Wifi1 read as a network
                  bars metaphor, not "verified proxy"). */}
              {isDead
                ? <ShieldProhibitedRegular style={{ fontSize: '16px' }} />
                : (proxyVerified && !crashed)
                  ? <ShieldCheckmark16Regular style={{ fontSize: '16px' }} />
                  : null}
              {/* #6 — show the short failure reason (Timed out / Auth failed / …)
                  beside the shield, not just on hover. D4 — 'url' mode drops the
                  text, keeping just the shield glyph as a compact status. */}
              {showIpText && <span className={styles.ipText}>{ipLabel}</span>}
            </button>
          </Tooltip>
          {/* #27 — one-click re-verify for THIS cell, no relaunch. Available
              whenever a proxy is set (it's the chrome "✓" the docs promise),
              not only after a failure. N44 — a sync glyph marks this as the
              re-verify ACTION, distinct from the shield STATUS in the badge. */}
          <Tooltip content={isDead ? 'Retry — re-verify this proxy' : 'Re-verify this proxy'} relationship="label">
            <Button
              appearance="subtle"
              size="small"
              aria-label={isDead ? 'Retry proxy verification' : 'Re-verify proxy'}
              icon={<ArrowSync16Regular />}
              onClick={() => window.panoptly.cell.verify(slotIndex)}
            />
          </Tooltip>
          {/* M5 — recover a dead proxy in place: relaunch (fresh session, same
              proxy) and edit-proxy, beside the inline Re-verify. No trip to the
              Advanced table. Shown only when the proxy is actually down. */}
          {isDead && (
            <>
              <Tooltip content="Relaunch this cell (fresh session)" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  aria-label={`Relaunch cell ${slotIndex + 1} with a fresh session`}
                  icon={<ArrowSync16Regular />}
                  onClick={() =>
                    window.panoptly.cell.launch(slotIndex, proxyRaw ?? '', navState?.url ?? 'about:blank', false)
                  }
                />
              </Tooltip>
              <Tooltip content="Edit this cell’s proxy" relationship="label">
                <Button
                  appearance="subtle"
                  size="small"
                  aria-label={`Edit proxy for cell ${slotIndex + 1}`}
                  icon={<Edit16Regular />}
                  onClick={() => setEditProxyOpen(true)}
                />
              </Tooltip>
            </>
          )}
        </>
      )}

      {/* Mute / unmute */}
      <Tooltip content={muted ? 'Unmute this cell' : 'Mute this cell'} relationship="label">
        <Button
          appearance="subtle"
          size="small"
          className={muted ? styles.mutedBtn : undefined}
          aria-label={muted ? 'Unmute this cell' : 'Mute this cell'}
          icon={muted ? <SpeakerMute16Regular /> : <Speaker216Regular />}
          onClick={() => window.panoptly.cell.setMuted(slotIndex, !muted)}
        />
      </Tooltip>

      {/* Overflow — right-click the chrome opens this too */}
      <Menu open={overflowOpen} onOpenChange={(_e, d) => handleOverflowOpenChange(d.open)}>
        <MenuTrigger disableButtonEnhancement>
          <Tooltip content="More actions" relationship="label">
            <Button appearance="subtle" size="small" aria-label="More actions" icon={<MoreHorizontal16Regular />} />
          </Tooltip>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <CellActionItems
              slotIndex={slotIndex}
              proxyRaw={proxyRaw}
              proxyVerified={proxyVerified}
              navUrl={navState?.url}
              soloed={soloed}
            />
          </MenuList>
        </MenuPopover>
      </Menu>

      {/* Close */}
      <Tooltip content="Close cell" relationship="label">
        <Button
          appearance="subtle"
          size="small"
          aria-label="Close cell"
          icon={<Dismiss16Regular />}
          onClick={() => window.panoptly.cell.close(slotIndex)}
        />
      </Tooltip>

      {/* M5 — in-place proxy editor (opened from the dead-proxy Edit button) */}
      <ProxyEditDialog
        open={editProxyOpen}
        slotIndex={slotIndex}
        currentProxy={proxyRaw ?? ''}
        onApply={(p) =>
          window.panoptly.cell.launch(slotIndex, p, navState?.url ?? 'about:blank', false)
        }
        onClose={() => setEditProxyOpen(false)}
      />
    </div>
  )
}
