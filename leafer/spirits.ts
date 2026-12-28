import type { Brush } from './draw'
import type { Spirit } from './model'
import { phoenix } from './phoenix'
import parts from './spirits.json'
import fan from './fox-fan.json'

type Part = keyof typeof parts
const tau = Math.PI * 2

// Independently anchored strips share displacement at each joint. Pin the root
// and delay the tip so the curve follows through after a change of direction.
function bend(b: Brush, part: Part, phase: number, amplitude: number, reverse = false, count = 5) {
  const [u, v, w, h, x, y, width, height] = parts[part]
  const c = b.c
  const offset = (t: number) => {
    const weight = reverse ? 1 - t : t
    return amplitude * weight * weight * Math.sin(phase - 1.1 * weight)
  }
  for (let i = 0; i < count; i++) {
    const t = i / count,
      y0 = height * t,
      len = height / count
    const shear = (offset((i + 1) / count) - offset(t)) / len
    const overlap = i + 1 === count ? 0 : Math.min(4, len * 0.1)
    c.save()
    c.transform(1, 0, shear, 1, x + offset(t), y + y0)
    c.drawImage(b.images.spirits, u, v + h * t, w, ((len + overlap) * h) / height, 0, 0, width, len + overlap)
    c.restore()
  }
}

function draw(b: Brush, part: Part) {
  const [u, v, w, h, x, y, width, height] = parts[part]
  b.c.drawImage(b.images.spirits, u, v, w, h, x, y, width, height)
}

function pivot(c: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  c.translate(x, y)
  c.rotate((angle * Math.PI) / 180)
  c.translate(-x, -y)
}

function joint(b: Brush, part: Part, x: number, y: number, angle: number) {
  b.c.save()
  pivot(b.c, x, y, angle)
  draw(b, part)
  b.c.restore()
}

function blink(b: Brush, id: Part, ms: number) {
  const t = ms % 6400
  const d = Math.min(Math.abs(t - 1540), Math.abs(t - 4890))
  if (d >= 105) return
  b.c.save()
  b.c.globalAlpha *= Math.min(1, (105 - d) / 64)
  draw(b, id)
  b.c.restore()
}

function fox(b: Brush, p: number, ms: number) {
  const c = b.c
  const sway = Math.sin(p)
  c.translate(6 * Math.sin(p / 2), -24 * sway)
  for (let i = 0; i < fan.length; i++) {
    const [n, sign, angle, w, h, x, y] = fan[i]
    const phase = p * 0.5 + i * 1.53
    c.save()
    c.translate(x, y)
    c.rotate((angle * Math.PI) / 180 + 0.086 * Math.sin(phase) + 0.024 * Math.sin(p + i))
    c.scale((sign * w) / 512, h / 768)
    c.translate(-[0.55, 0.38, 0.24][n] * 512, -0.98 * 768)
    bend(b, (['tail0', 'tail1', 'tail2'] as const)[n], phase + 0.8, 50, true, 4)
    c.restore()
  }
  c.translate(493, 281)
  c.scale(1.08, 1.08)
  pivot(c, 590, 570, 0.85 * Math.sin(p - 0.65))
  draw(b, 'fox_body')
  joint(b, 'fox_locks', 808, 364, 3.1 * Math.sin(p - 1.45))
  bend(b, 'fox_train', p - 0.6, 40)
  bend(b, 'fox_silkR', p, 27)
  bend(b, 'fox_silkL', p - 0.65, -38)
  bend(b, 'fox_sleeveR', p + 0.23, 26)
  bend(b, 'fox_sleeveL', p - 0.37, -28)
  c.save()
  pivot(c, 551, 278, 1.65 * Math.sin(p - 0.75))
  draw(b, 'fox_head')

  const twitch = (delay: number) => {
    const t = ((ms % 6400) - delay) / 510
    return t > 0 && t < 1 ? Math.sin(t * tau) * Math.sin(t * Math.PI) : 0
  }
  joint(b, 'fox_earR', 591, 124, 2 * sway + 9 * twitch(2920))
  joint(b, 'fox_earL', 449, 154, -2 * sway - 10 * twitch(2710))
  blink(b, 'fox_lids', ms)
  c.restore()
  c.translate(107 + 11 * Math.sin(p), 142 + 35 * Math.sin(p + 0.7))
  c.scale(1.18, 1.18)
  c.translate(-158, -239)
  draw(b, 'fox_orb')
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha *= 0.19 + 0.14 * Math.cos(p)
  draw(b, 'fox_orb')
}

export function spirit(
  b: Brush,
  role: Exclude<Spirit, 'cat'>,
  time: number,
  x: number,
  y: number,
  size: number,
) {
  const c = b.c,
    ms = time % 6400,
    p = (ms * tau) / 3200
  c.save()
  c.translate(x - size / 2, y - size / 2)
  c.scale(size / 2048, size / 2048)
  if (role === 'fox') fox(b, p, ms)
  else phoenix(b, time)
  c.restore()
}
