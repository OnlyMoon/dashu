import type { Brush } from './draw'

// All tweens sample the scene clock. No timers, callbacks or delayed input.
export function phase(ms: number, delay: number, duration: number) {
  return Math.min(1, Math.max(0, (ms - delay) / duration))
}
export function easeOut(t: number) {
  return 1 - (1 - t) ** 3
}
export function pop(t: number) {
  return 1 + (t - 1) ** 2 * (2.55 * t - 1)
}
export function enter(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
  dy = 12,
  dx = 0,
  scaleFrom = 0.94,
) {
  const rest = 1 - easeOut(t)
  const scale = scaleFrom + (1 - scaleFrom) * pop(t)
  c.globalAlpha *= Math.min(1, t * 3)
  c.translate(x + dx * rest, y + dy * rest)
  c.scale(scale, scale)
  c.translate(-x, -y)
}

// Keep motes around the silhouette, away from faces and UI labels.
export function motes(b: Brush, ms: number, top: number, span: number) {
  const c = b.c
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 18; i++) {
    const t = (ms / (3800 + (i % 5) * 540) + i * 0.618) % 1
    const x = (i % 2 ? 390 : 0) + (i % 2 ? -1 : 1) * (15 + ((i * 37) % 96) + 13 * Math.sin(t * 6 + i))
    c.globalAlpha = 0.68 * Math.sin(t * Math.PI) ** 2
    b.img('impact_flash', x, top + span * (1 - t), 6 + (i % 6), 10 + (i % 9))
  }
  c.restore()
}

// A single passing highlight along the upper rim of a button.
export function glint(b: Brush, x: number, y: number, width: number, t: number) {
  if (t <= 0 || t >= 1) return
  const c = b.c
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= 0.85 * Math.sin(t * Math.PI)
  const px = x + (t - 0.5) * width
  b.img('impact_flash', px, y, width * 0.34, 10)
  b.img('impact_flash', px, y, 12, 30)
  c.restore()
}
