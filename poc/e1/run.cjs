// E1 launcher: bundles the offline test servers (tests/e2e/servers.ts) to CJS, then
// starts Electron with the PoC. `npm run poc:e1 -- --mode=webview|osr|wcv --cells=30 [--auto]`
const { buildSync } = require('esbuild')
const { spawn } = require('node:child_process')
const path = require('node:path')

buildSync({
  entryPoints: [path.join(__dirname, '../../tests/e2e/servers.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: path.join(__dirname, 'out/servers.cjs'),
  logLevel: 'warning',
})
if (process.argv.includes('--build-only')) process.exit(0)

// ELECTRON_RUN_AS_NODE is set globally on some dev boxes; Electron would boot as plain Node.
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const child = spawn(require('electron'), [path.join(__dirname, 'main.cjs'), ...process.argv.slice(2)], { stdio: 'inherit', env })
child.on('exit', (code) => process.exit(code ?? 1))
