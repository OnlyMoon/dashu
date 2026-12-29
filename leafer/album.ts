import type { Game } from './model'
import type { Brush } from './draw'
import { categories } from './achievements'
import { court, control, script, silk } from './dialogs'
import { enter, phase, easeOut, glint, motes } from './ui-motion'

type Hit = { x: number; y: number; w: number; h: number; action: () => void }
const ink = '#643729',
  jade = '#276963',
  gold = '#c69355'
function plaque(
  b: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
  stroke = gold,
  r = 10,
) {
  const c = b.c
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = stroke
  c.lineWidth = 1
  c.stroke()
}
function glaze(b: Brush, y: number, h: number, green = false) {
  const g = b.c.createLinearGradient(0, y, 0, y + h)
  const colors = green ? ['#89c6ab', '#318780', '#20575c'] : ['#fffdf4', '#fff1df', '#f1d7bb']
  colors.forEach((color, i) => g.addColorStop(i / 2, color))
  return g
}
function bar(b: Brush, x: number, y: number, w: number, h: number, f: number) {
  plaque(b, x, y, w, h, '#d9bfa7', '#cb9c6c', h / 2)
  const fill = (w - 2) * f
  if (fill > 0)
    plaque(b, x + 1, y + 1, fill, h - 2, glaze(b, y, h, true), '#fff5cf', Math.min(fill, h - 2) / 2)
}
export class Album {
  group = 0
  completed = false
  scroll = 0
  changed = 0
  max = 0
  pan(d: number) {
    this.scroll = Math.max(0, Math.min(this.max, this.scroll + d))
  }
  filter(group: number, completed: boolean) {
    this.group = group
    this.completed = completed
    this.scroll = 0
    this.changed = Date.now()
  }
  draw(b: Brush, game: Game, h: number, hits: Hit[], age: number, back: () => void, details: () => void) {
    const c = b.c,
      rows = game.achievements,
      n = rows.filter((a) => a.done).length,
      unlocked = n === rows.length
    const top = 422 - h / 2
    const hit = (x: number, y: number, w: number, height: number, action: () => void) =>
      hits.push({ x, y: y + top, w, h: height, action })
    c.save()
    c.translate(0, top)
    c.save()
    enter(c, 195, h / 2, phase(age, 0, 370), 16, 0, 0.975)
    c.translate(0, h / 2 + 36 - 418)
    silk(b, h - 126)
    c.restore()
    court(b, 'back', 35, 45, 41)
    hit(35, 45, 64, 64, back)
    court(b, 'tag', 195, 44, 212, 66)
    script(b, '灵契仙录', 195, 44, 26, '#ffeca9')
    const t = easeOut(phase(age, 110, 720))
    c.save()
    enter(c, 195, 171, phase(age, 70, 380))
    plaque(b, 34, 105, 322, 137, glaze(b, 105, 137), gold, 17)
    c.clip()
    b.img('trialSky', 195, 154, 325, 515)
    const mist = c.createLinearGradient(34, 0, 356, 0)
    mist.addColorStop(0, '#28123f8c')
    mist.addColorStop(0.31, '#45326477')
    mist.addColorStop(0.54, '#fff3e2f5')
    mist.addColorStop(1, '#ffefd9')
    c.fillStyle = mist
    c.fillRect(34, 105, 322, 137)
    c.restore()
    c.save()
    enter(c, 195, 171, phase(age, 70, 380))
    c.beginPath()
    c.moveTo(34, 67)
    c.lineTo(355, 67)
    c.lineTo(355, 241)
    c.lineTo(51, 241)
    c.arcTo(34, 241, 34, 224, 17)
    c.closePath()
    c.clip()
    c.globalAlpha *= unlocked ? 1 : 0.78
    b.img('ziling', 110, 187, 172, 229)
    c.restore()
    c.save()
    enter(c, 195, 171, phase(age, 70, 380))
    if (!unlocked) control(b, 'lock.png', 111, 214, 35)
    script(b, '九尾灵狐 · 紫绫', 265, 129, 19, ink)
    script(b, unlocked ? '全成就限定图鉴  ›' : '全成就达成后解锁灵狐', 266, 155, 12, jade)
    script(b, '已解锁  ' + n + ' / ' + rows.length, 251, 188, 15, ink)
    script(b, Math.floor((n / rows.length) * 100) + '%', 326, 188, 13, jade)
    bar(b, 193, 206, 148, 11, (t * n) / rows.length)
    glint(b, 267, 209, 148, phase(age, 270, 700))
    c.restore()
    if (unlocked) hit(195, 171, 322, 139, details)
    categories.forEach((label, i) => {
      const x = 74 + 81 * i,
        active = this.group === i
      plaque(b, x - 38, 256, 76, 32, glaze(b, 256, 32, active), gold, 15)
      script(b, label, x, 272, 15, active ? '#fff7d6' : ink)
      hit(x, 272, 80, 40, () => this.filter(i, this.completed))
    })
    const category = rows.filter((a) => !this.group || a.group === this.group)
    ;[false, true].forEach((done, i) => {
      const x = 116 + i * 158,
        active = this.completed === done
      script(
        b,
        (done ? '已达成  ' : '进行中  ') + category.filter((a) => a.done === done).length,
        x,
        311,
        14,
        active ? jade : '#946954',
      )
      if (active) plaque(b, x - 41, 324, 82, 2, jade, jade, 1)
      hit(x, 311, 155, 38, () => this.filter(this.group, done))
    })
    const list = category.filter((a) => a.done === this.completed)
    const height = h - 396
    this.max = Math.max(0, list.length * 76 - height)
    this.pan(0)
    c.save()
    c.beginPath()
    c.rect(31, 335, 328, height)
    c.clip()
    const elapsed = age === Infinity ? age : Math.min(age, Date.now() - this.changed)
    if (!list.length)
      script(b, this.completed ? '还没有达成的成就' : '本栏成就已全部达成', 195, 335 + height / 2, 16, jade)
    list.forEach((a, i) => {
      const y = 373 + i * 76 - this.scroll
      if (y < 297 || y > 373 + height) return
      c.save()
      enter(c, 195, y, phase(elapsed, Math.min(i, 6) * 42, 290), 8, 12, 0.99)
      plaque(b, 35, y - 34, 316, 68, glaze(b, y - 34, 68), '#d6ad84', 12)
      plaque(b, 38, y - 31, 310, 62, '#fff8ed42', '#fffdf4', 10)
      const k = a.icon
      c.drawImage(
        b.images.medals,
        [7, 195, 383, 571][k % 4],
        [8, 196, 384, 572][Math.floor(k / 4)],
        188,
        188,
        44,
        y - 24,
        48,
        48,
      )
      const multi = a.target > 1 && !a.done
      c.font = 'bold 16px "Noto Serif CJK SC",serif'
      c.fillStyle = ink
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      c.fillText(a.name, 102, y - (multi ? 17 : 11))
      c.fillStyle = '#794e39'
      c.font = '12px sans-serif'
      c.fillText(a.desc, 102, y + (multi ? 2 : 12), 177)
      if (a.done) {
        c.translate(310, y)
        c.rotate(-0.21)
        plaque(b, -29, -13, 58, 26, '#eff0d780', '#6e9372', 12)
        script(b, '已达成', 0, 0, 13, jade)
      } else if (multi) {
        bar(b, 102, y + 15, 159, 7, (easeOut(phase(elapsed, 80, 470)) * a.value) / a.target)
        script(b, a.value + ' / ' + a.target, 302, y + 16, 12, jade, 71)
      } else control(b, 'lock.png', 313, y, 28)
      c.restore()
    })
    if (this.max)
      plaque(b, 355, 335 + (this.scroll / this.max) * (height - 42), 2, 42, '#cead83', '#cead83', 1)
    c.restore()
    c.restore()
  }
}

export function foxDetail(b: Brush, age: number, reveal: boolean) {
  const c = b.c
  const light = reveal ? phase(age, 200, 720) : 1
  c.save()
  enter(c, 195, 422, phase(age, 0, 400), 18, 0, 0.94)
  court(b, 'tag', 195, 154, 266, 77)
  script(b, reveal ? '图鉴已解锁' : '灵契仙录', 195, 154, 24, '#ffecb3')
  c.globalAlpha *= light
  b.img('gold_ring', 195, 399, 355)
  c.globalAlpha = (0.5 + 0.5 * light) * phase(age, 0, 150)
  b.img('ziling', 195, 409, 329, 439)
  c.restore()
  if (light < 1) {
    c.save()
    c.globalAlpha = 1 - light
    control(b, 'lock.png', 195, 463, 70 + light * 50)
    c.restore()
  }
  if (Number.isFinite(age)) {
    motes(b, age, 210, 415)
    glint(b, 195, 456, 330, phase(age, 235, 790))
  }
  court(b, 'tag', 195, 620, 310, 83)
  script(b, '九尾灵狐 · 紫绫', 195, 620, 22, '#ffeca9')
  b.text('全成就限定图鉴   ·   灵契仙录 24 / 24', 195, 669, 14)
  b.text(reveal ? '轻触继续' : '轻触返回', 195, 719, 13)
}
