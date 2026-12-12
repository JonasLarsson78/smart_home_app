/**
 * Genererar appikonerna i public/.
 *
 * Skriver PNG direkt i stället för att rendera SVG med ett externt verktyg:
 * macOS qlmanage lägger på rundade hörn med genomskinlighet, och iOS maskar
 * redan själv – transparenta hörn hade gett vita kanter på hemskärmen.
 * Ikonen ska vara helt fylld ut i kanterna.
 *
 * Kör: node scripts/make-icons.mjs
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const BG = [0x17, 0x1d, 0x27] // --surface
const FG = [0xf7, 0xa5, 0x3b] // --on

/** Blixten, i enheter av 0..1 över ikonens bredd/höjd. */
const BOLT = [
  [0.58, 0.14], [0.34, 0.55], [0.5, 0.55], [0.46, 0.86], [0.68, 0.45], [0.52, 0.45],
]

/** Punkt-i-polygon med strålmetoden. */
function inside(px, py, poly) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

function crc32(buf) {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function render(size, { samples = 3 } = {}) {
  // Raderna föregås av filterbyte 0 enligt PNG-formatet.
  const raw = Buffer.alloc(size * (size * 3 + 1))
  let p = 0

  for (let y = 0; y < size; y++) {
    raw[p++] = 0
    for (let x = 0; x < size; x++) {
      // Kantutjämning: flera stickprov per pixel, annars blir blixten taggig.
      let covered = 0
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (x + (sx + 0.5) / samples) / size
          const v = (y + (sy + 0.5) / samples) / size
          if (inside(u, v, BOLT)) covered++
        }
      }
      const a = covered / (samples * samples)
      for (let c = 0; c < 3; c++) raw[p++] = Math.round(BG[c] * (1 - a) + FG[c] * a)
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bitdjup
  ihdr[9] = 2 // färgtyp 2 = RGB, ingen alfakanal
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const size of [180, 192, 512]) {
  const file = new URL(`../public/icon-${size}.png`, import.meta.url)
  writeFileSync(file, render(size))
  console.log(`public/icon-${size}.png`)
}
