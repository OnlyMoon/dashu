import frames from './frames.json'
import courtAtlas from './court-ui.json'
import type { Brush } from './draw'
import atlas from './trial-atlas.json'
import controls from './controls.json'

const ink = '#683940'
export type Control = keyof typeof controls.frames
export function control(b: Brush, name: Control, x: number, y: number, size: number) {
  const f = controls.frames[name]
  b.c.drawImage(b.images.controls, f.x, f.y, f.w, f.h, x - size / 2, y - size / 2, size, size)
}

// Use fixed, isotropically scaled caps. The plain strip between them absorbs width changes.
function strip(
  b: Brush,
  im: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number,
  cap: number,
) {
  const edge = Math.min(w * 0.36, (cap * h) / sh)
  const dx = [x - w / 2, x - w / 2 + edge, x + w / 2 - edge, x + w / 2],
    src = [sx, sx + cap, sx + sw - cap, sx + sw]
  for (let i = 0; i < 3; i++)
    b.c.drawImage(im, src[i], sy, src[i + 1] - src[i], sh, dx[i], y - h / 2, dx[i + 1] - dx[i], h)
}
const bounds = {
  lacquer: [111, 77, 166, 245],
  book: [27, 46, 331, 313],
  back: [28, 25, 325, 323],
  gear: [28, 25, 347, 323],
  pedestal: [11, 60, 348, 270],
  best: [23, 40, 343, 129],
  current: [20, 40, 344, 129],
  tag: [19, 40, 345, 129],
}
export function court(b: Brush, id: keyof typeof bounds, x: number, y: number, w: number, h = w) {
  const key = id === 'lacquer' ? 'board' : id
  const f = courtAtlas.frames[`${key}.png` as keyof typeof courtAtlas.frames]
  const [left, top, sw, sh] = bounds[id],
    sx = f.x + left,
    sy = f.y + top
  if (id === 'tag') return strip(b, b.images.courtUI, sx, sy, sw, sh, x, y, w, h, 98)
  b.c.drawImage(b.images.courtUI, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h)
}
export function sprite(b: Brush, key: keyof typeof atlas.frames, x: number, y: number, w: number, h = w) {
  const f = atlas.frames[key]
  if (key === 'primary.png' || key === 'secondary.png')
    return strip(b, b.images.trialLotus, f.x + 3, f.y + 92, 378, 186, x, y - 3, w, h * 0.48, 103)
  // Leave the transparent gutter around the neighbouring cell out of the sample.
  b.c.drawImage(b.images.trialLotus, f.x, f.y + 14, f.w, f.h - 14, x - w / 2, y - h / 2, w, h)
}
export function script(
  b: Brush,
  label: string | number,
  x: number,
  y: number,
  size: number,
  color = ink,
  max = 320,
) {
  const c = b.c
  c.save()
  c.font = 'bold ' + size + 'px "STKaiti","KaiTi","Noto Serif CJK SC",serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(String(label), x, y, max)
  c.restore()
}
export function silkButton(b: Brush, label: string, x: number, y: number, w: number, primary = false) {
  if (label === '×') {
    control(b, 'close.png', x, y, 50)
    return
  }
  sprite(b, primary ? 'primary.png' : 'secondary.png', x, y + 3, w * 1.11, w > 180 ? 128 : 102)
  if (primary) b.text(label, x, y, w > 180 ? 20 : 15, '#fff1be')
  else script(b, label, x, y, 15)
}

export function silk(b: Brush, h: number) {
  // Keep the crown, tassels and flower corners intact on compact dialogs.
  const im = b.images.trialSilk,
    height = h + 86,
    edge = Math.min(116, height * 0.28)
  const side = 86
  const sx = [0, 171, im.width - 171, im.width],
    dx = [2, 2 + side, 388 - side, 388]
  const sy = [0, 222, im.height - 222, im.height],
    dy = [0, edge, height - edge, height]
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      b.c.drawImage(
        im,
        sx[i],
        sy[j],
        sx[i + 1] - sx[i],
        sy[j + 1] - sy[j],
        dx[i],
        418 - height / 2 + dy[j],
        dx[i + 1] - dx[i],
        dy[j + 1] - dy[j],
      )
}

type Target = { x: number; y: number; w: number; h: number; action: () => void }
export function panelHeading(b: Brush, title: string, h: number, close: () => void, buttons: Target[]) {
  const top = 422 - h / 2
  silk(b, h)
  script(b, title, 195, top + 46, 25, ink, 228)
  const c = b.c
  const line = c.createLinearGradient(69, 0, 321, 0)
  line.addColorStop(0, '#bd805300')
  line.addColorStop(0.5, '#b27439')
  line.addColorStop(1, '#bd805300')
  c.fillStyle = line
  c.fillRect(69, top + 69, 252, 1)
  control(b, 'seal.png', 195, top + 69, 19)
  silkButton(b, '×', 340, top + 24, 44)
  buttons.push({ x: 340, y: top + 24, w: 48, h: 48, action: close })
  return top
}
export function ornament(b: Brush, id: keyof typeof frames.frames, x: number, y: number, size: number) {
  const f = frames.frames[id]
  b.c.drawImage(b.images.frames, f.x, f.y, f.w, f.h, x - size / 2, y - size / 2, size, size)
}
export function menuRow(b: Brush, id: Control, label: string, y: number, toggle?: boolean) {
  const c = b.c
  c.fillStyle = '#d6917020'
  c.fillRect(58, y - 26, 274, 52)
  c.fillStyle = '#c18a6f42'
  c.fillRect(58, y + 25, 274, 1)
  control(b, id, 86, y, 41)
  c.font = 'bold 17px "STKaiti","KaiTi",serif'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = id === 'erase.png' ? '#ad484f' : ink
  c.fillText(label, 119, y, 148)
  if (toggle === undefined) script(b, '›', 309, y, 25, '#b77a54')
  else {
    c.lineCap = 'round'
    c.lineWidth = 24
    c.strokeStyle = toggle ? '#935397' : '#aa958e'
    c.beginPath()
    c.moveTo(273, y)
    c.lineTo(306, y)
    c.stroke()
    script(b, toggle ? '开' : '关', toggle ? 277 : 302, y, 13, '#fff4da')
    c.beginPath()
    c.arc(toggle ? 306 : 273, y, 10, 0, 2 * Math.PI)
    c.fillStyle = '#fff2cf'
    c.fill()
  }
}

export function jewel(b: Brush, index: number, x: number, y: number, size: number) {
  const cell = b.images.medals.width / 4
  b.c.drawImage(
    b.images.medals,
    (index % 4) * cell,
    Math.floor(index / 4) * cell,
    cell,
    cell,
    x - size / 2,
    y - size / 2,
    size,
    size,
  )
}
