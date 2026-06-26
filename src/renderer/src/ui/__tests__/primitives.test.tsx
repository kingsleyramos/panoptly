import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import {
  Button,
  IconButton,
  Pill,
  Spinner,
  SegmentedControl,
  Input,
  Textarea,
  Switch,
  Checkbox,
  RadioGroup,
} from '@/ui'

// The custom component library replaces Fluent. These lock in the behavior the
// migrated surfaces rely on: roles, accessible names, and change callbacks.

describe('Button', () => {
  it('renders children and fires onClick', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Launch</Button>)
    fireEvent.click(screen.getByRole('button', { name: 'Launch' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not fire onClick when disabled', () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        Nope
      </Button>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Nope' }))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('defaults to type=button (never submits a form)', () => {
    render(<Button>X</Button>)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button')
  })
})

describe('IconButton', () => {
  it('exposes its aria-label as the accessible name', () => {
    render(
      <IconButton aria-label="Mute cell">
        <span aria-hidden>icon</span>
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Mute cell' })).toBeInTheDocument()
  })
})

describe('Pill', () => {
  it('renders its label', () => {
    render(<Pill variant="solid" color="var(--accent-strong)">LEADER</Pill>)
    expect(screen.getByText('LEADER')).toBeInTheDocument()
  })
})

describe('SegmentedControl', () => {
  it('calls onValueChange with the clicked option', () => {
    const onChange = vi.fn()
    render(
      <SegmentedControl
        value="grid"
        onValueChange={onChange}
        options={[
          { value: 'grid', label: 'Grid' },
          { value: 'table', label: 'Table' },
        ]}
      />,
    )
    fireEvent.click(screen.getByText('Table'))
    expect(onChange).toHaveBeenCalledWith('table')
  })
})

describe('Switch', () => {
  it('reports the toggled value on click', () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onCheckedChange={onChange} aria-label="Auto restore" />)
    fireEvent.click(screen.getByRole('switch', { name: 'Auto restore' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })
})

describe('Checkbox', () => {
  it('reports checked on click', () => {
    const onChange = vi.fn()
    render(<Checkbox checked={false} onCheckedChange={onChange} aria-label="Live only" />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Live only' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })
})

describe('RadioGroup', () => {
  it('selects an option by its label', () => {
    const onChange = vi.fn()
    render(
      <RadioGroup
        value="csv"
        onValueChange={onChange}
        aria-label="Format"
        options={[
          { value: 'csv', label: 'CSV' },
          { value: 'json', label: 'JSON' },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }))
    expect(onChange).toHaveBeenCalledWith('json')
  })
})

describe('Input / Textarea', () => {
  it('Input forwards value + onChange', () => {
    const onChange = vi.fn()
    render(<Input value="" onChange={onChange} placeholder="Filter cells" />)
    fireEvent.change(screen.getByPlaceholderText('Filter cells'), { target: { value: 'ab' } })
    expect(onChange).toHaveBeenCalled()
  })

  it('Textarea renders as a textbox', () => {
    render(<Textarea placeholder="proxies" />)
    expect(screen.getByPlaceholderText('proxies')).toBeInTheDocument()
  })
})

describe('Spinner', () => {
  it('has a progressbar role with a default label', () => {
    render(<Spinner />)
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  })
})
