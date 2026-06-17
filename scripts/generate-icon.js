#!/usr/bin/env node
// Generates build/icon.ico — a 256x256 32-bit ICO with Panoptly indigo (#4f46e5).
// Pure Node.js, no external dependencies.

const fs = require('fs')
const path = require('path')

function createIco() {
  const W = 256, H = 256

  // 32-bit BGRA pixel data
  const pixels = Buffer.alloc(W * H * 4)
  for (let row = 0; row < H; row++) {
    for (let col = 0; col < W; col++) {
      const idx = (row * W + col) * 4
      const onP = isPLetter(col, row, W, H)
      // Background: Panoptly indigo #4f46e5; letter: white
      pixels[idx + 0] = onP ? 0xff : 0xe5  // B
      pixels[idx + 1] = onP ? 0xff : 0x46  // G
      pixels[idx + 2] = onP ? 0xff : 0x4f  // R
      pixels[idx + 3] = 0xff               // A
    }
  }

  // BMP rows are bottom-to-top
  const reversed = Buffer.alloc(pixels.length)
  for (let r = 0; r < H; r++) {
    pixels.copy(reversed, r * W * 4, (H - 1 - r) * W * 4, (H - r) * W * 4)
  }

  // AND mask (all opaque = 0), padded to 4-byte row boundary
  const maskRowBytes = Math.ceil(Math.ceil(W / 8) / 4) * 4
  const mask = Buffer.alloc(H * maskRowBytes, 0)

  // BITMAPINFOHEADER
  const bih = Buffer.alloc(40)
  bih.writeUInt32LE(40, 0)
  bih.writeInt32LE(W, 4)
  bih.writeInt32LE(H * 2, 8)   // doubled for ICO convention
  bih.writeUInt16LE(1, 12)
  bih.writeUInt16LE(32, 14)
  // biCompression=0 (BI_RGB), rest zeros

  const imageData = Buffer.concat([bih, reversed, mask])

  // ICONDIR (6 bytes)
  const dir = Buffer.alloc(6)
  dir.writeUInt16LE(0, 0)
  dir.writeUInt16LE(1, 2)  // type=icon
  dir.writeUInt16LE(1, 4)  // count=1

  // ICONDIRENTRY (16 bytes)
  const entry = Buffer.alloc(16)
  // width=0 and height=0 mean 256 in the ICO spec
  entry.writeUInt8(0, 0)
  entry.writeUInt8(0, 1)
  entry.writeUInt8(0, 2)   // colorCount
  entry.writeUInt8(0, 3)   // reserved
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(imageData.length, 8)
  entry.writeUInt32LE(6 + 16, 12)  // offset to image data

  return Buffer.concat([dir, entry, imageData])
}

// White "P" glyph in the center of a W×H grid
function isPLetter(x, y, W, H) {
  // Map to 0–15 virtual grid
  const gx = Math.floor(x * 16 / W)
  const gy = Math.floor(y * 16 / H)
  const leftStroke = gx >= 4 && gx <= 6 && gy >= 3 && gy <= 12
  const topCap     = gx >= 6 && gx <= 11 && gy >= 3 && gy <= 5
  const midBar     = gx >= 6 && gx <= 11 && gy >= 7 && gy <= 9
  const rightArc   = gx >= 10 && gx <= 12 && gy >= 4 && gy <= 8
  return leftStroke || topCap || midBar || rightArc
}

const buildDir = path.join(__dirname, '..', 'build')
fs.mkdirSync(buildDir, { recursive: true })
const iconPath = path.join(buildDir, 'icon.ico')
fs.writeFileSync(iconPath, createIco())
console.log(`Generated ${iconPath} (${fs.statSync(iconPath).size} bytes)`)
