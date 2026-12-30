import { enter, phase } from './ui-motion'
import { court, jewel } from './dialogs'
import { sprite, script, control, silkButton, silk } from './dialogs'
import { Brush, clamp } from './draw'
import { Game, evaluate, GoalRow, stages } from './model'

type Hit = { x: number; y: number; w: number; h: number; action: () => void }
type Button = (label: string, x: number, y: number, w: number, action?: () => void, primary?: boolean) => void
const route = [105, 184, 286, 244, 132, 72, 187, 304, 232, 118]
const ink = '#683940'
function stars(b: Brush, x: number, y: number, n: number, size: number, t = 1) {
  for (let i = 0; i < 3; i++) {
    const lit = i < n && t > i * 0.24
    b.c.save()
    if (!lit) b.c.globalAlpha *= 0.19
    b.c.shadowColor = '#7a3616'
    b.c.shadowBlur = lit ? 4 : 1
    const sx = x + (i - 1) * size,
      sy = y + (i === 1 ? 0 : 3)
    if (lit && t < 1) {
      const u = phase(t, i * 0.24, 0.44)
      enter(b.c, sx, sy, u, -13, 0, 0.5)
      b.c.save()
      b.c.globalCompositeOperation = 'lighter'
      b.c.globalAlpha *= Math.sin(Math.PI * u)
      b.img('impact_flash', sx, sy, size * 2.3)
      b.c.restore()
    }
    sprite(b, 'star.png', sx, sy, size * 1.14)
    b.c.restore()
  }
}

export class TrialMap {
  page = -1
  scroll = 0
  selected = 1
  private max(height: number) {
    return Math.max(0, 1200 - height)
  }
  pan(delta: number, height: number) {
    this.scroll = Math.max(0, Math.min(this.max(height), this.scroll + delta))
  }
  enter(index: number, height: number, restore = false) {
    const page = Math.floor((index - 1) / 10)
    if (restore && this.page === page) return
    this.page = page
    this.scroll = 1080 - ((index - 1) % 10) * 100 - height * 0.51
    this.pan(0, height)
  }
  draw(
    b: Brush,
    game: Game,
    height: number,
    pulse: number,
    buttons: Hit[],
    select: (n: number) => void,
    home: () => void,
  ) {
    const c = b.c,
      top = (844 - height) / 2,
      unlocked = game.unlocked('challenge')
    const chapter = stages.challengeChapters[this.page]
    this.pan(0, height)
    c.save()
    c.translate(0, top)
    const sky = b.images.trialSky
    const width = Math.max(390, (height * sky.width) / sky.height)
    c.drawImage(sky, 0, 0, width, (width * sky.height) / sky.width)
    const tint = c.createLinearGradient(0, 0, 0, height)
    tint.addColorStop(0, '#1d0c42ba')
    tint.addColorStop(0.17, '#35194500')
    tint.addColorStop(0.78, '#41205112')
    tint.addColorStop(1, '#3015437d')
    c.fillStyle = tint
    c.fillRect(0, 0, 390, height)
    c.save()
    c.beginPath()
    c.rect(0, 99, 390, height - 161)
    c.clip()
    const ys = route.map((_, i) => 1080 - i * 100 - this.scroll)
    // Narrow the path near the spirit so scrolling never covers her face.
    const xs = route.map((x, i) => x + (190 - x * 0.56) * clamp((height * 0.53 - ys[i]) / 120))
    let total = 0
    for (let i = 1; i < 10; i++) {
      const lit = chapter.firstIndex + i <= unlocked
      c.beginPath()
      c.moveTo(xs[i - 1], ys[i - 1])
      c.bezierCurveTo(xs[i - 1], ys[i] + 42, xs[i], ys[i] + 64, xs[i], ys[i])
      c.strokeStyle = lit ? '#fff5c5' : '#ffe6edb5'
      c.lineWidth = lit ? 3 : 2
      c.shadowColor = lit ? '#ffad31' : '#efa1f8'
      c.shadowBlur = 8
      c.stroke()
    }
    c.shadowBlur = 0
    xs.forEach((x, i) => {
      const y = ys[i],
        n = chapter.firstIndex + i,
        clear = game.progress.challenge[n]
      total += clear?.stars || 0
      if (y < 40 || y > height) return
      const locked = n > unlocked,
        current = !clear && !locked
      const size = current ? 118 : locked ? 79 : 94
      if (current) {
        c.save()
        c.globalAlpha = 0.65 + 0.28 * pulse
        b.img('impact_flash', x, y, 190, 124)
        b.img('gold_dust', x, y, 170, 110)
        c.restore()
      }
      sprite(
        b,
        locked ? 'locked.png' : current ? 'active.png' : 'cleared.png',
        x,
        y,
        size * 1.12,
        size * 0.95,
      )
      script(b, n, x, y - 4, current ? 31 : 24, locked ? '#5f5069' : '#702f2e', size * 0.62)
      if (locked) {
        control(b, 'lock.png', x, y + 18, 25)
        return
      }
      stars(b, x, y + size * 0.21, clear?.stars || 0, current ? 26 : 22)
      if (y >= 99 && y <= height - 62) buttons.push({ x, y: y + top, w: 107, h: 82, action: () => select(n) })
    })
    c.restore()
    court(b, 'back', 34, 38, 36)
    buttons.push({ x: 34, y: 38 + top, w: 56, h: 50, action: home })
    c.save()
    c.shadowColor = '#531833'
    c.shadowBlur = 7
    script(b, '灵 境 试 炼', 180, 38, 32, '#ffecb7')
    c.restore()
    court(b, 'tag', 337, 37, 96, 36)
    sprite(b, 'star.png', 310, 36, 24)
    b.text(total + '/30', 347, 37, 15, '#fff1c7')
    sprite(b, 'secondary.png', 192, 81, 210, 99)
    script(b, '第 ' + (this.page + 1) + ' 大关 · ' + chapter.n + ' 技能', 192, 78, 15)
    const change = (step: number) => {
      const dest = stages.challengeChapters[this.page + step]
      if (!dest || dest.firstIndex > unlocked) return
      const x = 195 + step * 115
      silkButton(b, step < 0 ? '上一章' : '下一章', x, height - 34, 99, true)
      buttons.push({
        x,
        y: height - 32 + top,
        w: 90,
        h: 46,
        action: () => this.enter(Math.min(dest.lastIndex, unlocked), height),
      })
    }
    change(-1)
    change(1)
    sprite(b, 'primary.png', 195, height - 30, 144, 99)
    b.text('第 ' + (this.page + 1) + ' / ' + stages.challengeChapters.length + ' 章', 195, height - 32, 13, '#fff', 'center', 109)
    c.restore()
  }
}

function row(b: Brush, r: GoalRow, y: number, preview: boolean, mark = true) {
  const label = r.type === 'noBlue' ? (preview ? '无蓝书' : '剩余蓝书') : r.label
  const value = preview
    ? r.type === 'maxBooksUsed'
      ? r.target + ' 本'
      : r.type === 'noBlue' || r.type === 'hasSkills'
        ? ''
        : '≥ ' + r.target
    : r.actual + (r.type === 'noBlue' ? ' 个' : ' / ' + r.target)
  b.c.fillStyle = '#cc946b1b'
  b.c.fillRect(55, y - 16, 280, 33)
  if (r.type === 'preserveSpecials') control(b, 'seal.png', 76, y, 25)
  else if (r.type === 'preserveInitialCore') control(b, 'selected.png', 76, y, 23)
  else if (r.type === 'maxBooksUsed') b.img('book', 76, y, 22, 21)
  else court(b, 'book', 76, y, 22, 21)
  script(b, label, 158, y, 16, ink, 133)
  script(b, value, preview ? 297 : 276, y, 16, '#8e443c')
  if (!preview && mark && r.label !== '本关用书上限') {
    if (r.done) control(b, 'selected.png', 313, y, 23)
    else script(b, '−', 313, y, 19, '#b44851')
  }
}

export function trialPanel(
  b: Brush,
  game: Game,
  index: number,
  kind: 'preview' | 'details' | 'failure',
  button: Button,
  close: () => void,
  start: () => void,
) {
  const stage = stages.challenge[index - 1],
    preview = kind === 'preview',
    failed = kind === 'failure'
  const v = preview ? evaluate(stage) : game.trial!
  const h = (failed ? 337 : 315) + 36 * (v.required.length + v.optional.length + Number(!!v.limit)),
    top = 422 - h / 2
  silk(b, h)
  const title =
    '第 ' +
    index +
    ' 关 · ' +
    (!preview && game.run.legacy ? '原规则试炼' : stage.name || stage.n + ' 技能试炼')
  script(b, failed ? '挑战失败' : title, 195, top + 47, 24, ink)
  if (failed) {
    script(b, title, 195, top + 80, 16)
    script(b, v.reason, 195, top + 108, 16, '#b04b41')
  } else {
    button('×', 340, top + 24, 44, close)
    if (preview) {
      script(b, '历史最佳', 195, top + 76, 13)
      stars(b, 195, top + 105, game.progress.challenge[index]?.stars || 0, 34)
    } else script(b, '本局用书 ' + game.run.usedBooks + ' 本', 195, top + 94, 15)
  }
  let y = top + 147
  const group = (label: string, rows: GoalRow[]) => {
    if (!rows.length) return
    b.c.fillStyle = '#bf8a607a'
    for (const x of [55, 284]) b.c.fillRect(x, y, 51, 1)
    script(b, '◇  ' + label + '  ◇', 195, y, 16, ink, 177)
    for (const r of rows) row(b, r, (y += 36), preview)
    y += 36
  }
  group('必达条件', v.required)
  group(v.custom ? '附加条件 · 每项一星' : '附加条件 · 两星', v.optional)
  if (v.limit) row(b, { ...v.limit, label: '本关用书上限' }, y, preview)
  if (failed) {
    script(b, '本局用书 ' + game.run.usedBooks + ' 本', 195, top + h - 99, 14)
    button('返回地图', 118, top + h - 56, 138, close)
    button('重新挑战', 271, top + h - 56, 138, start, true)
  } else button(preview ? '开始挑战' : '继续挑战', 195, top + h - 60, 218, preview ? start : close, true)
}

export function trialStars(b: Brush, earned: number, t = 1) {
  const c = b.c
  c.save()
  for (const side of [-1, 1]) {
    c.save()
    c.translate(195, 543)
    c.scale(side, 1)
    const line = c.createLinearGradient(88, 0, 155, 0)
    line.addColorStop(0, '#f7cc89')
    line.addColorStop(1, '#f7cc8900')
    c.fillStyle = line
    c.fillRect(88, 0, 67, 1)
    c.translate(89, 0)
    c.rotate(Math.PI / 4)
    c.fillStyle = '#ffde99'
    c.fillRect(-2.5, -2.5, 5, 5)
    c.restore()
  }
  for (let i = 0; i < 3; i++) {
    const x = 195 + (i - 1) * 51,
      y = i === 1 ? 536 : 543,
      size = i === 1 ? 55 : 48
    const progress = i < earned ? phase(t, i * 0.24, 0.44) : 0
    c.save()
    c.shadowColor = '#17081d'
    c.shadowBlur = 5
    if (progress < 1) jewel(b, 0, x, y, size)
    if (progress > 0) {
      enter(c, x, y, progress, -13, 0, 0.5)
      c.shadowColor = '#ff9d33'
      c.shadowBlur = 8
      jewel(b, 1, x, y, size)
      if (progress < 1) {
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha *= Math.sin(Math.PI * progress)
        b.img('impact_flash', x, y, size * 2.3)
      }
    }
    c.restore()
  }
  c.restore()
}

export function trialScores(b: Brush, game: Game, t: number, drawStars: boolean, height: number) {
  const compact = 1 - clamp((height - 680) / 164)
  const v = game.trial!,
    best = game.progress.challenge[game.run.stageIndex]
  if (drawStars) trialStars(b, v.stars, t)
  const rows = [...v.required, ...v.optional]
  if (v.limit) rows.push({ ...v.limit, label: '本关上限' })
  rows.forEach((r, i) => {
    const x = i % 2 ? 212 : 33,
      y = 577 - 3 * compact + Math.floor(i / 2) * (24 - 3 * compact)
    const optional = i >= v.required.length && i < v.required.length + v.optional.length
    b.text(
      (optional ? '★ ' : '') + (r.type === 'noBlue' ? '剩余蓝书' : r.label),
      x,
      y,
      12,
      optional ? '#ffd493' : '#fff',
      'left',
      91,
    )
    b.text(r.actual + '/' + r.target, x + 102, y, 12)
    b.c.save()
    enter(b.c, x + 137, y, phase(t, 0.09 * i, 0.38), 0, 0, 0.35)
    b.text(r.done ? '✓' : '−', x + 137, y, 15, r.done ? '#baf5a0' : '#ffb698')
    b.c.restore()
  })
  b.text(
    '本局 ' +
      game.run.usedBooks +
      ' 本   ·   最高 ' +
      best?.stars +
      ' 星   ·   最少 ' +
      best?.bestBooks +
      ' 本',
    195,
    651 - 13 * compact,
    14,
    '#ffe7ab',
  )
}
