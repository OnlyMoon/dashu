import type { Brush } from './draw'
import type { Spirit } from './model'
import atlas from './seated.json'

const cycle = 4800
const tau = 2 * Math.PI
// Smooth rise and fall, with a brief hold at full closure.
function blink(ms: number) {
  const t = Math.max(0, Math.min(1, ms / 68, (238 - ms) / 105))
  return t * t * (3 - 2 * t)
}

export function spirit(b: Brush, role: Exclude<Spirit, 'cat'>, elapsed: number) {
  const c = b.c
  const parts: Record<string, number[]> = atlas[role]
  const ms = elapsed % cycle,
    phase = (tau * ms) / cycle
  const breeze = (lag: number) => 0.68 * Math.sin(phase - lag) + 0.32 * Math.sin(2 * phase - lag)
  const inhale = (1 - Math.cos(2 * phase)) / 2
  const flick = (delay: number) => {
    const t = (ms - delay) / 620
    return t > 0 && t < 1 ? Math.sin(t * tau) * Math.sin(t * Math.PI) : 0
  }
  // Shear the loose fabric about its seam, keeping the outer canvas edges flush.
  function draw(id: string, degrees = 0, slope = 0) {
    const [u, v, w, h, x, y, dw, dh, ax, ay] = parts[id]
    c.save()
    c.translate(ax, ay)
    if (degrees) c.rotate((degrees * Math.PI) / 180)
    if (slope) c.transform(1, slope, 0, 1, 0, 0)
    c.drawImage(b.images[role + 'Parts'], u, v, w, h, x - ax, y - ay, dw, dh)
    c.restore()
  }
  c.save()
  c.translate(0, role === 'rabbit' ? 132 : 82)
  c.scale(390 / 512, 390 / 512)
  c.translate(0, 650)
  c.scale(1, 1 + 0.011 * inhale)
  c.translate(0, -650)
  draw('body')
  draw('left', 0, 0.029 * breeze(0))
  draw('right', 0, -0.032 * breeze(0.58))
  draw('lock', 0, 0.026 * breeze(0.85))
  draw('ribbon', 0, -0.035 * breeze(1.2))
  draw('sleeve', 1.7 * breeze(1.05))
  draw('hem', 0, 0.021 * breeze(1.8))
  if (role === 'phoenix') draw('plume', 3.2 * breeze(0.6))
  else if (role === 'dragon') draw('gem', 0.8 * breeze(0.2))
  else if (role === 'rabbit') {
    draw('ear', 1.8 * breeze(0.3) + 4 * flick(560))
    draw('leftEar', -1.4 * breeze(0.7) - 3.5 * flick(770))
  } else {
    draw('ear', 1.1 * breeze(0.3) + 3 * flick(560))
    draw('leftEar', -1.2 * breeze(0.7) - 3.5 * flick(2850))
  }
  draw('tassel', 5 * breeze(1.35))
  const closed = blink(ms - 1130) + blink(ms - 3770)
  if (closed) {
    c.globalAlpha *= closed
    draw('eyes')
  }
  c.restore()
}
