import { Brush, cell, clamp, mix } from './draw'
import { Game, Move, Skill } from './model'

export const flight = 230,
  push = 460,
  reveal = 70,
  hold = 400,
  victory = 1600
export function timing(m: Move) {
  const cover = m.result.primary === 'cover'
  return { cover, hit: flight + (cover ? reveal : push), end: flight + (cover ? reveal + hold : push) }
}
function breakIcon(b: Brush, s: Skill, x: number, y: number, age: number, blue: boolean, cover: boolean) {
  const c = b.c,
    t = clamp(age / push),
    angle = Math.PI / 4
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 8; i++) {
    const a = angle * i,
      dx = Math.cos(a),
      dy = Math.sin(a)
    c.save()
    c.globalAlpha = 1 - t * t
    c.translate(dx * t * (38 + i * 3), dy * t * 42 + 70 * t * t - 21 * t)
    c.rotate(t * (i % 2 ? 4 : -4))
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(34 * dx, 34 * dy)
    c.lineTo(34 * Math.cos(a + angle), 34 * Math.sin(a + angle))
    c.clip()
    b.icon(s, 0, 0)
    c.restore()
  }
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 1 - clamp(t * 2.6)
  b.img('impact_flash', 0, 0, 65 + t * 115)
  const arcs = blue && cover,
    u = arcs ? clamp((age - 80) / 360) : t
  c.globalAlpha = Math.sin(u * Math.PI)
  c.rotate(arcs ? u * Math.PI : 0)
  b.img(arcs ? 'cycle_arcs' : blue ? 'blue_shards' : 'red_shards', 0, 0, 55 + 85 * u)
  c.restore()
}
export function skills(b: Brush, game: Game, m?: Move, age = 0) {
  const pet = game.run.pet,
    c = b.c
  if (!m || age >= timing(m).end) {
    pet.forEach((s, i) => {
      const p = cell(i)
      b.icon(s, p.x, p.y)
    })
    return
  }
  const { addedIndex, lostOldIndex, primary } = m.result
  const { cover } = timing(m),
    from = cell(lostOldIndex),
    to = cell(addedIndex)
  const left = primary === 'front' || (primary !== 'back' && lostOldIndex <= addedIndex)
  const gap = to.x + (left ? 23.5 : -23.5)
  const elapsed = age - flight,
    t = clamp(elapsed / push),
    move = t + t * t * (1 - t)
  m.old.forEach((s, i) => {
    const start = cell(i)
    if (i === lostOldIndex) {
      if (elapsed < 0) b.icon(s, start.x, start.y)
      else breakIcon(b, s, start.x, start.y, elapsed, m.success, cover)
    } else {
      const end = cell(pet.findIndex((entry) => entry.name === s.name))
      const x = mix(start.x, end.x, move),
        y = mix(start.y, end.y, move)
      b.icon(s, x, y)
      if (m.result.jumped && s.name === m.result.conflictPartner && elapsed > 0) {
        c.save()
        c.globalAlpha = Math.sin(t * Math.PI)
        c.globalCompositeOperation = 'lighter'
        b.img('impact_flash', x, y, 68)
        c.restore()
      }
    }
  })
  if (elapsed < 0) {
    const u = 1 - (1 - age / flight) ** 2,
      k = mix(1, cover ? 0.42 : 0.32, u)
    c.save()
    c.translate(
      mix(74 + m.index * 121, cover ? from.x : gap, u),
      mix(692, cover ? from.y : to.y, u) - 38 * Math.sin(Math.PI * u),
    )
    c.scale(k, k)
    b.card(m.card, 0, 0)
    c.restore()
  } else if (cover) {
    if (elapsed >= reveal) b.icon(m.card, to.x, to.y, 41 + 16 * (1 - clamp((elapsed - reveal) / 170)) ** 2)
  } else {
    const k = 0.12 + 0.88 * move
    b.icon(m.card, mix(gap, to.x, k), to.y, 41 * k)
  }
}
export function success(b: Brush, m: Move, combo: number, age: number) {
  const c = b.c,
    p = cell(m.result.addedIndex),
    t = clamp(age / 700)
  const tier = Math.min(combo, 5),
    colors = ['', '#ffe58a', '#ffc44f', '#ff9d3e', '#ff7d5c', '#c79bff']
  c.save()
  c.translate(p.x, p.y)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = 1 - t
  b.img('gold_ring', 0, 0, 48 + t * 96)
  b.img('gold_dust', 0, 0, 80 + t * 130)
  if (tier >= 4 && age > 110) b.img('gold_ring', 0, 0, 36 + t * 72)
  for (let i = 0; i < [0, 10, 12, 16, 20, 28][tier]; i++) {
    const a = i * 2.4,
      d = (30 + (i % 7) * 8) * Math.sqrt(t)
    c.fillStyle = i % 2 ? colors[tier] : '#fff4c9'
    c.fillRect(Math.cos(a) * d, Math.sin(a) * d + 16 * t * t, 2, 3)
  }
  c.restore()
  c.save()
  c.globalAlpha = clamp((960 - age) / 280)
  if (combo === 1) b.text('改书成功！', p.x, p.y - 34 - 18 * t, 14, '#ffdc71')
  else {
    c.translate(191, 450 - 34 * t)
    const k = 1 + 0.18 * Math.sin(clamp(age / 240) * Math.PI)
    c.scale(k, k)
    c.lineWidth = 5
    c.strokeStyle = '#511633'
    c.font = 'italic 900 29px sans-serif'
    c.textAlign = 'center'
    const title = ['', '', 'GREAT!', 'EXCELLENT!', 'AMAZING!', 'UNBELIEVABLE!'][tier]
    const g = c.createLinearGradient(0, -26, 0, 4)
    g.addColorStop(0, '#fffbd8')
    g.addColorStop(1, colors[tier])
    c.fillStyle = g
    c.strokeText(title, 0, 0)
    c.fillText(title, 0, 0)
    b.text('×' + combo + ' 连击', 0, 20, 20)
  }
  c.restore()
}
export function celebrate(b: Brush, age: number) {
  const c = b.c,
    t = clamp(age / victory)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = Math.sin(t * Math.PI) * 0.85
  c.translate(195, 420)
  c.rotate(t * 2)
  b.img('gold_ring', 0, 0, 240 + t * 660)
  b.img('gold_dust', 0, 0, 580)
  for (let i = 0; i < 22; i++) {
    c.rotate(0.2856)
    b.img('impact_flash', 0, ((t + i * 0.37) % 1) * 500, 16, 170)
  }
  c.restore()
}
