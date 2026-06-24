import * as RDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { type ReactNode } from 'react'
import { cx } from './cx'
import { withVars } from './style'
import { IconButton } from './IconButton'
import styles from './overlays.module.css'

export const Dialog = RDialog.Root
export const DialogTrigger = RDialog.Trigger
export const DialogClose = RDialog.Close

export interface DialogContentProps {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** Content width in px (clamped to viewport). Defaults to 520. */
  width?: number
  className?: string
}

/** Modal content with a titled header (+ close), scrollable body, optional footer. */
export function DialogContent({
  title,
  description,
  children,
  footer,
  width = 520,
  className,
}: DialogContentProps): JSX.Element {
  return (
    <RDialog.Portal>
      <RDialog.Overlay className={styles.dialogOverlay} />
      <RDialog.Content
        className={cx(styles.dialogContent, className)}
        style={withVars(undefined, { '--dlg-w': `${width}px` })}
      >
        <div className={styles.dialogHead}>
          <RDialog.Title className={styles.dialogTitle}>{title}</RDialog.Title>
          <RDialog.Close asChild>
            <IconButton aria-label="Close" size="sm">
              <X size={16} />
            </IconButton>
          </RDialog.Close>
        </div>
        {description && <RDialog.Description className={styles.dialogDesc}>{description}</RDialog.Description>}
        <div className={styles.dialogBody}>{children}</div>
        {footer && <div className={styles.dialogFooter}>{footer}</div>}
      </RDialog.Content>
    </RDialog.Portal>
  )
}
