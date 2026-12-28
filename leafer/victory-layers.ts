import type { Brush } from './draw'
import frames from './victory-parts.json'

// Local rotations in degrees. The wrist follows the elbow a few frames later.
type Track = [number, number][]
const elbow: Track = [
  [0, 0],
  [280, -5],
  [650, 7],
  [1010, -6],
  [1360, 5],
  [1790, 0],
  [2790, -1.5],
  [3910, 1.2],
  [4800, 0],
]
const wrist: Track = [
  [0, 0],
  [360, -8],
  [720, 9],
  [1080, -9],
  [1440, 7],
  [1880, 0],
  [3100, -2],
  [4120, 1],
  [4800, 0],
]
const blink: Track = [
  [0, 0],
  [780, 0],
  [847, 1],
  [950, 1],
  [1030, 0],
  [3550, 0],
  [3617, 1],
  [3690, 1],
  [3780, 0],
  [4800, 0],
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

type Layer = keyof typeof frames

function draw(b: Brush, name: Layer) {
  const [u, v, w, h, x, y] = frames[name]
  b.c.drawImage(b.images.victoryParts, u, v, w, h, x, y, w, h)
}

function flick(ms: number) {
  if (ms < 0 || ms >= 700) return 0
  const t = ms / 700
  return Math.sin(t * 2 * Math.PI) * Math.sin(t * Math.PI) * (1 - t)
}

// A strip mesh with a fixed base. Adjacent bands share their boundary
// displacement. A one-pixel underlap prevents filtering seams at fractional DPR.
function ear(b: Brush, name: 'earL' | 'earR', travel: number) {
  const [u, v, w, h, x, y] = frames[name]
  const root = name === 'earL' ? 80 : 66
  const shift = (i: number) => travel * (1 - i / root) ** 2
  const c = b.c
  for (let i = 0; i < root; i += 12) {
    const end = Math.min(i + 12, root)
    const shear = (shift(end) - shift(i)) / (end - i)
    const height = end - i + 1
    c.save()
    c.transform(1, 0, shear, 1, x + shift(i), y + i)
    c.drawImage(b.images.victoryParts, u, v + i, w, height, 0, 0, w, height)
    c.restore()
  }
  c.drawImage(b.images.victoryParts, u, v + root, w, h - root, x, y + root, w, h - root)
}

export function portrait(b: Brush, ms: number) {
  const c = b.c
  const phase = (ms * Math.PI) / 2400
  const wind = (lag: number) => Math.sin(phase * 2 - lag) * 0.72 + Math.sin(phase - lag) * 0.28
  const lift = (delay: number) => (1 - Math.cos(phase * 2 - delay)) / 2
  function swing(name: Layer, x: number, y: number, degrees: number) {
    c.save()
    joint(c, x, y, degrees)
    draw(b, name)
    c.restore()
  }
  c.save()
  c.translate(0, 40)
  c.scale(0.5, 0.5)
  // Displace the cloth vertically, keeping the outer edges flush with the viewport.
  function flow(name: Layer, root: number, slope: number) {
    c.save()
    c.transform(1, slope, 0, 1, 0, -root * slope)
    draw(b, name)
    c.restore()
  }
  flow('maneL', 293, 0.039 * wind(0.4))
  flow('maneR', 546, -0.039 * wind(0.9))
  flow('sleeveL', 210, 0.029 * wind(0.95))
  flow('sleeveR', 640, -0.044 * wind(1.4))
  draw(b, 'dress')
  c.save()
  c.translate(0, -3 * lift(0))
  ear(b, 'earL', 5 * wind(0) - 39 * flick(ms - 360))
  ear(b, 'earR', -5 * wind(0.44) + 39 * flick(ms - 690) + 29 * flick(ms - 3270))
  draw(b, 'head')
  const closed = sample(blink, ms)
  if (closed) {
    c.save()
    c.globalAlpha *= closed
    draw(b, 'eyes')
    c.restore()
  }
  swing('fringe', 402, 436, 0.75 * wind(0.2))
  draw(b, 'flower')
  c.restore()
  swing('curlL', 383, 657, 4.8 * lift(0.26))
  swing('curlR', 558, 690, -5 * lift(0.48))
  c.save()
  joint(c, 261, 682, sample(elbow, ms))
  draw(b, 'arm')
  joint(c, 222, 563, sample(wrist, ms))
  draw(b, 'paw')
  c.restore()
  draw(b, 'book')
  draw(b, 'restArm')
  c.restore()
}
