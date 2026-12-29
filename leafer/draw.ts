import { enter, phase } from './ui-motion'
import { court, script, ornament } from './dialogs'
import { data, engine, Game, names, roles, Spirit, rules, Skill } from './model'

export const cell = (i: number) => ({ x: 172.5 + (i % 4) * 54.8, y: 406 + Math.floor(i / 4) * 47.8 })
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (t: number) => Math.max(0, Math.min(1, t))
export class Brush {
  constructor(
    public c: CanvasRenderingContext2D,
    public images: Record<string, HTMLImageElement>,
  ) {}
  img(key: string, x: number, y: number, w: number, h = w) {
    this.c.drawImage(this.images[key], x - w / 2, y - h / 2, w, h)
  }
  text(
    value: unknown,
    x: number,
    y: number,
    size = 12,
    color = '#fff3d3',
    align: CanvasTextAlign = 'center',
    max = 360,
  ) {
    const c = this.c
    c.save()
    c.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif'
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.shadowColor = '#260818'
    c.shadowBlur = 3
    c.shadowOffsetY = 1
    c.fillText(String(value), x, y, max)
    c.restore()
  }
  // arcTo works on mini-game canvases that lack roundRect.
  private iconPath(x: number, y: number, size: number, radius = size * 0.18) {
    const c = this.c,
      half = size / 2
    const l = x - half,
      r = x + half,
      t = y - half,
      b = y + half
    c.beginPath()
    c.moveTo(l + radius, t)
    c.arcTo(r, t, r, b, radius)
    c.arcTo(r, b, l, b, radius)
    c.arcTo(l, b, l, t, radius)
    c.arcTo(l, t, r, t, radius)
    c.closePath()
  }
  icon(s: Skill, x: number, y: number, w = 41) {
    if (w <= 0) return
    const { padding, columns, tile, gap } = data.iconAtlas
    // Skip the uneven outer rim without changing the atlas stride.
    const c = this.c,
      inset = 2
    c.save()
    this.iconPath(x, y, w)
    c.clip()
    c.imageSmoothingEnabled = true
    c.drawImage(
      this.images.atlas,
      padding + (s.icon % columns) * (tile + gap) + inset,
      padding + Math.floor(s.icon / columns) * (tile + gap) + inset,
      tile - 2 * inset,
      tile - 2 * inset,
      x - w / 2,
      y - w / 2,
      w,
      w,
    )
    c.restore()
    if (s.tier === 'sp') this.text('特', x + 13, y - 12, 10, '#ffe272')
  }
  card(s: Skill, x: number, y: number) {
    court(this, 'book', x, y, 109, 111)
    this.text('高级兽诀 · ' + (rules.bookCategoryLabels[s.category || ''] || ''), x + 4, y - 34, 10)
    this.icon(s, x, y - 6, 40)
    this.text(s.name, x - (s.main ? 5 : 0), y + 28, 12, '#fff3ce', 'center', 81)
    if (s.main) this.text('主', x + Math.min(42, s.name.length * 6 + 2), y + 28, 9, '#ffcf65')
  }
  backdrop(height: number) {
    const h = Math.max(height, 585) + 55
    this.img('palace', 195, height - h / 2, h / 1.5, h)
    this.c.fillStyle = '#1b10462b'
    this.c.fillRect(0, 0, 390, height)
  }
  board(game: Game) {
    const { run: r, stage: s } = game,
      classic = r.mode === 'classic'
    court(this, 'back', 40, 137, 35)
    court(this, 'gear', 351, 144, 35)
    script(this, (classic ? '经典' : '挑战') + '·第' + s.index + '关', 145, 129, 24, '#ffe098')
    const opening = s.coreHigh ? s.coreHigh + ' 红 ' + (s.n - s.coreHigh) + ' 蓝起手' : '全蓝起手'
    this.text(
      classic
        ? s.n + ' 技能 · ' + opening
        : '第 ' + s.chapter + ' 大关 · ' + s.n + ' 技能 · 特殊×' + s.specials,
      145,
      154,
      11,
      '#fff',
    )
    court(this, 'pedestal', 68, 491, 132, 102)
    court(this, 'tag', 68, 498, 119, 48)
    court(this, 'tag', 68, 367, 88, 32)
    this.text(rules.bookCategoryLabels[r.attackType] + '流', 68, 367, 10)
    this.avatar(game.spirit, 68, 430, 96)
    this.text(names[game.spirit] + ' ›', 68, 490, 12)
    this.text(s.n + ' 技能', 68, 506, 11)
    court(this, 'tag', 59, 615, 92, 33)
    this.text('第 ' + (r.usedBooks + 1) + ' 轮', 59, 615, 10)
    court(this, 'tag', 328, 615, 99, 35)
    this.text('换一批', 328, 615, 11)
  }
  hand(game: Game, dealAge: number) {
    game.run.cards.forEach((s, i) => {
      const x = 74 + i * 121
      this.c.save()
      enter(this.c, x, 692, phase(dealAge, i * 46, 245), 15, 0, 0.91)
      this.card(s, x, 692)
      this.c.restore()
    })
  }
  counters(game: Game, age: number, previous: number, intro: boolean) {
    const r = game.run,
      s = game.stage,
      trial = game.trial,
      c = this.c
    const total = trial?.meter.total ?? s.n,
      red = trial?.meter.value ?? engine.redCount(r.pet)
    c.save()
    if (intro) enter(c, 195, 235, phase(age, 0, 320), -12)
    court(this, 'best', 108, 235, 172, 59)
    court(this, 'current', 283, 235, 172, 59)
    for (const x of [78, 253]) {
      this.text(x === 78 ? '最佳用书' : '本局用书', x, 236, 13, '#fff6d9', 'left')
      c.save()
      if (!intro && x === 253) {
        const k = 1 + 0.29 * Math.sin(Math.PI * phase(age, 0, 310))
        c.translate(x + 76, 236)
        c.scale(k, k)
        c.translate(-x - 76, -236)
      }
      this.text(x === 78 ? (game.best ?? '—') : r.usedBooks, x + 76, 236, 18, '#ffe3a1', 'center', 38)
      c.restore()
    }
    court(this, 'tag', 195, 296, 360, 51)
    this.text(trial?.meter.label ?? (s.n === 4 ? '四红进度' : '全红进度'), 78, 296, 12)
    this.text(red + '/' + total, 321, 296, 13)
    const size = Math.min(17, 185 / total - 2)
    const pitch = Math.min(size + 7, 185 / total)
    c.save()
    const gem = c.createLinearGradient(0, 296 - size / 2, 0, 296 + size / 2)
    gem.addColorStop(0, '#fff6cf')
    gem.addColorStop(0.45, '#ffcf6b')
    gem.addColorStop(1, '#e77a28')
    c.lineWidth = 1
    for (let i = 0; i < total; i++) {
      const x = 201 + (i - (total - 1) / 2) * pitch
      const changed = i >= Math.min(previous, red) && i < Math.max(previous, red)
      const pulse = changed ? Math.sin(Math.PI * phase(age, 75, 350)) : 0
      if (pulse) {
        c.save()
        c.globalAlpha *= pulse * 0.85
        this.img('impact_flash', x, 296, 42, 45)
        c.restore()
      }
      this.iconPath(x, 296, size * (1 + 0.22 * pulse))
      c.fillStyle = i < red ? gem : '#261733'
      c.strokeStyle = i < red ? '#fff0b3' : '#b48887'
      c.fill()
      c.stroke()
      if (i < red) ornament(this, 'sparkles.png', x, 296, size)
    }
    c.restore()

    c.restore()
  }
  skillPanel(game: Game) {
    const { run: r, stage: s } = game,
      classic = r.mode === 'classic'
    // Sample only the plain lacquer. Keep ornamentation outside the skill grid.
    const c = this.c
    c.save()
    this.iconPath(256, 464, 233, 14)
    c.clip()
    court(this, 'lacquer', 256, 464, 234)
    c.strokeStyle = '#dbb58c'
    c.lineWidth = 2.5
    c.stroke()
    c.fillStyle = '#e0c29742'
    c.fillRect(154, 381, 204, 1)
    c.restore()

    this.text('打书台', 192, 369, 10, '#ffe2a3')
    if (classic) this.text('4×4 技能格', 310, 369, 10)
    else {
      const v = game.trial!
      const short: Record<string, string> = {
        highCount: '红',
        noBlue: '蓝',
        hasSkills: '指定',
        preserveSpecials: '特',
        preserveInitialCore: '核',
        maxBooksUsed: '用',
      }
      const parts = (v.custom ? v.required : v.required.concat(v.optional)).map((row) =>
        row.type === 'noBlue' ? '余蓝' + row.actual : short[row.type] + row.actual + '/' + row.target,
      )
      if (v.limit) parts.push('余' + (v.limit.target - r.usedBooks) + '本')
      this.text(parts.join(' · ') + ' ›', 278, 369, 11, '#ffdf92', 'center', 143)
    }
  }
  slots() {
    const c = this.c
    c.save()
    c.fillStyle = '#1e132fba'
    c.strokeStyle = '#ab89aa75'
    c.lineWidth = 1
    for (let i = 0; i < 16; i++) {
      const p = cell(i)
      this.iconPath(p.x, p.y, 42)
      c.fill()
      c.stroke()
    }
    c.restore()
  }
  hints(game: Game, t: number) {
    const { pet, cards } = game.run
    const gaps = cards.map((s) => pet.filter((p) => engine.rankOf(p.name) < engine.rankOf(s.name)).length)
    const c = this.c
    gaps.forEach((n, i) => {
      const same = gaps.filter((v) => v === n).length,
        idx = gaps.slice(0, i).filter((v) => v === n).length
      const end = n > 0 && n % 4 === 0,
        p = cell(end ? n - 1 : n),
        x = p.x + (end ? 27.4 : -27.4),
        y = p.y + (idx - (same - 1) / 2) * 13
      c.save()
      c.translate(x, y)
      const k = clamp((t - i * 90) / 180)
      c.scale(k, k)
      // 54.8 pitch minus 41 icon width leaves a 13.8-unit gap.
      this.iconPath(0, 0, 12.5)
      c.fillStyle = '#ffcf6a'
      c.fill()
      this.icon(cards[i], 0, 0, 11)
      c.restore()
    })
  }
  avatar(role: Spirit, x: number, y: number, size: number, framed = true, selected = false) {
    const c = this.c
    c.save()
    if (framed) {
      this.iconPath(x, y, size * 0.96)
      c.clip()
      c.fillStyle = '#2a1943'
      c.fillRect(x - size / 2, y - size / 2, size, size)
    }
    c.drawImage(
      this.images.avatars,
      roles.indexOf(role) * 256,
      0,
      256,
      256,
      x - size / 2,
      y - size / 2,
      size,
      size,
    )
    c.restore()
    if (framed) ornament(this, selected ? 'chosen.png' : 'portrait.png', x, y - size * 0.012, size * 1.28)
  }
}
