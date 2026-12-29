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
  // Preserve the caps and corners of the original border images.
  panel(
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    left = 58,
    right = left,
    top = 0,
    scale = h / 102,
  ) {
    const im = this.images[key],
      sx = [0, left, im.width - right, im.width],
      sy = [0, top, im.height - top, im.height]
    const k = Math.min(scale, w / (left + right)),
      dx = [x, x + left * k, x + w - right * k, x + w],
      dy = [y, y + top * k, y + h - top * k, y + h]
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        if (dx[i + 1] > dx[i] && dy[j + 1] > dy[j])
          this.c.drawImage(
            im,
            sx[i],
            sy[j],
            sx[i + 1] - sx[i],
            sy[j + 1] - sy[j],
            dx[i],
            dy[j],
            dx[i + 1] - dx[i],
            dy[j + 1] - dy[j],
          )
      }
  }
  courtButton(x: number, y: number, w: number, h: number, primary = false, enabled = true) {
    this.c.save()
    if (!enabled) this.c.globalAlpha *= 0.42
    if (primary) {
      const height = h * 1.32
      this.panel('round', x - w * 0.55, y - height / 2, w * 1.1, height, 105, 105, 0, height / 156)
    } else {
      this.panel('board', x - w / 2, y - h / 2, w, h, 96, 96, 96, Math.min(0.34, h / 280))
    }
    this.c.restore()
  }
  // arcTo works on mini-game canvases that lack roundRect.
  private iconPath(x: number, y: number, size: number) {
    const c = this.c,
      half = size / 2,
      radius = size * 0.18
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
    this.img('red-book', x, y, 116, 120)
    this.text('高级兽决', x - 16, y - 40, 10)
    this.panel('pill', x + 9, y - 50, 29, 20)
    this.text(rules.bookCategoryLabels[s.category || ''] || '', x + 23, y - 40, 10)
    this.icon(s, x, y - 6, 40)
    this.text(s.name, x - (s.main ? 5 : 0), y + 28, 12, '#fff3ce', 'center', 81)
    if (s.main) this.text('主', x + Math.min(42, s.name.length * 6 + 2), y + 28, 9, '#ffcf65')
  }
  backdrop(height: number) {
    const c = this.c,
      h = (390 * 1402) / 1122,
      y = (height - h) * 0.77
    c.save()
    this.img('palace', 195, y + h / 2, 390, h)
    const mask = c.createLinearGradient(0, y, 0, y + h)
    for (const stop of [0, 0.23, 0.91, 1])
      mask.addColorStop(stop, stop === 0 || stop === 1 ? 'transparent' : '#000')
    c.globalCompositeOperation = 'destination-in'
    c.fillStyle = mask
    c.fillRect(0, 0, 390, height)
    c.globalCompositeOperation = 'destination-over'
    this.img('palace', 195, height / 2, (height * 1122) / 1402, height)
    c.restore()
  }
  board(game: Game) {
    const { run: r, stage: s } = game,
      classic = r.mode === 'classic',
      red = engine.redCount(r.pet)
    this.img('back', 40, 137, 36, 35)
    this.img('settings', 351, 144, 31)
    this.text((classic ? '经典' : '挑战') + '·第' + s.index + '关', 145, 129, 24, '#ffe098')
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
    this.panel('best', 20, 204, 176, 62, 198, 110, 0, 62 / 198)
    this.panel('current', 195, 206, 176, 59, 198, 110, 0, 62 / 198)
    for (const x of [85, 260]) {
      this.text(x === 85 ? '最佳用书' : '本局用书', x, 227, 11, '#fff6d9', 'left')
      this.text(x === 85 ? (game.best ?? '—') : r.usedBooks, x, 243, 18, '#ffe3a1', 'left')
    }
    this.panel('pill', 27, 280, 335, 32)
    this.img('bolt', 36, 296, 25, 34)
    this.text(classic && s.n === 4 ? '四红进度' : '全红进度', 75, 290, 10)
    this.text(red + '/' + s.n, 339, 297, 13)
    this.panel('pill', 52, 298, 255, 8)
    if (red) this.panel('energy', 47, 292, (255 * red) / s.n + 10, 19, 42, 42, 0, 19 / 76)
    this.img('platform', 68, 486, 139, 120)
    this.panel('pill', 29, 354, 78, 26)
    this.text(rules.bookCategoryLabels[r.attackType] + '流', 68, 367, 10)
    this.avatar(game.spirit, 68, 430, 96)
    this.text(names[game.spirit] + ' ›', 68, 490, 12)
    this.text(s.n + ' 技能', 68, 506, 11)
    this.panel('round', 16, 602, 86, 26, 105, 105, 0, 26 / 156)
    this.text('第 ' + (r.usedBooks + 1) + ' 轮', 59, 615, 10)
    this.courtButton(328, 615, 94, 26, true)
    this.text('换一批', 328, 615, 11)
    r.cards.forEach((s, i) => this.card(s, 74 + i * 121, 692))
  }
  skillPanel(game: Game) {
    const { run: r, stage: s } = game,
      classic = r.mode === 'classic'
    this.panel('board', 131, 337, 247, 255, 96, 96, 96, 39 / 96)
    this.panel('pill', 152, 358, 59, 20)
    this.img('book', 165, 368, 13, 10)
    this.text('打书台', 189, 369, 10, '#ffe2a3')
    this.text(
      classic ? '4×4 技能格' : '保留特殊 ' + r.pet.filter((s) => s.tier === 'sp').length + '/' + s.specials,
      330,
      369,
      10,
    )
  }
  slots() {
    for (let i = 0; i < 16; i++) {
      const p = cell(i)
      this.img('slot', p.x, p.y, 51, 47)
    }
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
  avatar(role: Spirit, x: number, y: number, size: number, round = true) {
    const c = this.c
    c.save()
    if (round) {
      c.beginPath()
      c.arc(x, y, size / 2, 0, Math.PI * 2)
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
  }
}
