import { randomBytes } from "node:crypto"

import { encodePng } from "@/lib/png"
import type { PhotoMeta } from "@/lib/types"

type RGB = [number, number, number]

const GLYPHS: Record<string, string[]> = {
  S: ["01110", "10001", "01110", "00001", "11110"],
  A: ["01110", "10001", "11111", "10001", "10001"],
  M: ["10001", "11011", "10101", "10001", "10001"],
  P: ["11110", "10001", "11110", "10000", "10000"],
  L: ["10000", "10000", "10000", "10000", "11111"],
  E: ["11111", "10000", "11110", "10000", "11111"],
}

function mix(a: RGB, b: RGB, t: number): RGB {
  const clamped = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * clamped),
    Math.round(a[1] + (b[1] - a[1]) * clamped),
    Math.round(a[2] + (b[2] - a[2]) * clamped),
  ]
}

function insideEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const dx = (x - cx) / rx
  const dy = (y - cy) / ry
  return dx * dx + dy * dy <= 1
}

function paintSample(x: number, y: number, width: number, height: number, scene: number): RGB {
  const nx = x / width
  const ny = y / height
  if (x < 14 || y < 14 || x > width - 15 || y > height - 15) return [28, 24, 20]
  if (scene === 0) {
    const sky = mix([244, 196, 150], [92, 54, 48], ny)
    const ground = mix([48, 62, 46], [24, 32, 28], ny)
    let color = ny < 0.62 ? sky : ground
    if (insideEllipse(x, y, width * 0.72, height * 0.28, 46, 46)) color = [255, 214, 140]
    return color
  }
  if (scene === 1) {
    let color: RGB = mix([247, 239, 226], [226, 210, 188], ny)
    for (const cx of [0.28, 0.5, 0.72]) {
      if (insideEllipse(x, y, width * cx, height * 0.58, 38, 18)) color = [62, 48, 40]
    }
    if (insideEllipse(x, y, width * 0.5, height * 0.34, 8, 22)) color = [196, 154, 78]
    return color
  }
  if (scene === 2) {
    let color: RGB = [22, 16, 14]
    const lights: Array<[number, number, number, RGB]> = [
      [0.3, 0.35, 70, [214, 164, 84]],
      [0.62, 0.42, 90, [176, 78, 68]],
      [0.48, 0.68, 54, [232, 206, 160]],
      [0.78, 0.7, 40, [120, 86, 64]],
    ]
    for (const [cx, cy, radius, tint] of lights) {
      const dx = x - width * cx
      const dy = y - height * cy
      const distance = Math.sqrt(dx * dx + dy * dy)
      if (distance < radius) color = mix(tint, color, distance / radius)
    }
    return color
  }
  if (scene === 3) {
    let color: RGB = [246, 240, 230]
    const tiers: Array<[number, number, number]> = [
      [0.34, 120, 36],
      [0.48, 86, 32],
      [0.6, 58, 28],
    ]
    for (const [cy, rw, rh] of tiers) {
      if (Math.abs(x - width * 0.5) < rw && Math.abs(y - height * cy) < rh) color = [244, 228, 214]
    }
    if (insideEllipse(x, y, width * 0.5, height * 0.5, 9, 9)) color = [168, 64, 58]
    return color
  }
  if (scene === 4) {
    let color: RGB = mix([36, 58, 48], [18, 28, 26], ny)
    const rings: Array<[number, number]> = [
      [width * 0.42, height * 0.52],
      [width * 0.58, height * 0.52],
    ]
    for (const [cx, cy] of rings) {
      const dx = x - cx
      const dy = y - cy
      const distance = Math.sqrt(dx * dx + dy * dy)
      if (distance < 42 && distance > 28) color = [212, 170, 86]
    }
    return color
  }
  const spotlight = Math.min(1, Math.hypot(nx - 0.5, ny - 0.42) * 1.6)
  let color = mix([236, 196, 140], [54, 36, 28], spotlight)
  if (Math.abs(x - width * 0.5) < 6 && y > height * 0.4 && y < height * 0.82) color = [42, 32, 28]
  return color
}

function stamp(x: number, y: number, width: number, height: number, color: RGB): RGB {
  const scale = 3
  const text = "SAMPLE"
  const textWidth = text.length * 6 * scale
  const originX = width - textWidth - 28
  const originY = height - 28 - 5 * scale
  const localX = x - originX
  const localY = y - originY
  if (localX < -8 || localY < -6 || localX > textWidth + 8 || localY > 5 * scale + 6) return color
  let ink = color
  if (localX >= -8 && localY >= -6 && localX <= textWidth + 8 && localY <= 5 * scale + 6) {
    ink = mix(color, [20, 16, 12], 0.55)
  }
  const glyphIndex = Math.floor(localX / (6 * scale))
  const glyph = GLYPHS[text[glyphIndex] ?? ""]
  if (!glyph) return ink
  const column = Math.floor((localX - glyphIndex * 6 * scale) / scale)
  const row = Math.floor(localY / scale)
  if (glyph[row]?.[column] === "1") return [243, 236, 223]
  return ink
}

function sceneBuffer(scene: number, width: number, height: number): Buffer {
  return encodePng(width, height, (x, y) => {
    const color = stamp(x, y, width, height, paintSample(x, y, width, height, scene))
    return [color[0], color[1], color[2], 255]
  })
}

export function buildSampleRoll(now: number): Array<{ meta: PhotoMeta; bytes: Buffer }> {
  const width = 360
  const height = 480
  return Array.from({ length: 6 }, (_, scene) => {
    const bytes = sceneBuffer(scene, width, height)
    const previewPng = encodePng(32, 32, (x, y) => {
      const color = paintSample(
        Math.min(width - 1, Math.floor((x / 32) * width)),
        Math.min(height - 1, Math.floor((y / 32) * height)),
        width,
        height,
        scene,
      )
      return [color[0], color[1], color[2], 255]
    })
    const id = `sample${scene}${randomBytes(4).toString("hex")}`
    const meta: PhotoMeta = {
      id,
      createdAt: now - (6 - scene) * 60_000,
      guestId: "sampleroll",
      guestName: "Sample roll",
      device: "Demo",
      shot: scene + 1,
      hidden: false,
      bytes: bytes.length,
      contentType: "image/png",
      preview: `data:image/png;base64,${previewPng.toString("base64")}`,
      sample: true,
    }
    return { meta, bytes }
  })
}
