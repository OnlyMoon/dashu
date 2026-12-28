import type { Brush } from './draw'
import atlas from './phoenix-atlas.json'
import bones from './phoenix-bones.json'

type Part = keyof typeof bones
type Joint = [Part | null, number, number, number?, number?, number?, number?]
const order = Object.keys(bones) as Part[]
const gain: Partial<Record<Part, number>> = { mane: 1.45, silk: 1.35, trainL: 1.35, trainR: 1.35 }
const keys = [
  [0, -0.47],
  [0.36, -0.45],
  [1.06, 0.06],
  [1.69, 0.48],
  [2.06, 0.53],
  [2.75, 0.24],
  [3.78, -0.405],
  [4.2, -0.47],
]
function curve(s: number) {
  const t = ((s % 4.2) + 4.2) % 4.2
  let i = 0
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++
  const [t0, a] = keys[i],
    [t1, b] = keys[i + 1],
    dt = t1 - t0,
    u = (t - t0) / dt
  const slope = (k: number) =>
    k === 0 || k === keys.length - 1
      ? 0
      : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0])
  return (
    a +
    (b - a) * u * u * (3 - 2 * u) +
    dt * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1))
  )
}
// Compose the parent chain on Canvas directly, including on hosts without DOMMatrix.
export function phoenix(b: Brush, time: number) {
  const c = b.c
  const seconds = (time % 4200) / 1000
  const factors: Partial<Record<Part, number>> = {}
  function pose(id: Part) {
    const [parent, x, y, dx = 0, dy = 0, degrees = 0, lag = 0] = bones[id] as Joint
    const f = factors[id] ??= curve(seconds - lag) * 1.8
    // The sash follows the hips rather than accumulating the torso's rise.
    if (parent && id !== 'belt') pose(parent)
    const lift = id === 'waist' || id === 'chest' || id === 'belt' ? 0.45 : 1
    c.translate(x + dx * f, y + (id === 'belt' ? -5 : dy) * f * lift)
    if (id !== 'waist') c.rotate((degrees * f * (gain[id] ?? 1) * Math.PI) / 180)
    c.translate(-x, -y)
  }
  c.translate(419, 117)
  c.scale(1.18, 1.18)
  for (const id of order) {
    const opacity = id === 'lids' ? Math.min(1, (0.118 - Math.abs(seconds - 2.91)) / 0.075) : 1
    if (opacity <= 0) continue
    c.save()
    pose(id)
    c.globalAlpha *= opacity
    const [u, v, w, h, x, y, width, height] = atlas[id]
    c.drawImage(b.images.phoenix, u, v, w, h, x, y, width, height)
    c.restore()
  }
}
