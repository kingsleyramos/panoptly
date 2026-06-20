import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Backlog #37 — the Settings menu item advertised Ctrl+, (Edit menu + gear
// tooltip) but its accelerator was the malformed 'CmdOrCtrl+' (the comma was
// dropped), so the shortcut never registered. main/index.ts builds the Menu
// template with Electron deps, so it can't be imported into the jsdom unit
// harness; this source guard asserts the accelerator string is well-formed.
describe('main menu accelerators', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/main/index.ts'), 'utf8')

  it('does not contain the malformed empty-key accelerator', () => {
    // 'CmdOrCtrl+' with the quote immediately after the + (no key) — the bug.
    expect(src).not.toMatch(/accelerator:\s*'CmdOrCtrl\+'/)
  })

  it('registers Ctrl+, for the Settings item', () => {
    expect(src).toMatch(/accelerator:\s*'CmdOrCtrl\+,'/)
  })
})
