import * as React from 'react'
import {
  makeStyles,
  tokens,
  Button,
  MenuButton,
  Input,
  Text,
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
} from '@fluentui/react-icons'
import {
  useProxyPools,
  parseProxyFileText,
  dedupeProxies,
  poolToText,
} from '../lib/proxyPools'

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

  const currentLines = dedupeProxies(parseProxyFileText(text))
  const canSave = currentLines.length > 0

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

  const onExportFile = (): void => {
    const blob = new Blob([currentLines.join('\r\n') + '\r\n'], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const stamp = new Date().toISOString().slice(0, 10)
    a.download = `panoptly-proxies-${stamp}.txt`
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
      <Button size="small" appearance="subtle" icon={<ArrowDownloadRegular />} disabled={!canSave} onClick={onExportFile}>
        Export file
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
            onChange={(_e, d) => setName(d.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirmSave()
              if (e.key === 'Escape') setSaving(false)
            }}
          />
          <Button size="small" appearance="primary" disabled={!name.trim()} onClick={confirmSave}>
            Save {currentLines.length}
          </Button>
        </div>
      )}
    </div>
  )
}
