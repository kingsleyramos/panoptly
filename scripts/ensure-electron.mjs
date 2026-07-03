/**
 * Ensure Electron's native binary is present before we try to launch it.
 *
 * Electron downloads its ~200 MB platform binary in its own `postinstall` script.
 * A machine that runs `npm install` with `ignore-scripts` set (or a script
 * allowlister like @lavamoat/allow-scripts) skips that download, so
 * `electron-vite dev` then dies with `Error: Electron uninstall` (electron-vite
 * can't find node_modules/electron/path.txt).
 *
 * This guard is chained INTO the `dev` / `preview` scripts — NOT run only as a
 * lifecycle hook, because the same `ignore-scripts` setting that causes the
 * problem would also skip a hook. It is a fast no-op when the binary is already
 * present, so it's cheap to run on every launch; when the binary is missing it
 * runs Electron's own installer to download it. Result: `npm run dev` just works
 * on a fresh clone regardless of the machine's npm-scripts policy.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const electronDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'electron')
const pathTxt = join(electronDir, 'path.txt')
const installJs = join(electronDir, 'install.js')

/** True when path.txt exists AND the binary it points at (dist/<name>) is on disk. */
function binaryPresent() {
  try {
    if (!existsSync(pathTxt)) return false
    const rel = readFileSync(pathTxt, 'utf-8').trim()
    return rel !== '' && existsSync(join(electronDir, 'dist', rel))
  } catch {
    return false
  }
}

if (binaryPresent()) {
  process.exit(0) // already installed — fast path
}

if (!existsSync(installJs)) {
  console.error('[ensure-electron] The `electron` package is not installed. Run `npm install` first.')
  process.exit(1)
}

console.log('[ensure-electron] Electron binary missing — downloading it now')
console.log('[ensure-electron] (its postinstall was skipped on this machine; this runs the same installer).')
try {
  execFileSync(process.execPath, [installJs], { stdio: 'inherit', cwd: electronDir })
} catch {
  console.error('\n[ensure-electron] Failed to download the Electron binary.')
  console.error('[ensure-electron] Check your network/proxy (or set ELECTRON_MIRROR), then retry.')
  process.exit(1)
}

if (!binaryPresent()) {
  console.error('[ensure-electron] The installer ran but the binary is still missing.')
  process.exit(1)
}
console.log('[ensure-electron] Electron is ready.')
