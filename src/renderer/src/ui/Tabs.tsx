import * as RTabs from '@radix-ui/react-tabs'
import { type ComponentPropsWithoutRef } from 'react'
import { cx } from './cx'
import styles from './overlays.module.css'

export const Tabs = RTabs.Root

export function TabsList({
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RTabs.List>): JSX.Element {
  return (
    <RTabs.List className={cx(styles['tabs__list'], className)} {...rest}>
      {children}
    </RTabs.List>
  )
}

export function TabsTrigger({
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RTabs.Trigger>): JSX.Element {
  return (
    <RTabs.Trigger className={cx(styles['tabs__trigger'], className)} {...rest}>
      {children}
    </RTabs.Trigger>
  )
}

export function TabsContent({
  children,
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RTabs.Content>): JSX.Element {
  return (
    <RTabs.Content className={cx(styles['tabs__content'], className)} {...rest}>
      {children}
    </RTabs.Content>
  )
}
