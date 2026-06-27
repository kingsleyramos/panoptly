#!/usr/bin/env node
// Generates build/icon.ico and build/icon.icns from the Panoptly "P" glyph.
// Pure Node.js, no external dependencies.
//
// ICO  — 256×256 32-bit BMP (Windows / Linux)
// ICNS — 128/256/512/1024 PNG chunks (macOS, all sizes for Retina)

'use strict'

const fs   = require('fs')
const path = require('path')
const zlib = require('zlib')

// ── Shared pixel renderer ─────────────────────────────────────────────────────

// White "P" glyph on Panoptly indigo (#4f46e5) background.
function isPLetter(x, y, W, H) {
  const gx = Math.floor(x * 16 / W)
  const gy = Math.floor(y * 16 / H)
  const leftStroke = gx >= 4 && gx <= 6 && gy >= 3 && gy <= 12
  const topCap     = gx >= 6 && gx <= 11 && gy >= 3 && gy <= 5
  const midBar     = gx >= 6 && gx <= 11 && gy >= 7 && gy <= 9
  const rightArc   = gx >= 10 && gx <= 12 && gy >= 4 && gy <= 8
  return leftStroke || topCap || midBar || rightArc
}

// Returns an RGBA pixel buffer (4 bytes per pixel, top-to-bottom).
function renderRgba(W, H) {
  const buf = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const on = isPLetter(x, y, W, H)
      buf[i]     = on ? 0xff : 0x4f  // R
      buf[i + 1] = on ? 0xff : 0x46  // G
      buf[i + 2] = on ? 0xff : 0xe5  // B
      buf[i + 3] = 0xff              // A
    }
  }
  return buf
}

// ── ICO (Windows/Linux) ────────────────────────────────────────────────────────

function createIco() {
  const W = 256, H = 256
  const rgba = renderRgba(W, H)

  // ICO uses 32-bit BGRA, rows bottom-to-top
  const bgra = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const src = (y * W + x) * 4
      const dst = ((H - 1 - y) * W + x) * 4
      bgra[dst]     = rgba[src + 2]  // B
      bgra[dst + 1] = rgba[src + 1]  // G
      bgra[dst + 2] = rgba[src]      // R
      bgra[dst + 3] = rgba[src + 3]  // A
    }
  }

  const maskRowBytes = Math.ceil(Math.ceil(W / 8) / 4) * 4
  const mask = Buffer.alloc(H * maskRowBytes, 0)

  const bih = Buffer.alloc(40)
  bih.writeUInt32LE(40, 0)
  bih.writeInt32LE(W, 4)
  bih.writeInt32LE(H * 2, 8)  // doubled for ICO convention
  bih.writeUInt16LE(1, 12)
  bih.writeUInt16LE(32, 14)

  const imageData = Buffer.concat([bih, bgra, mask])

  const dir = Buffer.alloc(6)
  dir.writeUInt16LE(0, 0)
  dir.writeUInt16LE(1, 2)  // type = icon
  dir.writeUInt16LE(1, 4)  // count = 1

  const entry = Buffer.alloc(16)
  entry.writeUInt8(0, 0)   // width  0 = 256
  entry.writeUInt8(0, 1)   // height 0 = 256
  entry.writeUInt8(0, 2)   // colorCount
  entry.writeUInt8(0, 3)   // reserved
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(imageData.length, 8)
  entry.writeUInt32LE(22, 12)  // offset: 6 + 16

  return Buffer.concat([dir, entry, imageData])
}

// ── PNG encoder (pure Node.js) ────────────────────────────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    t[i] = c
  }
  return t
})()

function crc32(buf) {
  let c = 0xFFFFFFFF
  for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xFF]
  return (c ^ 0xFFFFFFFF) >>> 0
}

function pngChunk(type, data) {
  const lenBuf  = Buffer.alloc(4);  lenBuf.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf  = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

// Encode RGBA pixel buffer as a PNG.
function encodePng(W, H, rgba) {
  // Raw image data: one filter byte (0 = None) per row followed by RGBA pixels
  const raw = Buffer.alloc((W * 4 + 1) * H)
  for (let y = 0; y < H; y++) {
    const base = y * (W * 4 + 1)
    raw[base] = 0  // filter = None
    rgba.copy(raw, base + 1, y * W * 4, (y + 1) * W * 4)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8  // bit depth
  ihdr[9] = 6  // color type = RGBA

  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    PNG_SIG,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

// ── ICNS (macOS) ──────────────────────────────────────────────────────────────
//
// ICNS format: 'icns' magic + uint32 file-size, then a sequence of chunks:
//   <4-char OSType> <uint32 chunk-size including 8-byte header> <PNG data>
//
// Sizes and OSType tags (PNG-based, macOS 10.7+):
//   ic07 = 128×128    ic08 = 256×256
//   ic09 = 512×512    ic10 = 1024×1024

const ICNS_SIZES = [
  { ostype: 'ic07', size: 128  },
  { ostype: 'ic08', size: 256  },
  { ostype: 'ic09', size: 512  },
  { ostype: 'ic10', size: 1024 },
]

function createIcns() {
  const chunks = ICNS_SIZES.map(({ ostype, size }) => {
    const rgba = renderRgba(size, size)
    const png  = encodePng(size, size, rgba)
    const hdr  = Buffer.alloc(8)
    hdr.write(ostype, 0, 'ascii')
    hdr.writeUInt32BE(png.length + 8, 4)
    return Buffer.concat([hdr, png])
  })

  const body = Buffer.concat(chunks)
  const hdr  = Buffer.alloc(8)
  hdr.write('icns', 0, 'ascii')
  hdr.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([hdr, body])
}

// ── Main ──────────────────────────────────────────────────────────────────────

const buildDir = path.join(__dirname, '..', 'build')
fs.mkdirSync(buildDir, { recursive: true })

const icoPath  = path.join(buildDir, 'icon.ico')
const icnsPath = path.join(buildDir, 'icon.icns')

fs.writeFileSync(icoPath,  createIco())
fs.writeFileSync(icnsPath, createIcns())

console.log(`Generated ${icoPath}  (${fs.statSync(icoPath).size} bytes)`)
console.log(`Generated ${icnsPath} (${fs.statSync(icnsPath).size} bytes)`)
