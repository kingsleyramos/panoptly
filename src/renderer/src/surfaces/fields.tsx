import { type ReactNode } from 'react'
import { InfoIcon } from '../ui/icons'
import { Switch, Tooltip, Input } from '../ui'
import './fields.css'

function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <Tooltip content={text}>
      <span className="field__info" tabIndex={0} role="img" aria-label="More info">
        <InfoIcon size={13} />
      </span>
    </Tooltip>
  )
}

export function Field({
  label,
  info,
  hint,
  error,
  children,
}: {
  label?: ReactNode
  info?: string
  hint?: ReactNode
  error?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <div className="field">
      {label && (
        <span className="field__label">
          {label}
          {info && <InfoTip text={info} />}
        </span>
      )}
      {children}
      {error && <span className="field__error">{error}</span>}
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  )
}

export function SwitchField({
  checked,
  onChange,
  disabled,
  label,
  info,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  label: ReactNode
  info?: string
  hint?: ReactNode
}): JSX.Element {
  return (
    <div className="switch-field">
      <label className="switch-field__row">
        <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={typeof label === 'string' ? label : undefined} />
        <span className="switch-field__label">
          {label}
          {info && <InfoTip text={info} />}
        </span>
      </label>
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  )
}

/** A clamped integer input — the value is held within [min, max]. */
export function NumberField({
  label,
  info,
  hint,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: ReactNode
  info?: string
  hint?: ReactNode
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
}): JSX.Element {
  return (
    <Field label={label} info={info} hint={hint}>
      <Input
        type="number"
        mono
        min={min}
        max={max}
        step={step}
        value={String(value)}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10)
          if (Number.isFinite(v)) onChange(Math.max(min, Math.min(max, v)))
        }}
      />
    </Field>
  )
}
