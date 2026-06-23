import * as React from 'react'
import { makeStyles, tokens, Textarea } from '@fluentui/react-components'

/**
 * A monospace textarea with a 1-based line-number gutter (line 1 → cell 1),
 * matching the table's "#" column. Shared so the launch-bar Quick-proxies popover
 * and the Advanced import popover present the SAME affordance (N7 — the two proxy
 * surfaces used to differ: plain Textarea vs gutter, with contradictory copy).
 */
const useStyles = makeStyles({
  nt: {
    display: 'flex',
    height: '176px',
    overflow: 'hidden',
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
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
      fontSize: tokens.fontSizeBase200,
      lineHeight: '18px',
      whiteSpace: 'pre',
      overflowX: 'auto',
    },
  },
})

export function NumberedTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  ariaLabel?: string
}): JSX.Element {
  const styles = useStyles()
  const areaRef = React.useRef<HTMLTextAreaElement>(null)
  const numsRef = React.useRef<HTMLDivElement>(null)
  const lineCount = Math.max(value.split('\n').length, 8)
  const syncScroll = (): void => {
    if (areaRef.current && numsRef.current) numsRef.current.scrollTop = areaRef.current.scrollTop
  }
  return (
    <div className={styles.nt}>
      <div ref={numsRef} className={styles.ntNums} aria-hidden="true">
        {/* #12 — 1-based gutter: line 1 → cell 1 (matches the table "#" column). */}
        {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <Textarea
        ref={areaRef}
        className={styles.ntArea}
        appearance="filled-darker"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={(_e, d) => onChange(d.value)}
        onScroll={syncScroll}
        resize="none"
      />
    </div>
  )
}
