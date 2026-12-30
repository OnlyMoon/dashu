import type { Game } from './model'
import type { Brush } from './draw'
import { categories, milestones } from './achievements'
import { court, control, script, panelHeading, sprite, jewel } from './dialogs'
import { enter, phase, easeOut, glint, motes } from './ui-motion'

type Hit = { x: number; y: number; w: number; h: number; action: () => void }
const purple = '#863f85'
function bar(b: Brush, x: number, y: number, w: number, h: number, f: number) {
  const c = b.c
  c.save()
  c.lineCap = 'round'
  c.lineWidth = h + 2
  c.strokeStyle = '#e0c09e'
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + w, y)
  c.stroke()
  c.lineWidth = h
  c.strokeStyle = '#fff4df'
  c.stroke()
  if (f > 0) {
    const g = c.createLinearGradient(x, 0, x + w, 0)
    g.addColorStop(0, '#713978')
    g.addColorStop(0.65, '#b775bf')
    g.addColorStop(1, '#eda5bc')
    c.strokeStyle = g
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + w * f, y)
    c.stroke()
  }
  c.restore()
}
export class Album {
  group = 0
  completed = false
  scroll = 0
  changed = 0
  max = 0
  pan(d: number) {
    this.scroll = Math.max(0, Math.min(this.max, this.scroll + d))
    return this.scroll > 0 && this.scroll < this.max
  }
  filter(group: number, completed: boolean) {
    this.group = group
    this.completed = completed
    this.scroll = 0
    this.changed = Date.now()
  }
  get listTop() {
    return 284
  }
  panelHeight(h: number) {
    return Math.min(h - 96, 774)
  }
  draw(b: Brush, game: Game, h: number, hits: Hit[], age: number, back: () => void, details: () => void) {
    const c = b.c,
      rows = game.achievements
    const n = rows.filter((a) => a.done).length,
      unlocked = n === rows.length
    const size = this.panelHeight(h)
    c.fillStyle = '#0b071caf'
    c.fillRect(0, 422 - h / 2, 390, h)
    c.save()
    enter(c, 195, 422, phase(age, 0, 330), 12, 0, 0.97)
    const top = panelHeading(b, '灵契仙录', size, back, hits)
    const hit = (x: number, y: number, w: number, height: number, action: () => void) =>
      hits.push({ x, y: y + top, w, h: height, action })
    c.translate(0, top)
    c.save()
    enter(c, 195, 140, phase(age, 40, 350), 8)
    const wash = c.createLinearGradient(47, 0, 343, 0)
    wash.addColorStop(0, '#b47bb500')
    wash.addColorStop(0.26, '#b47bb542')
    wash.addColorStop(0.66, '#e8c3ad44')
    wash.addColorStop(1, '#e8c3ad00')
    c.fillStyle = wash
    c.fillRect(47, 82, 296, 117)
    c.save()
    c.beginPath()
    c.rect(44, 54, 151, 145)
    c.clip()
    c.globalAlpha *= unlocked ? 1 : 0.79
    b.img('ziling', 118, 160, 140, 187)
    const fade = c.createLinearGradient(0, 175, 0, 199)
    fade.addColorStop(0, '#f8efe700')
    fade.addColorStop(1, '#f8efe7')
    c.fillStyle = fade
    c.fillRect(44, 175, 151, 24)
    c.restore()
    if (!unlocked) control(b, 'lock.png', 117, 178, 33)
    script(b, '九尾灵狐 · 紫绫', 260, 104, 18)
    script(b, unlocked ? '基础成就限定图鉴  ›' : '集齐24项基础成就解锁', 260, 129, 13, purple)
    script(b, '已解锁  ' + n + ' / ' + rows.length, 239, 158, 14)
    script(b, Math.floor((n / rows.length) * 100) + '%', 314, 158, 13, purple)
    bar(b, 194, 177, 133, 8, (easeOut(phase(age, 100, 680)) * n) / rows.length)
    glint(b, 260, 177, 136, phase(age, 245, 690))
    c.restore()
    if (unlocked) hit(195, 140, 296, 118, details)
    const elapsed = age === Infinity ? age : Math.min(age, Date.now() - this.changed)
    categories.forEach((label, i) => {
      const x = 79 + 58 * i,
        active = this.group === i
      c.save()
      if (active) enter(c, x, 222, phase(elapsed, 0, 225), 0, 0, 0.88)
      sprite(b, active ? 'primary.png' : 'secondary.png', x, 225, 58, 76)
      if (active) b.text(label, x, 222, 14, '#fff1be')
      else script(b, label, x, 222, 14)
      c.restore()
      hit(x, 222, 58, 40, () => this.filter(i, this.completed))
    })
    const category = this.group === 4 ? milestones(game.progress) : rows.filter((a) => !this.group || a.group === this.group)
    ;[false, true].forEach((done, i) => {
      const x = 123 + i * 144,
        active = this.completed === done
      const label = (done ? '已达成  ' : '进行中  ') + category.filter((a) => a.done === done).length
      script(b, active ? '◇  ' + label + '  ◇' : label, x, 261, 14, active ? purple : '#91635a')
      c.fillStyle = active ? '#a4639d' : '#c18a6f50'
      c.fillRect(x - 71, 277, 142, active ? 2 : 1)
      hit(x, 261, 144, 36, () => this.filter(this.group, done))
    })
    const list = category.filter((a) => a.done === this.completed)
    const height = size - this.listTop - 44
    const pitch = height / Math.max(4, Math.round(height / 66))
    this.max = Math.max(0, list.length * pitch - height)
    this.pan(0)
    c.save()
    c.beginPath()
    c.rect(43, this.listTop, 304, height)
    c.clip()
    if (!list.length)
      script(
        b,
        this.completed ? '还没有达成的成就' : '本栏成就已全部达成',
        195,
        this.listTop + height / 2,
        16,
        purple,
      )
    list.forEach((a, i) => {
      const y = this.listTop + (i + 0.5) * pitch - this.scroll
      if (y < this.listTop - pitch / 2 || y > this.listTop + height + pitch / 2) return
      c.save()
      enter(c, 195, y, phase(elapsed, Math.min(i, 6) * 42, 290), 8, 12, 0.99)
      c.fillStyle = '#d6917020'
      c.fillRect(51, y - pitch / 2 + 2, 288, pitch - 4)
      c.fillStyle = '#c18a6f42'
      c.fillRect(51, y + pitch / 2 - 3, 288, 1)
      if (a.icon === 0) b.img('book', 78, y, 40, 38)
      else jewel(b, [0, 2, 3, 4, 5, 6, 7, 1][a.icon] ?? a.icon, 78, y, 44)
      const multi = a.target > 1 && !a.done
      c.font = 'bold 16px "STKaiti","KaiTi","Noto Serif CJK SC",serif'
      c.fillStyle = '#683940'
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      c.fillText(a.name, 105, y - (multi ? 14 : 10))
      c.fillStyle = '#86534a'
      c.font = '13px sans-serif'
      c.fillText(a.desc, 105, y + (multi ? 4 : 11), a.done ? 164 : 185)
      if (a.done) {
        control(b, 'selected.png', 285, y, 25)
        script(b, '达成', 313, y, 13, purple)
      } else if (multi) {
        bar(b, 106, y + 18, 141, 5, (easeOut(phase(elapsed, 80, 470)) * a.value) / a.target)
        script(b, a.value + ' / ' + a.target, 295, y + 15, 12, purple, 70)
      } else control(b, 'lock.png', 312, y, 30)
      c.restore()
    })
    if (this.max > 1) {
      c.fillStyle = '#b5829c'
      c.fillRect(342, this.listTop + (this.scroll / this.max) * (height - 38), 2, 38)
    }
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
  b.text('基础成就限定图鉴   ·   灵契仙录 24 / 24', 195, 669, 14)
  b.text(reveal ? '轻触继续' : '轻触返回', 195, 719, 13)
}
