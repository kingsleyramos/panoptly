import * as React from 'react'
import {
  makeStyles,
  tokens,
  Button,
  MenuButton,
  Input,
  Text,
  Spinner,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
} from '@fluentui/react-components'
import {
  SaveRegular,
  ArrowDownloadRegular,
  ArrowUploadRegular,
  DeleteRegular,
  CollectionsRegular,
  PulseRegular,
} from '@fluentui/react-icons'
import {
  useProxyPools,
  parseProxyFileText,
  dedupeProxies,
  poolToText,
} from '../lib/proxyPools'
import { summarizeProxyTests, formatProxyTestResult } from '../../../shared/proxyTest'
import { redactProxyLine } from '../../../shared/proxyCreds'
import type { ProxyTestResult } from '../../../shared/types'

export interface ProxyPoolBarProps {
  /** Current import-box text (the source for "Save" / "Export"). */
  text: string
  /** Replace the import-box text (used by "Load" / "Import file"). */
  onText: (v: string) => void
}

const useStyles = makeStyles({
  bar: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    flexWrap: 'wrap',
  },
  label: { color: tokens.colorNeutralForeground3, marginRight: tokens.spacingHorizontalXXS },
  grow: { flex: 1, minWidth: '8px' },
  saveRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    width: '100%',
    marginTop: tokens.spacingVerticalXS,
  },
  nameInput: { flex: 1, minWidth: 0 },
  poolItemRow: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS },
  poolMeta: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase100 },
  results: {
    width: '100%',
    marginTop: tokens.spacingVerticalXS,
    maxHeight: '120px',
    overflowY: 'auto',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingVerticalXS,
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200, // #53 — Fluent ramp (12px)
  },
  resultRow: { display: 'flex', justifyContent: 'space-between', gap: tokens.spacingHorizontalM },
  rOk: { color: tokens.colorStatusSuccessForeground1, flexShrink: 0 },
  rBad: { color: tokens.colorStatusDangerForeground1, flexShrink: 0 },
  rLine: { color: tokens.colorNeutralForeground3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
})

/**
 * Saved-proxy-pool controls (M9), mounted inside the "Proxies" import popover.
 * Lets the user load a named set into the import box, save the current box as a
 * named pool (overwriting same-named), import proxies from a `.txt`/`.csv` file,
 * and export the current box to a file. Pools persist in localStorage.
 */
export function ProxyPoolBar({ text, onText }: ProxyPoolBarProps): JSX.Element {
  const styles = useStyles()
  const { pools, saveAs, remove } = useProxyPools()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const [saving, setSaving] = React.useState(false)
  const [name, setName] = React.useState('')
  const [testing, setTesting] = React.useState(false)
  const [results, setResults] = React.useState<ProxyTestResult[] | null>(null)

  const rawLines = parseProxyFileText(text)
  const currentLines = dedupeProxies(rawLines)
  const canSave = currentLines.length > 0

  const runTest = async (): Promise<void> => {
    if (currentLines.length === 0) return
    setTesting(true)
    setResults(null)
    try {
      setResults(await window.panoptly.testProxies(currentLines))
    } finally {
      setTesting(false)
    }
  }
  const summary = results ? summarizeProxyTests(results) : null

  const load = (proxies: string[]): void => onText(poolToText({ proxies }))

  const onImportFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow re-importing the same file
    if (!file) return
    const reader = new FileReader()
    reader.onload = (): void => {
      const lines = dedupeProxies(parseProxyFileText(String(reader.result ?? '')))
      onText(lines.join('\n'))
    }
    reader.readAsText(file)
  }

  const onExportFile = (ext: 'txt' | 'csv'): void => {
    // Both are one proxy per line so they round-trip with Import; .csv just adds a
    // header + the text/csv type so it opens cleanly in a spreadsheet.
    // M7 — never write proxy passwords to disk. Redact each line on export; the
    // result still round-trips on import (main re-hydrates the secret by key).
    const safeLines = currentLines.map(redactProxyLine)
    const body =
      ext === 'csv'
        ? ['proxy', ...safeLines].join('\r\n')
        : safeLines.join('\r\n')
    const blob = new Blob([body + '\r\n'], {
      type: ext === 'csv' ? 'text/csv' : 'text/plain',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const stamp = new Date().toISOString().slice(0, 10)
    a.download = `panoptly-proxies-${stamp}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const confirmSave = (): void => {
    if (!name.trim() || !canSave) return
    saveAs(name, currentLines)
    setName('')
    setSaving(false)
  }

  return (
    <div className={styles.bar}>
      <CollectionsRegular fontSize={16} className={styles.label} />
      <Text size={200} className={styles.label}>Pools:</Text>

      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuButton size="small" appearance="subtle">
            {pools.length > 0 ? `Load (${pools.length})` : 'Load'}
          </MenuButton>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            {pools.length === 0 && <MenuItem disabled>No saved pools yet</MenuItem>}
            {pools.map((p) => (
              <MenuItem
                key={p.id}
                onClick={() => load(p.proxies)}
                secondaryContent={`${p.proxies.length}`}
              >
                {p.name}
              </MenuItem>
            ))}
            {pools.length > 0 && (
              <>
                <MenuDivider />
                <Menu>
                  <MenuTrigger disableButtonEnhancement>
                    <MenuItem icon={<DeleteRegular />}>Delete a pool…</MenuItem>
                  </MenuTrigger>
                  <MenuPopover>
                    <MenuList>
                      {pools.map((p) => (
                        <MenuItem key={p.id} icon={<DeleteRegular />} onClick={() => remove(p.id)}>
                          {p.name}
                        </MenuItem>
                      ))}
                    </MenuList>
                  </MenuPopover>
                </Menu>
              </>
            )}
          </MenuList>
        </MenuPopover>
      </Menu>

      <Button
        size="small"
        appearance="subtle"
        icon={<SaveRegular />}
        disabled={!canSave}
        onClick={() => setSaving((s) => !s)}
      >
        Save as…
      </Button>
      <Button size="small" appearance="subtle" icon={<ArrowUploadRegular />} onClick={() => fileRef.current?.click()}>
        Import file…
      </Button>
      <Menu>
        <MenuTrigger disableButtonEnhancement>
          <MenuButton size="small" appearance="subtle" icon={<ArrowDownloadRegular />} disabled={!canSave}>
            Export file
          </MenuButton>
        </MenuTrigger>
        <MenuPopover>
          <MenuList>
            <MenuItem onClick={() => onExportFile('txt')}>Export as .txt</MenuItem>
            <MenuItem onClick={() => onExportFile('csv')}>Export as .csv</MenuItem>
          </MenuList>
        </MenuPopover>
      </Menu>
      <Button
        size="small"
        appearance="subtle"
        icon={testing ? <Spinner size="tiny" /> : <PulseRegular />}
        disabled={!canSave || testing}
        onClick={() => void runTest()}
      >
        {testing ? 'Testing…' : 'Test'}
      </Button>

      <input
        ref={fileRef}
        type="file"
        accept=".txt,.csv,text/plain"
        style={{ display: 'none' }}
        onChange={onImportFile}
      />

      {saving && (
        <div className={styles.saveRow}>
          <Input
            className={styles.nameInput}
            size="small"
            autoFocus
            value={name}
            placeholder="Pool name (e.g. US Residential)"
            aria-label="Pool name"
            onChange={(_e, d) => setName(d.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirmSave()
              if (e.key === 'Escape') setSaving(false)
            }}
          />
          {/* N43 — dedup is surprising ("2 lines → Save 1"); show both counts. */}
          {rawLines.length !== currentLines.length && (
            <Text size={200} style={{ color: tokens.colorNeutralForeground3, whiteSpace: 'nowrap' }}>
              {rawLines.length} lines · {currentLines.length} unique
            </Text>
          )}
          <Button size="small" appearance="primary" disabled={!name.trim()} onClick={confirmSave}>
            Save {currentLines.length}
          </Button>
        </div>
      )}

      {summary && (
        <div className={styles.results}>
          <div className={styles.resultRow} style={{ marginBottom: 4 }}>
            <Text size={200} weight="semibold">
              Tested {summary.total} —{' '}
              <span className={styles.rOk}>{summary.ok} ok</span>
              {summary.failed > 0 && <span className={styles.rBad}> · {summary.failed} failed</span>}
            </Text>
          </div>
          {results!.map((r, i) => (
            <div key={i} className={styles.resultRow}>
              <span className={styles.rLine}>{r.line}</span>
              <span className={r.ok ? styles.rOk : styles.rBad}>
                {r.ok ? '✓ ' : '✗ '}
                {formatProxyTestResult(r)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
