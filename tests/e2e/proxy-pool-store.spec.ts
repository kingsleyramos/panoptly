/**
 * Proxy-pool store (A) — the pool list is owned by main
 * (userData/proxy-pools.json, window.panoptly.proxyPool.*), replacing renderer
 * localStorage. Critically, lines are stored REDACTED (passwords go to the
 * keychain), so moving pools to a plain JSON file doesn't create a cleartext
 * credential file. Proves the round-trip + the redaction-at-rest.
 *
 * Run: npx playwright test proxy-pool-store
 */
import { test, expect } from './fixtures'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { CRED_USER, credLine, leaksSecret } from './credential-helpers'
import type { ProxyPool } from '../../src/shared/proxyPools'

test('proxy-pool store round-trips and redacts the password at rest', async ({
  electronApp,
  mainWindow,
}) => {
  const line = credLine('1.2.3.4', 8080) // creduser:<canary>@1.2.3.4:8080

  const saved: ProxyPool[] = await mainWindow.evaluate(
    (l) => window.panoptly.proxyPool.save('Store Pool', [l]),
    line,
  )
  const pool = saved.find((p) => p.name === 'Store Pool')!
  expect(pool).toBeTruthy()

  // Stored line is the endpoint only — username kept, password gone.
  expect(pool.proxies[0]).toBe(`${CRED_USER}@1.2.3.4:8080`)
  expect(leaksSecret(JSON.stringify(saved))).toBe(false)

  // The on-disk pool file carries no password.
  const userData = (await electronApp.evaluate(({ app }) => app.getPath('userData'))) as string
  const fp = join(userData, 'proxy-pools.json')
  expect(existsSync(fp)).toBe(true)
  expect(leaksSecret(readFileSync(fp, 'utf-8'))).toBe(false)

  // list() re-reads the file (persisted); delete removes it.
  expect((await mainWindow.evaluate(() => window.panoptly.proxyPool.list())).some((p) => p.name === 'Store Pool')).toBe(true)
  const afterDelete: ProxyPool[] = await mainWindow.evaluate(
    (id) => window.panoptly.proxyPool.delete(id),
    pool.id,
  )
  expect(afterDelete.some((p) => p.name === 'Store Pool')).toBe(false)
})
