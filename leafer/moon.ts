import { enter, phase, motes, glint } from './ui-motion'
import { court } from './dialogs'
import type { Brush } from './draw'
import { Game, stages, names, classes, roles } from './model'
import { spirit } from './spirits'
import { portrait } from './victory-layers'
import { shadePortrait } from './victory'

const types = ['全部', '攻击型', '法术型', '肉盾型']
const pets = [
  ...roles.map((role) => ({ name: names[role], type: classes[role] })),
  { name: '紫绫', type: 2 },
  { name: '玄甲龟灵', type: 3 },
  { name: '白泽神兽', type: 3 },
  { name: '朱雀', type: 1 },
]
const gold = '#ffe4a2'
type Hit = { x: number; y: number; w: number; h: number; action: () => void }
type Go = (target: 'album' | 'ziling' | 'home' | 'codex' | 'settings' | 'classic' | 'challenge') => void

export class MoonMenu {
  selected = 0
  filter = 0
  notice = ''
  constructor(
    private go: Go,
    private refresh: () => void,
  ) {}
  private choose(index: number) {
    this.selected = index
    this.notice = ''
    this.refresh()
  }
  stage(
    b: Brush,
    gallery: boolean,
    height: number,
    elapsed = 0,
    layer: 'sky' | 'pet' | 'both' = 'both',
    changeAge = Infinity,
  ) {
    const ms = gallery ? 0 : elapsed % 4800
    const c = b.c
    const role = roles[this.selected]
    const left = gallery ? (390 * 376) / 960 : 0
    const width = 390 - left
    const zoom = gallery ? Math.min(width / 350, height / 600) : Math.min(1.16, height / 740)
    const ground = gallery ? height * 0.49 + zoom * 162 : height * 0.557
    c.save()
    c.translate(0, (844 - height) / 2)
    if (layer !== 'pet') {
      c.fillStyle = '#160e30'
      c.fillRect(0, 0, 390, height)
      const skyHeight = Math.max(height, width * 1.5)
      b.img('palace', left + width / 2 + (gallery ? 55 : 0), skyHeight / 2, skyHeight / 1.5, skyHeight)
      const shade = c.createLinearGradient(0, 0, 0, height)
      shade.addColorStop(0, '#150d3099')
      shade.addColorStop(0.32, '#150d3000')
      shade.addColorStop(0.65, '#150d3044')
      shade.addColorStop(1, '#100a2380')
      c.fillStyle = shade
      c.fillRect(0, 0, 390, height)
    }
    if (layer === 'sky') {
      c.restore()
      return
    }
    c.beginPath()
    c.rect(left, 0, width, height)
    c.clip()
    if (layer === 'pet') {
      motes(b, elapsed, 42, height * 0.64)
      enter(c, 195, ground, phase(changeAge, 0, 360), 10, 16, 0.985)
    }
    c.translate(left + width / 2, ground)
    c.scale(zoom, zoom)
    c.translate(-195, -483)
    if (role === 'cat') {
      portrait(b, ms)
      shadePortrait(c)
      // The settlement scene ends in solid ink at y=625. Feather it into the
      // sky below the book when there is no score panel over the edge.
      const fade = c.createLinearGradient(0, 625, 0, 731)
      fade.addColorStop(0, '#100a23')
      fade.addColorStop(1, '#100a2300')
      c.fillStyle = fade
      c.fillRect(0, 625, 390, 106)
    } else spirit(b, role, ms)
    c.restore()
  }
  draw(
    b: Brush,
    game: Game,
    gallery: boolean,
    height: number,
    buttons: Hit[],
    age = Infinity,
    changeAge = Infinity,
  ) {
    const c = b.c
    const unit = 390 / (gallery ? 960 : 592),
      H = height / unit,
      s = H / 1280
    c.save()
    c.translate(0, (844 - height) / 2)
    c.scale(unit, unit)
    const hit = (x: number, y: number, w: number, h: number, action: () => void) => {
      buttons.push({ x: x * unit, y: y * unit + (844 - height) / 2, w: w * unit, h: h * unit, action })
    }
    function text(
      str: string,
      x: number,
      y: number,
      size: number,
      color = '#fff0de',
      max = 960,
      display = false,
    ) {
      c.save()
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = display
        ? 'bold ' + size + 'px "STKaiti","KaiTi","Noto Serif CJK SC",serif'
        : '500 ' + size + 'px "Microsoft YaHei",sans-serif'
      c.fillStyle = color
      if (color !== '#46263d' && color !== '#46233a') {
        c.shadowColor = '#210d30'
        c.shadowBlur = 4
        c.shadowOffsetY = 1
      }
      c.fillText(str, x, y, max)
      c.restore()
    }
    function sprite(
      key: 'ornaments' | 'cards',
      u: number,
      v: number,
      w: number,
      h: number,
      x: number,
      y: number,
      dw: number,
      dh: number,
    ) {
      const img = b.images[key],
        k = img.width / (key === 'cards' ? 1448 : 1254)
      c.drawImage(img, u * k, v * k, w * k, h * k, x - dw / 2, y - dh / 2, dw, dh)
    }
    function box(x: number, y: number, w: number, h: number, r: number, fill: string, line = '', stroke = 1) {
      c.beginPath()
      c.moveTo(x + r, y)
      c.arcTo(x + w, y, x + w, y + h, r)
      c.arcTo(x + w, y + h, x, y + h, r)
      c.arcTo(x, y + h, x, y, r)
      c.arcTo(x, y, x + w, y, r)
      c.closePath()
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      if (line) {
        c.strokeStyle = line
        c.lineWidth = stroke
        c.stroke()
      }
    }
    function dot(x: number, y: number, r: number, color: string) {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * Math.PI)
      c.fillStyle = color
      c.fill()
    }
    function arrow(x: number, y: number, dir: number, k = 1) {
      c.save()
      c.translate(x, y)
      c.scale(dir * k, k)
      c.shadowColor = '#ff903a'
      c.shadowBlur = 8
      c.strokeStyle = gold
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(-7, -15)
      c.lineTo(8, 0)
      c.lineTo(-7, 15)
      c.stroke()
      c.translate(-9, 0)
      c.rotate(Math.PI / 4)
      c.fillStyle = gold
      c.fillRect(-3, -3, 6, 6)
      c.restore()
    }
    const pet = pets[this.selected]
    const available = roles
      .map((_, i) => i)
      .filter((i) => !gallery || !this.filter || pets[i].type === this.filter)
    const cycle = (dir: number) =>
      this.choose(available[(available.indexOf(this.selected) + dir + available.length) % available.length])
    const notice = (msg: string) => {
      this.notice = msg
      this.refresh()
    }
    function emblem(kind: number, x: number, y: number, size: number, opacity = 1) {
      c.save()
      c.globalAlpha *= opacity
      c.drawImage(b.images.classes, 120 * (kind - 1), 0, 120, 120, x - size / 2, y - size / 2, size, size)
      c.restore()
    }
    function badge(x: number, y: number, w: number, h: number, kind: number) {
      box(x - w / 2, y - h / 2, w, h, h / 2, '#802f36df', '#e9ae70', 1.5)
      for (const sign of [-1, 1]) {
        c.save()
        c.translate(x + (sign * w) / 2, y)
        c.rotate(Math.PI / 4)
        c.fillStyle = '#eac47f'
        c.fillRect(-3, -3, 6, 6)
        c.restore()
      }
      if (gallery) emblem(kind, x - 35, y, 24)
      text(types[kind], x + (gallery ? 12 : 0), y, h * 0.65, '#ffe9c4', w - (gallery ? 42 : 10))
    }
    if (!gallery) {
      const fade = c.createLinearGradient(0, 650 * s, 0, H)
      fade.addColorStop(0, '#150e2800')
      fade.addColorStop(0.2, '#150e2855')
      fade.addColorStop(0.42, '#130b2866')
      fade.addColorStop(1, '#160d2844')
      c.fillStyle = fade
      c.fillRect(0, 650 * s, 592, H)
      court(b, 'gear', 545, 110 * s, 55)
      hit(545, 110 * s, 76, 76, () => this.go('settings'))
      ;['图鉴', '成就', '仙途', '任务'].forEach((label, i) => {
        const x = i < 2 ? 63 : 535,
          y = (252 + (i % 2) * 106) * s
        c.save()
        enter(c, x, y, phase(age, 65 + (i % 2) * 75, 380), 0, i < 2 ? -32 : 32, 0.82)
        sprite('ornaments', 39 + 295 * i, 642, 290, 295, x, y, 79, 92)
        text(label, x, y + 27, 18, gold)
        if (i !== 1) {
          dot(x + 30, y - 35, 8, gold)
          dot(x + 30, y - 35, 7, '#ef5344')
        }
        c.restore()
        hit(x, y, 89, 96, () => {
          if (i === 0) {
            this.filter = 0
            this.go('codex')
          } else if (i === 1) this.go('album')
          else notice(label + '暂未开放')
        })
      })
      const shade = c.createRadialGradient(296, 801 * s, 12, 296, 801 * s, 210)
      shade.addColorStop(0, '#190e2abf')
      shade.addColorStop(1, '#190e2a00')
      c.fillStyle = shade
      c.fillRect(0, 585 * s, 592, 438 * s)
      c.save()
      enter(c, 296, 790 * s, phase(changeAge, 50, 320), 17)
      text(pet.name, 292, 777 * s, 38, gold, 170, true)
      c.save()
      c.translate(390, 777 * s)
      c.rotate(0.35)
      dot(0, 4, 7, gold)
      for (const [x, y] of [
        [-11, -2],
        [-5, -9],
        [3, -10],
        [10, -5],
      ])
        dot(x, y, 3.3, gold)
      c.restore()
      badge(295, 821 * s, 126, 28, pet.type)
      c.restore()
      for (const sign of [-1, 1]) {
        const x = 289 + sign * 171
        arrow(x, 789 * s, sign)
        hit(x, 789 * s, 86, 90, () => cycle(sign))
      }
      roles.forEach((_, i) => {
        const x = 296 + (i - (roles.length - 1) / 2) * 22
        dot(x, 867 * s, 6, this.selected === i ? '#ffda89' : '#d6c5e448')
        hit(x, 867 * s, 22, 38, () => this.choose(i))
      })
      ;(['classic', 'challenge'] as const).forEach((mode, i) => {
        const y = (983 + 132 * i) * s
        c.save()
        enter(c, 296, y, phase(age, 130 + 95 * i, 430), 32 * s, 0, 0.91)
        sprite('ornaments', 10, i ? 350 : 34, 1234, i ? 289 : 315, 296, y, 512 - 9 * i, (i ? 125 : 135) * s)
        text(i ? '挑战模式' : '经典模式', 264, y - 15 * s, 42, '#fff0c4', 230, true)
        const classicDone =
          mode === 'classic' &&
          stages.classic.every((stage: { index: number }) => game.progress.classic[stage.index])
        const sub = i
          ? '7–16 技能 · ' + stages.challenge.length + ' 关'
          : classicDone
            ? '已通关 ' + stages.classic.length + ' 关 · 点击重玩'
            : '第 ' + game.unlocked(mode) + ' 关 · 共 ' + stages.classic.length + ' 关'
        text(sub, 263, y + 29 * s, 20, '#fff2d7', 252)
        glint(b, 296, y - 48 * s, 392, phase(age, 430 + i * 140, 460))
        c.restore()
        hit(296, y, 486, 118 * s, () => this.go(mode))
      })
    } else {
      box(-18, 114 * s, 392, 1067 * s, 18, '#2c1b41dc', '#aa8299', 1.5)
      const line = '#ca9c8377',
        fs = s > 1.2 ? 1.21 : 1
      court(b, 'back', 61, 39 * s, 68)
      hit(57, 40 * s, 115, 80 * s, () => this.go('home'))
      text('图鉴', 193, 39 * s, 43 * fs, gold, 106, true)
      dot(287, 39 * s, 21, '#e6c083')
      dot(287, 39 * s, 19, '#392347')
      text('?', 287, 39 * s, 27, gold)
      hit(287, 39 * s, 72, 76 * s, () => notice('点击已解锁的灵宠，查看立绘'))
      c.fillStyle = line
      c.fillRect(100, 114 * s, 1.5, 1067 * s)
      c.fillRect(116, 169 * s, 244, 1.5)
      text('灵宠图鉴', 173, 145 * s, 22 * fs, '#fff0e4', 123)
      text(roles.length + Number(game.ziling) + ' / ' + pets.length, 325, 145 * s, 22 * fs)
      types.forEach((type, i) => {
        const y = (163 + i * 94) * s,
          chosen = i === this.filter
        if (chosen) {
          const g = c.createLinearGradient(0, y - 36 * s, 0, y + 36 * s)
          g.addColorStop(0, '#ffce81')
          g.addColorStop(0.5, '#ffe3aa')
          g.addColorStop(1, '#eeb768')
          c.save()
          c.shadowBlur = 15
          c.shadowColor = '#ffa02f'
          c.fillStyle = g
          c.fillRect(0, y - 35 * s, 100, 70 * s)
          c.restore()
          c.fillStyle = '#ffe4ac'
          c.beginPath()
          c.moveTo(99, y - 8)
          c.lineTo(105, y)
          c.lineTo(99, y + 8)
          c.fill()
        }
        const ink = chosen ? '#46263d' : '#eee3f5'
        if (i) emblem(i, 51, y - 17 * s, 36 * fs)
        text(type, 51, y + (i ? 17 * s : 0), (chosen ? 21 : 20) * fs, ink, 93)
        hit(50, y, 100, 85 * s, () => {
          this.filter = i
          this.choose(i ? pets.findIndex((p) => p.type === i) : 0)
        })
      })
      let slot = 0
      pets.forEach((entry, i) => {
        if (this.filter && entry.type !== this.filter) return
        const x = 175 + (slot % 2) * 127,
          y = (278 + Math.floor(slot / 2) * 194) * s
        slot++
        const special = i === roles.length
        const locked = i >= roles.length && !(special && game.ziling),
          active = i === this.selected
        const h = Math.min(174 * s, 109 + 30 * fs),
          w = 109,
          top = y - h / 2
        c.save()
        if (active) {
          c.shadowBlur = 15
          c.shadowColor = '#ff9928'
          box(x - 58, top - 3, 116, h + 6, 14, '#ffb843', '#fff4ac', 4)
          c.shadowBlur = 0
        }
        box(x - w / 2, top, w, h, 12, '#2d1c3b', locked ? '#b3a2af' : '#f0bd9e', 3)
        c.clip()
        const card = [3, 4, 7, 9][i - roles.length] ?? 0
        const a = [33, 386, 736, 1086][card % 4],
          v = [27, 376, 725][Math.floor(card / 4)]
        const labelH = 30 * fs
        const imageH = h - labelH
        const mid = top + (h - labelH) / 2
        if (special) b.img('ziling', x, top + 80, 138, 184)
        else if (!locked) b.avatar(roles[i], x, mid, w * 0.92, true, active)
        else sprite('cards', a, v, 326, 329, x, mid, Math.min(imageH, 183), imageH)
        if (locked) {
          c.fillStyle = '#21193083'
          c.fillRect(x - 55, top, 110, h)
          const ly = mid + 1
          c.strokeStyle = '#ffeede'
          c.lineWidth = 4
          c.beginPath()
          c.arc(x, ly - 5, 7, Math.PI, Math.PI * 2)
          c.stroke()
          box(x - 11, ly - 5, 22, 17, 3, '#ffeede')
          dot(x, ly + 2, 3, '#473553')
          c.fillStyle = '#473553'
          c.fillRect(x - 1.5, ly + 3, 3, 5)
        }
        c.fillStyle = locked ? '#282033' : '#41233e'
        c.fillRect(x - 55, top + h - labelH, 110, labelH)
        text(entry.name, x, top + h - labelH / 2, 17 * fs, locked ? '#f1e6ec' : gold, 104)
        dot(x - 40, top + 15, 14, '#2b173bc9')
        emblem(entry.type, x - 40, top + 15, 21, locked ? 0.42 : 1)
        text('◇', x, top + 5, 18, '#ffe4bd')
        c.restore()
        hit(x, y, w + 8, h + 6, () =>
          special
            ? locked
              ? notice('集齐灵契仙录全部成就后解锁')
              : this.go('ziling')
            : locked
              ? notice(entry.name + '尚未解锁')
              : this.choose(i),
        )
      })
      text(pet.name, 668, 151 * s, 46 * fs, gold, 340, true)
      badge(668, 214 * s, 136, 34 * fs, pet.type)
      if (available.length > 1)
        for (const dir of [-1, 1]) {
          const x = dir < 0 ? 416 : 923
          arrow(x, 650 * s, dir, 1.35)
          hit(x, 650 * s, 75, 116 * s, () => cycle(dir))
        }
    }
    if (this.notice) {
      const w = gallery ? 960 : 592
      const y = H * 0.51
      court(b, 'tag', w / 2, y, w * 0.79, gallery ? 118 : 91)
      text(this.notice, w / 2, y, gallery ? 31 : 23, gold, w * 0.61)
    }
    c.restore()
  }
}
