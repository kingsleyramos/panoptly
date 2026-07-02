// Offline test doubles. Nothing here ever touches the network beyond localhost:
//   • IP-echo stub  — stands in for ipapi.co; returns fixed JSON so proxy
//     verification is deterministic and free.
//   • Tagging proxy — a real HTTP proxy the app routes a cell through. It records
//     every request it sees (so a test can prove traffic traversed the proxy) and
//     can simulate the two failure modes the app categorises: a 407 auth
//     challenge and a dead/timing-out upstream.
import http from 'node:http'
import net from 'node:net'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'

export interface IpEchoStub {
  url: string
  port: number
  hits: number
  close: () => Promise<void>
}

/** Fixed IP-echo payload — shaped like ipapi.co so verifyProxy parses it. */
export const STUB_ECHO = {
  ip: '203.0.113.7',
  version: 'IPv4',
  country_name: 'United States',
  country_code: 'US',
  region: 'California',
  city: 'San Francisco',
  postal: '94105',
  latitude: 37.7749,
  longitude: -122.4194,
  timezone: 'America/Los_Angeles',
  org: 'Example ISP Inc',
  asn: 'AS64500',
  continent_code: 'NA',
  in_eu: false,
} as const

export async function startIpEchoStub(
  body: Record<string, unknown> = STUB_ECHO,
  // Bind/advertise host. Defaults to loopback; pass a non-loopback interface IP
  // (see nonLoopbackHost in helpers) to keep Chromium from bypassing the proxy,
  // so a cell's traffic to the echo genuinely traverses the tagging proxy.
  host = '127.0.0.1',
): Promise<IpEchoStub> {
  const stub: IpEchoStub = { url: '', port: 0, hits: 0, close: async () => {} }
  const server = http.createServer((req, res) => {
    stub.hits++
    res.writeHead(200, { 'Content-Type': 'application/json' })
    // Echo the request's Accept-Language so a test can assert the locale the
    // location override attached. Additive — verifyProxy ignores it.
    res.end(JSON.stringify({ ...body, accept_language: req.headers['accept-language'] ?? '' }))
  })
  server.listen(0, host)
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  stub.port = port
  stub.url = `http://${host}:${port}/json/`
  stub.close = async () => {
    // Drop any keep-alive sockets the app still holds, so close() doesn't block
    // waiting for them to drain (fixture teardown can run before the app exits).
    server.closeAllConnections?.()
    server.close()
    await once(server, 'close').catch(() => {})
  }
  return stub
}

export type ProxyMode = 'ok' | 'timeout' | 'auth407'

export interface ProxyRequestLog {
  method: string
  url: string
  proxyAuth: string | null
}

export interface TaggingProxy {
  /** `host:port` form to paste straight into a Panoptly proxy line. */
  hostPort: string
  port: number
  mode: ProxyMode
  requests: ProxyRequestLog[]
  close: () => Promise<void>
}

/**
 * A minimal forwarding HTTP proxy.
 *
 * `ok`       — tags + forwards the request to its real (localhost) destination
 *              and pipes the response back, logging it.
 * `auth407`  — always answers 407 Proxy Authentication Required, exercising the
 *              app's "auth failed" categorisation (even creds-bearing lines stay
 *              failed, simulating wrong credentials).
 * `timeout`  — accepts the request and never responds, so verifyProxy hits its
 *              12s timeout and reports "timed out".
 */
export async function startTaggingProxy(mode: ProxyMode = 'ok'): Promise<TaggingProxy> {
  const requests: ProxyRequestLog[] = []
  const tag = `panoptly-test-${Math.random().toString(36).slice(2, 8)}`

  const server = http.createServer((req, res) => {
    requests.push({
      method: req.method ?? '',
      url: req.url ?? '',
      proxyAuth: (req.headers['proxy-authorization'] as string) ?? null,
    })

    if (mode === 'auth407') {
      res.writeHead(407, {
        'Proxy-Authenticate': 'Basic realm="panoptly-test"',
        'Content-Type': 'text/plain',
      })
      res.end('Proxy Authentication Required')
      return
    }
    if (mode === 'timeout') {
      // Hold the socket open and never reply — let the app's timeout fire.
      return
    }

    // mode === 'ok': forward the absolute-URI request to its destination.
    let target: URL
    try {
      target = new URL(req.url ?? '')
    } catch {
      res.writeHead(400).end('bad proxy request')
      return
    }
    const upstream = http.request(
      {
        host: target.hostname,
        port: target.port || 80,
        method: req.method,
        path: target.pathname + target.search,
        headers: { ...req.headers, 'x-panoptly-proxy': tag },
      },
      (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers)
        up.pipe(res)
      },
    )
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502)
      res.end('upstream error')
    })
    req.pipe(upstream)
  })

  // CONNECT (HTTPS tunnelling) — only the `ok` path tunnels; failure modes reject
  // so https cells exercise the same categorisation as http ones.
  server.on('connect', (req, clientSocket, head) => {
    requests.push({ method: 'CONNECT', url: req.url ?? '', proxyAuth: null })
    if (mode !== 'ok') {
      clientSocket.end(
        mode === 'auth407'
          ? 'HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="panoptly-test"\r\n\r\n'
          : '', // timeout: never reply
      )
      return
    }
    const [host, port] = (req.url ?? '').split(':')
    const upstream = net.connect(Number(port) || 443, host, () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      upstream.write(head)
      upstream.pipe(clientSocket)
      clientSocket.pipe(upstream)
    })
    upstream.on('error', () => clientSocket.end())
    clientSocket.on('error', () => upstream.end())
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    hostPort: `127.0.0.1:${port}`,
    port,
    mode,
    requests,
    close: async () => {
      // Forcibly drop open proxy connections (keep-alive tunnels the app may
      // still hold) so close() resolves immediately even if the Electron app
      // tears down after this fixture.
      server.closeAllConnections?.()
      server.close()
      await once(server, 'close').catch(() => {})
    },
  }
}

export interface ContentServer {
  /** Base URL; append a path segment to get a distinct, same-DOM page. */
  url: string
  port: number
  close: () => Promise<void>
}

/**
 * A tiny offline content server for Mirror + emulation specs. Every path returns
 * the same DOM (so element locators resolve identically across cells), except a
 * path containing "nobtn" omits the button — used to exercise the divergent-
 * content / missing-element case where a mirrored action must no-op gracefully.
 * The page is tall (min-height 3000px) so scroll mirroring has somewhere to go.
 */
export async function startContentServer(): Promise<ContentServer> {
  const page = (withButton: boolean): string =>
    `<!doctype html><html><head><meta charset="utf-8"><title>panoptly-test</title></head>` +
    `<body style="margin:0;min-height:3000px;font-family:sans-serif">` +
    (withButton ? `<button id="btn">Click me</button>` : ``) +
    `<span id="out">idle</span><input id="field" />` +
    `<script>var b=document.getElementById('btn');` +
    `if(b)b.addEventListener('click',function(){document.getElementById('out').textContent='clicked';});</script>` +
    `</body></html>`

  const full = page(true)
  const nobtn = page(false)
  const server = http.createServer((req, res) => {
    const u = req.url ?? ''
    // An explicit HTTP-error route (".../http502", ".../http404", …) so the
    // failed-page-load spec can assert a top-level error response surfaces.
    const err = u.match(/http(\d{3})/)
    if (err) {
      res.writeHead(Number(err[1]), { 'Content-Type': 'text/html' })
      res.end(`<!doctype html><title>err</title><body>error ${err[1]}</body>`)
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end(u.includes('nobtn') ? nobtn : full)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/`,
    port,
    close: async () => {
      server.closeAllConnections?.()
      server.close()
      await once(server, 'close').catch(() => {})
    },
  }
}
