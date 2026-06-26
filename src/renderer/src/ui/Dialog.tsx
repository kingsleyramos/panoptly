import * as RDialog from '@radix-ui/react-dialog'
import { CloseIcon } from './icons'
import { type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { cx } from './cx'
import { withVars } from './style'
import { IconButton } from './IconButton'
import { useOverlayChrome, useHideCellsWhileOpen } from '../hooks/useCellOverlay'
import './overlays.css'

/** Modal root. Hides the native cell views (which composite above the DOM)
    while it's open so the modal is never occluded — controlled dialogs via the
    `open` prop, trigger-driven ones via onOpenChange. */
export function Dialog({ open, onOpenChange, ...rest }: ComponentPropsWithoutRef<typeof RDialog.Root>): JSX.Element {
  useHideCellsWhileOpen(!!open) // controlled (programmatic) open
  const composed = useOverlayChrome(onOpenChange) // trigger-driven open
  return <RDialog.Root open={open} onOpenChange={open === undefined ? composed : onOpenChange} {...rest} />
}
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
      <RDialog.Overlay className="dialog__overlay" />
      <RDialog.Content
        className={cx('dialog__content', className)}
        style={withVars(undefined, { '--dlg-w': `${width}px` })}
      >
        <div className="dialog__head">
          <RDialog.Title className="dialog__title">{title}</RDialog.Title>
          <RDialog.Close asChild>
            <IconButton aria-label="Close" size="sm">
              <CloseIcon size={16} />
            </IconButton>
          </RDialog.Close>
        </div>
        {description && <RDialog.Description className="dialog__desc">{description}</RDialog.Description>}
        <div className="dialog__body">{children}</div>
        {footer && <div className="dialog__footer">{footer}</div>}
      </RDialog.Content>
    </RDialog.Portal>
  )
}
