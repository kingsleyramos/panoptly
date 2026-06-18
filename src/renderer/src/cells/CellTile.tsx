import * as React from 'react'
import { makeStyles, mergeClasses, tokens, Text } from '@fluentui/react-components'
import { Add24Regular, Rocket20Regular, SpeakerMute16Filled } from '@fluentui/react-icons'
import CellChrome from '../CellChrome'
import type { CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

export interface CellTileProps {
  index: number
  /** Absolute position + size of the slot (computed by the grid layout). */
  style: React.CSSProperties
  isLive: boolean
  /** Highlighted via table-row / IPC hover sync. */
  isHovered: boolean
  /** This cell is expanded to fill the grid area. */
  soloed?: boolean
  chromeVisible: boolean
  muted: boolean
  label?: string
  hasProxy: boolean
  proxyRaw?: string
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  /** Show the onboarding hint (first empty slot, nothing running yet). */
  showHint: boolean
  onHoverEnter: () => void
  onHoverLeave: () => void
  onLaunch: () => void
}

const useStyles = makeStyles({
  tile: {
    position: 'absolute',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    transitionProperty: 'box-shadow, border-color, background-color',
    transitionDuration: tokens.durationNormal,
    transitionTimingFunction: tokens.curveEasyEase,
    zIndex: 1,
  },
  live: { backgroundColor: tokens.colorNeutralBackground1 },
  empty: {
    backgroundColor: tokens.colorNeutralBackground2,
    cursor: 'pointer',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground2Hover,
      border: `1px solid ${tokens.colorNeutralStroke1}`,
    },
  },
  selected: {
    outline: `2px solid ${tokens.colorBrandStroke1}`,
    outlineOffset: '-2px',
    boxShadow: tokens.shadow8,
    zIndex: 2,
  },
  emptyInner: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacingVerticalM,
    userSelect: 'none',
  },
  addCircle: {
    width: '44px',
    height: '44px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    transitionProperty: 'background-color, color',
    transitionDuration: tokens.durationNormal,
    transitionTimingFunction: tokens.curveEasyEase,
  },
  launchRow: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    color: tokens.colorNeutralForeground2,
  },
  hint: {
    color: tokens.colorNeutralForeground4,
    textAlign: 'center',
    maxWidth: '80%',
    lineHeight: tokens.lineHeightBase200,
  },
  badges: {
    position: 'absolute',
    top: '6px',
    right: '6px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '2px',
    zIndex: 10,
    pointerEvents: 'none',
    userSelect: 'none',
    maxWidth: '60%',
  },
  mutedIcon: { color: tokens.colorBrandForeground2, fontSize: '12px' },
  labelText: {
    fontSize: '9px',
    fontStyle: 'italic',
    color: tokens.colorNeutralForeground3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
})

/**
 * A single grid slot. Live cells are covered by a native browser view, so the
 * DOM tile renders only the chrome strip + status overlays; empty slots get a
 * Fluent empty-state with a launch affordance. Selection mirrors table hover.
 */
export function CellTile(props: CellTileProps): JSX.Element {
  const styles = useStyles()
  const {
    style, isLive, isHovered, soloed, chromeVisible, muted, label, hasProxy, proxyRaw,
    navState, proxyVerified, showHint, index, onHoverEnter, onHoverLeave, onLaunch,
  } = props

  return (
    <div
      style={style}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
      className={mergeClasses(
        styles.tile,
        isLive ? styles.live : styles.empty,
        isHovered && styles.selected,
      )}
    >
      {isLive ? (
        <>
          {(muted || label) && (
            <div className={styles.badges}>
              {muted && <SpeakerMute16Filled className={styles.mutedIcon} />}
              {label && <span className={styles.labelText}>{label}</span>}
            </div>
          )}
          {chromeVisible && (
            <CellChrome
              slotIndex={index}
              navState={navState}
              proxyVerified={proxyVerified}
              muted={muted}
              hasProxy={hasProxy}
              proxyRaw={proxyRaw}
              soloed={soloed}
            />
          )}
        </>
      ) : (
        <div
          className={styles.emptyInner}
          onClick={onLaunch}
          role="button"
          aria-label={`Launch cell ${index + 1}`}
        >
          <div className={styles.addCircle}>
            <Add24Regular />
          </div>
          <span className={styles.launchRow}>
            <Rocket20Regular />
            <Text size={200}>Launch</Text>
          </span>
          {showHint && (
            <Text size={200} className={styles.hint}>
              Type a URL above and click Launch — or click here to open it
            </Text>
          )}
        </div>
      )}
    </div>
  )
}
