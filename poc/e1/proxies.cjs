// Offline proxy pieces E1 needs on top of tests/e2e/servers.ts:
//   startAuthGate     — HTTP proxy that demands Basic auth (407), then chains to an upstream
//                       HTTP proxy (the tagging proxy), so Chromium's `login` flow is exercised.
//   startSocks5Server — stands in for a provider's SOCKS5 proxy that requires user/pass (RFC 1929).
//   startSocks5Relay  — the in-app relay ADR 0001 calls for: Chromium speaks no-auth SOCKS5 to it
//                       on 127.0.0.1, it logs in to the upstream and then pipes bytes both ways.
const http = require('node:http')
const net = require('node:net')

const listen = (srv) => new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv.address().port)))
const closer = (srv) => () => { srv.closeAllConnections?.(); srv.close() }

// Buffered exact-length reads off a socket, then hand the leftover bytes back for piping.
function reader(sock) {
  let buf = Buffer.alloc(0), want = 0, resolve = null
  const pump = () => {
    if (!resolve || buf.length < want) return
    const out = buf.subarray(0, want); buf = buf.subarray(want)
    const r = resolve; resolve = null; r(out)
  }
  const onData = (d) => { buf = Buffer.concat([buf, d]); pump() }
  sock.on('data', onData)
  return {
    read: (n) => new Promise((r) => { want = n; resolve = r; pump() }),
    detach: () => { sock.pause(); sock.off('data', onData); return buf },
  }
}

async function startAuthGate({ user, pass, upstreamPort }) {
  const want = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64')
  const stats = { challenged: 0, authed: 0 }
  const srv = http.createServer((req, res) => {
    if (req.headers['proxy-authorization'] !== want) {
      stats.challenged++
      res.writeHead(407, { 'Proxy-Authenticate': 'Basic realm="e1"', 'Content-Length': 0 })
      return res.end()
    }
    stats.authed++
    const { 'proxy-authorization': _drop, ...headers } = req.headers
    const up = http.request({ host: '127.0.0.1', port: upstreamPort, method: req.method, path: req.url, headers }, (r) => {
      res.writeHead(r.statusCode, r.headers); r.pipe(res)
    })
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end() })
    req.pipe(up)
  })
  srv.on('connect', (req, sock, head) => {
    if (req.headers['proxy-authorization'] !== want) {
      stats.challenged++
      return sock.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="e1"\r\nContent-Length: 0\r\n\r\n')
    }
    stats.authed++
    const up = net.connect(upstreamPort, '127.0.0.1', () => {
      up.write(`CONNECT ${req.url} HTTP/1.1\r\nHost: ${req.url}\r\n\r\n`)
      if (head.length) up.write(head)
      up.pipe(sock); sock.pipe(up)
    })
    up.on('error', () => sock.destroy()); sock.on('error', () => up.destroy())
  })
  return { port: await listen(srv), stats, close: closer(srv) }
}

const REPLY = (code) => Buffer.from([5, code, 0, 1, 0, 0, 0, 0, 0, 0])

async function startSocks5Server({ user, pass }) {
  const stats = { authOk: 0, authFail: 0, connects: 0 }
  const srv = net.createServer(async (c) => {
    c.on('error', () => {})
    const r = reader(c)
    const [ver, n] = await r.read(2)
    const methods = await r.read(n)
    if (ver !== 5 || !methods.includes(2)) return c.end(Buffer.from([5, 0xff])) // auth is mandatory
    c.write(Buffer.from([5, 2]))
    const [, ul] = await r.read(2)
    const u = (await r.read(ul)).toString()
    const p = (await r.read((await r.read(1))[0])).toString()
    if (u !== user || p !== pass) { stats.authFail++; return c.end(Buffer.from([1, 1])) }
    stats.authOk++
    c.write(Buffer.from([1, 0]))
    const [, cmd, , atyp] = await r.read(4)
    let host
    if (atyp === 1) host = [...(await r.read(4))].join('.')
    else if (atyp === 3) host = (await r.read((await r.read(1))[0])).toString()
    else host = (await r.read(16)).toString('hex').match(/.{4}/g).join(':')
    const port = (await r.read(2)).readUInt16BE(0)
    if (cmd !== 1) return c.end(REPLY(7))
    stats.connects++
    const up = net.connect(port, host, () => {
      c.write(REPLY(0))
      const rest = r.detach()
      if (rest.length) up.write(rest)
      up.pipe(c); c.pipe(up)
    })
    up.on('error', () => c.end(REPLY(5)))
  })
  return { port: await listen(srv), stats, close: closer(srv) }
}

// ponytail: any local process can use an open relay port; E3 should give each cell its own
// relay on a random port and close it with the cell. Chromium can't authenticate to it.
async function startSocks5Relay({ upstreamPort, user, pass, upstreamHost = '127.0.0.1' }) {
  const stats = { tunnels: 0, upstreamAuthFail: 0 }
  const srv = net.createServer(async (c) => {
    c.on('error', () => {})
    const r = reader(c)
    const [, n] = await r.read(2)
    await r.read(n)
    c.write(Buffer.from([5, 0])) // no auth towards Chromium (loopback only)
    const up = net.connect(upstreamPort, upstreamHost)
    up.on('error', () => c.destroy())
    c.on('close', () => up.destroy())
    const ur = reader(up)
    up.write(Buffer.from([5, 1, 2]))
    const [, m] = await ur.read(2)
    if (m !== 2) return c.destroy()
    const ub = Buffer.from(user), pb = Buffer.from(pass)
    up.write(Buffer.concat([Buffer.from([1, ub.length]), ub, Buffer.from([pb.length]), pb]))
    const [, st] = await ur.read(2)
    if (st !== 0) { stats.upstreamAuthFail++; return c.destroy() }
    stats.tunnels++
    // From here the client's own CONNECT request and the upstream's reply pass through untouched.
    const a = r.detach(), b = ur.detach()
    if (a.length) up.write(a)
    if (b.length) c.write(b)
    c.pipe(up); up.pipe(c)
  })
  return { port: await listen(srv), stats, close: closer(srv) }
}

module.exports = { startAuthGate, startSocks5Server, startSocks5Relay }
