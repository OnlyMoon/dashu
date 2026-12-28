import { spirit } from './spirits'
import type { Spirit } from './model'
import { shadePortrait } from './victory'
import { Brush, clamp } from './draw'
import { portrait } from './victory-layers'

export function victoryIdle(b: Brush, elapsed: number, role: Spirit = 'cat') {
  const c = b.c,
    ms = elapsed % 4800
  c.save()
  c.beginPath()
  c.rect(0, 0, 390, 525)
  c.clip()
  if (role === 'cat') portrait(b, ms)
  else spirit(b, role, elapsed, 195, 342, 365)
  // Keep additive book light on the same surface as the pages.
  c.beginPath()
  c.rect(0, 467, 390, 58)
  c.clip()
  if (role === 'cat') shadePortrait(c)
  c.restore()

  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = clamp(elapsed / 500) * (0.17 + 0.11 * Math.sin((ms * Math.PI) / 1200))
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
