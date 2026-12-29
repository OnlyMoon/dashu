import type { Brush } from './draw'
import type { ObjectiveRow } from './model'
import atlas from './objectives.json'
import { enter, phase, glint } from './ui-motion'
import { script } from './dialogs'

const icons = {
  gold: [107, 86, 158],
  hollow: [289, 86, 154],
  check: [468, 86, 149],
  book: [655, 91, 160],
}

function icon(b: Brush, key: keyof typeof icons, x: number, y: number, w: number) {
  const [cx, cy, size] = icons[key]
  const f = atlas.frames['states.png']
  b.c.drawImage(
    b.images.objectives,
    f.x + cx - size / 2,
    f.y + cy - size / 2,
    size,
    size,
    x - w / 2,
    y - w / 2,
    w,
    w,
  )
}

export function drawObjectives(
  b: Brush,
  rows: ObjectiveRow[],
  before: ObjectiveRow[],
  age: number,
  intro: boolean,
  classic: boolean,
) {
  const c = b.c
  const f = atlas.frames[classic ? 'ribbon.png' : 'panel.png']
  const center = classic ? 296 : 282
  c.save()
  if (intro) enter(c, 195, center, phase(age, 35, 345), 8, 0, 0.97)
  if (classic) c.drawImage(b.images.objectives, f.x, f.y + 62, f.w, 68, 9, 268, 372, 56)
  else c.drawImage(b.images.objectives, f.x, f.y, f.w, f.h, 9, center - 56, 372, 112)
  const pitch = rows.length === 2 ? 33 : 25
  rows.forEach((row, i) => {
    const prev = before[i]
    const changed = prev && (row.done !== prev.done || row.body !== prev.body || row.value !== prev.value)
    const y = center + (i - (rows.length - 1) / 2) * pitch
    const t = phase(age, i * 70 + 60, 365)
    const pulse = changed && t < 1 ? Math.sin(Math.PI * t) : 0
    const color = row.missed ? '#ffab99' : row.done ? '#adf3cf' : '#ffdc95'
    c.save()
    if (intro) enter(c, 195, y, phase(age, 90 + i * 72, 260), 5, 0, 1)
    if (i) {
      const line = c.createLinearGradient(42, 0, 345, 0)
      line.addColorStop(0, '#e7bd8300')
      line.addColorStop(0.45, '#e7bd8355')
      line.addColorStop(1, '#e7bd8300')
      c.fillStyle = line
      c.fillRect(42, y - pitch / 2, 303, 1)
    }
    if (pulse && row.done && !prev.done) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha *= pulse * 0.75
      b.img('impact_flash', 53, y, 60, 47)
      c.restore()
    }
    icon(b, classic ? 'book' : row.done ? 'gold' : 'hollow', 53, y, (classic ? 24 : 19) * (1 + pulse * 0.27))
    script(b, row.title, classic ? 101 : 84, y, classic ? 15 : 14, '#ffe1a3')
    const left = classic ? 151 : 119
    c.fillStyle = '#d8aa775e'
    c.fillRect(left - 10, y - 6, 1, 12)
    b.text(row.body, left, y, classic ? 15 : 13, '#fff1e7', 'left', row.value ? 265 - left : 206)
    b.text(row.value, 296, y, 14 + 2 * pulse, color, 'center', 56)
    if (row.done) icon(b, 'check', 335, y, 16 + 3 * pulse)
    else if (row.missed) b.text('×', 335, y, 16, color)
    c.restore()
  })
  if (intro) glint(b, 195, center - (classic ? 20 : 47), 322, phase(age, 200, 500))
  c.restore()
}
