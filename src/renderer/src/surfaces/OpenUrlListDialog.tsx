import { useState } from 'react'
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Textarea,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components'
import { Dismiss24Regular } from '@fluentui/react-icons'
import { parseLines, gridForCount } from '../lib/launchPlan'

export interface OpenUrlListDialogProps {
  open: boolean
  onClose: () => void
  /** Launch one URL per cell (no proxy). The container resizes the grid. */
  onLaunch: (urls: string[]) => void
}

const useStyles = makeStyles({
  // fit-content lets the surface follow the textarea when it's dragged wider.
  surface: { maxWidth: '80vw', width: 'fit-content' },
  area: { width: '460px', minWidth: '320px', maxWidth: '78vw' },
  preview: {
    display: 'block',
    marginTop: tokens.spacingVerticalS,
    color: tokens.colorNeutralForeground3,
    lineHeight: tokens.lineHeightBase200,
  },
})

/**
 * Paste a list of URLs → open one per cell, no proxy. The grid-size preview is
 * shown inline (the dialog sits above the native cells, unlike a toast which
 * they would occlude), so the resize is visible before launch.
 */
export function OpenUrlListDialog({ open, onClose, onLaunch }: OpenUrlListDialogProps): JSX.Element {
  const styles = useStyles()
  const [text, setText] = useState('')

  const urls = parseLines(text)
  const count = urls.length
  const grid = gridForCount(Math.max(count, 1))

  const launch = (): void => {
    if (count === 0) return
    onLaunch(urls)
    setText('')
    onClose()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(_e, d) => {
        if (!d.open) onClose()
      }}
    >
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle
            action={
              <Button appearance="subtle" aria-label="Close" icon={<Dismiss24Regular />} onClick={onClose} />
            }
          >
            Open a list of URLs
          </DialogTitle>

          <DialogContent>
            <Textarea
              className={styles.area}
              value={text}
              onChange={(_e, d) => setText(d.value)}
              placeholder={'https://example.com\nhttps://another.com\n…'}
              textarea={{ rows: 10, style: { fontFamily: tokens.fontFamilyMonospace } }}
              resize="both"
            />
            <Text size={200} className={styles.preview}>
              {count === 0
                ? 'One URL per line — each opens in its own cell (no proxy needed).'
                : `${count} URL${count !== 1 ? 's' : ''} → resizes the grid to ${grid.rows}×${grid.cols}.`}
            </Text>
          </DialogContent>

          <DialogActions>
            <Button appearance="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button appearance="primary" disabled={count === 0} onClick={launch}>
              {count > 0 ? `Open ${count} URL${count !== 1 ? 's' : ''}` : 'Open'}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
