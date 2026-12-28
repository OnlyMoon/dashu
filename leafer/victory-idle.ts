import { dressAndEars } from './victory-layers'
import { breatheHair } from './victory-hair'
import { Brush, clamp } from './draw'

// Local rotations in degrees. The wrist follows the elbow a few frames later.
type Track = [number, number][]
const elbow: Track = [
  [0, 0], [280, -5], [650, 7], [1010, -6], [1360, 5], [1790, 0],
  [2790, -1.5], [3910, 1.2], [4800, 0],
]
const wrist: Track = [
  [0, 0], [360, -8], [720, 9], [1080, -9], [1440, 7], [1880, 0],
  [3100, -2], [4120, 1], [4800, 0],
]
const blink: Track = [
  [0, 0], [780, 0], [847, 1], [950, 1], [1030, 0],
  [3550, 0], [3617, 1], [3690, 1], [3780, 0], [4800, 0],
]

function sample(track: Track, ms: number) {
  for (let i = 1; i < track.length; i++) {
    const [end, b] = track[i]
    if (ms > end) continue
    const [start, a] = track[i - 1]
    const t = (ms - start) / (end - start)
    return a + (b - a) * t * t * (3 - 2 * t)
  }
  return 0
}

function joint(c: CanvasRenderingContext2D, x: number, y: number, degrees: number) {
  c.translate(x, y)
  c.rotate((degrees * Math.PI) / 180)
  c.translate(-x, -y)
}

// Masks traced in the original 780 x 1170 illustration coordinates.
function wave(b: Brush, ms: number) {
  const c = b.c
  c.save()
  c.beginPath()
  c.moveTo(145, 451)
  c.lineTo(236, 451)
  c.lineTo(272, 507)
  c.lineTo(296, 543)
  c.lineTo(280, 576)
  c.lineTo(330, 601)
  c.lineTo(334, 645)
  c.lineTo(302, 669)
  c.quadraticCurveTo(306, 687, 269, 712)
  c.lineTo(231, 682)
  c.lineTo(171, 616)
  c.lineTo(119, 579)
  c.lineTo(143, 535)
  c.closePath()
  c.clip()
  b.img('armBack', 229, 572.5, 246, 305)
  c.restore()
  dressAndEars(b, ms)

  c.save()
  joint(c, 261, 682, sample(elbow, ms))
  c.save()
  c.beginPath()
  c.moveTo(205, 570)
  c.quadraticCurveTo(221, 551, 238, 560)
  c.bezierCurveTo(252, 610, 291, 651, 290, 685)
  c.quadraticCurveTo(287, 699, 269, 711)
  c.bezierCurveTo(231, 699, 225, 634, 205, 570)
  c.clip()
  c.drawImage(b.images.ascension, 200, 554, 96, 160, 200, 554, 96, 160)
  c.restore()

  joint(c, 222, 563, sample(wrist, ms))
  c.beginPath()
  c.moveTo(201, 574)
  c.lineTo(195, 559)
  c.lineTo(184, 542)
  c.bezierCurveTo(155, 534, 145, 506, 164, 490)
  c.quadraticCurveTo(171, 472, 188, 469)
  c.bezierCurveTo(201, 449, 222, 457, 230, 471)
  c.bezierCurveTo(262, 490, 228, 506, 240, 527)
  c.lineTo(238, 543)
  c.lineTo(244, 562)
  c.quadraticCurveTo(221, 558, 205, 576)
  c.closePath()
  c.clip()
  c.drawImage(b.images.ascension, 144, 440, 160, 140, 144, 440, 160, 140)
  c.restore()
}

function eyelids(b: Brush, amount: number) {
  if (!amount) return
  const c = b.c
  c.save()
  c.globalAlpha = amount
  c.beginPath()
  c.ellipse(378, 554, 32, 19, -0.34, 0, 2 * Math.PI)
  c.moveTo(498, 524)
  c.ellipse(467, 530, 32, 18, -0.15, 0, 2 * Math.PI)
  c.clip()
  b.img('blink', 422, 538, 168, 80)
  c.restore()
}

export function victoryIdle(b: Brush, elapsed: number) {
  const c = b.c, ms = elapsed % 4800
  c.save()
  c.translate(0, 40)
  c.scale(0.5, 0.5)
  breatheHair(b, ms)
  wave(b, ms)
  eyelids(b, sample(blink, ms))
  c.restore()

  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = clamp(elapsed / 500) * (0.17 + 0.11 * Math.sin(ms * Math.PI / 1200))
  b.img('impact_flash', 192, 483, 195, 70)
  b.img('gold_dust', 192, 471, 246, 112)
  for (let i = 0; i < 19; i++) {
    const t = (ms / 2400 + i * 0.618) % 1
    const x = 192 + Math.cos(i * 2.4) * (20 + 135 * t)
    const y = 477 - (62 + (i % 5) * 14) * t
    c.globalAlpha = clamp(elapsed / 500) * Math.sin(t * Math.PI) * 0.8
    b.img('impact_flash', x, y, 5 + (i % 4), 11 + (i % 6))
  }
  c.restore()

  c.save()
  c.globalCompositeOperation = 'lighter'
  const u = clamp((ms - 400) / 3000)
  for (let i = 0; i < 9; i++) {
    const t = clamp(u * 1.25 - i * 0.032)
    const a = t * 2.22 - 0.25
    const x = 225 + 128 * Math.cos(a)
    const y = 295 - 109 * Math.sin(a)
    c.globalAlpha = Math.sin(t * Math.PI) * (0.42 - i * 0.04)
    b.img('impact_flash', x, y, 48, 42)
  }
  c.restore()
}
