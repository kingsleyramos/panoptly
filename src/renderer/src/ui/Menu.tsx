import * as RMenu from '@radix-ui/react-dropdown-menu'
import { CheckIcon, CircleIcon } from './icons'
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { cx } from './cx'
import { useOverlayChrome } from '../hooks/useCellOverlay'
import styles from './overlays.module.css'

/** Dropdown menu primitives. Compose: <Menu><MenuTrigger asChild>…</MenuTrigger>
    <MenuContent><MenuItem/>…</MenuContent></Menu>. Opening hides the native cell
    views (which composite above the DOM) so the menu is never occluded. */
export function Menu({ onOpenChange, ...rest }: ComponentPropsWithoutRef<typeof RMenu.Root>): JSX.Element {
  return <RMenu.Root onOpenChange={useOverlayChrome(onOpenChange)} {...rest} />
}
export const MenuTrigger = RMenu.Trigger
export const MenuRadioGroup = RMenu.RadioGroup
export const MenuSub = RMenu.Sub
export const MenuSubTrigger = RMenu.SubTrigger

export function MenuContent({
  children,
  className,
  sideOffset = 6,
  align = 'start',
  ...rest
}: ComponentPropsWithoutRef<typeof RMenu.Content>): JSX.Element {
  return (
    <RMenu.Portal>
      <RMenu.Content
        className={cx(styles['menu__content'], className)}
        sideOffset={sideOffset}
        align={align}
        collisionPadding={8}
        {...rest}
      >
        {children}
      </RMenu.Content>
    </RMenu.Portal>
  )
}

export interface MenuItemProps extends ComponentPropsWithoutRef<typeof RMenu.Item> {
  danger?: boolean
  shortcut?: ReactNode
}
export const MenuItem = forwardRef<HTMLDivElement, MenuItemProps>(function MenuItem(
  { danger, shortcut, className, children, ...rest },
  ref,
) {
  return (
    <RMenu.Item ref={ref} className={cx(styles['menu__item'], danger && styles['menu__item--danger'], className)} {...rest}>
      {children}
      {shortcut && <span className={styles['menu__right-slot']}>{shortcut}</span>}
    </RMenu.Item>
  )
})

export function MenuCheckboxItem({
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RMenu.CheckboxItem>): JSX.Element {
  return (
    <RMenu.CheckboxItem className={cx(styles['menu__item'], styles['menu__check-item'], className)} {...rest}>
      <RMenu.ItemIndicator className={styles['menu__item-indicator']}>
        <CheckIcon size={14} />
      </RMenu.ItemIndicator>
      {children}
    </RMenu.CheckboxItem>
  )
}

export function MenuRadioItem({
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RMenu.RadioItem>): JSX.Element {
  return (
    <RMenu.RadioItem className={cx(styles['menu__item'], styles['menu__check-item'], className)} {...rest}>
      <RMenu.ItemIndicator className={styles['menu__item-indicator']}>
        <CircleIcon size={7} fill="currentColor" />
      </RMenu.ItemIndicator>
      {children}
    </RMenu.RadioItem>
  )
}

export function MenuSeparator(): JSX.Element {
  return <RMenu.Separator className={styles['menu__separator']} />
}

export function MenuLabel({ children }: { children: ReactNode }): JSX.Element {
  return <RMenu.Label className={styles['menu__label']}>{children}</RMenu.Label>
}
