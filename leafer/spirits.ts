import type { Brush } from './draw'
import type { Spirit } from './model'
import atlas from './seated.json'

const hairAndFabricGain = 2.5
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
  // Keep head, shoulders and lap registered to the original illustration.
  draw('body')
  draw('left', 0, 0.106 * hairAndFabricGain * breeze(0))
  draw('right', 0, -0.105 * hairAndFabricGain * breeze(0.58))
  draw('lock', 0, 0.098 * hairAndFabricGain * breeze(0.85))
  draw('ribbon', 0, -0.11 * hairAndFabricGain * breeze(1.2))
  draw('sleeve', 6.8 * hairAndFabricGain * breeze(1.05))
  draw('hem', 0, 0.088 * hairAndFabricGain * breeze(1.8))
  if (role === 'phoenix' || role === 'dragon') {
    // The prop follows the wrist, then rotates around its own grip.
    const [, , , , , , , , x, y] = parts.hand
    c.save()
    c.translate(x, y)
    c.rotate((role === 'phoenix' ? 0.14 : 0.105) * breeze(0.15))
    c.translate(-x, -y)
    draw('hand')
    if (role === 'phoenix') draw('plume', 13 * breeze(0.75))
    else draw('gem', 6 * breeze(0.65))
    c.restore()
    if (role === 'dragon') draw('jade', 15 * breeze(1.8))
    else draw('crown', 5.5 * breeze(1.6))
  } else if (role === 'rabbit') {
    draw('ear', 5 * breeze(0.3) + 9 * flick(560))
    draw('leftEar', -4 * breeze(0.7) - 8 * flick(770))
    draw('bead', 14 * breeze(1.1))
  } else {
    draw('ear', 3.2 * breeze(0.3) + 7 * flick(560))
    draw('leftEar', -3.5 * breeze(0.7) - 7 * flick(2850))
    if (role === 'fox') draw('tailTip', 10 * breeze(0.35))
    else draw('sprig', -8 * breeze(1.3))
  }
  draw('curl', 7 * hairAndFabricGain * breeze(0.45))
  draw('tassel', 14 * breeze(1.35))
  draw('pendant', 16 * breeze(1.85))
  const accent = { fox: 8, deer: 8.5, phoenix: 5, dragon: 9, rabbit: 12 }[role]
  if (role === 'dragon') draw('accent', 0, 0.12 * breeze(0.9))
  else draw('accent', accent * breeze(0.9))
  const closed = blink(ms - 1130) + blink(ms - 3770)
  if (closed) {
    c.globalAlpha *= closed
    draw('eyes')
  }
  c.restore()
}
