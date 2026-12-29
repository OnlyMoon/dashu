import { enter, phase, motes, glint } from './ui-motion'
import { court, control, ornament } from './dialogs'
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
  private scroll = 0
  private readonly maxScroll = (pets.length - 5) * 75
  // The small thumb moves in the opposite direction to a card drag.
  dragFactor(x: number, bottom: number) {
    return bottom < 55 && x >= 136 && x <= 254 ? -this.maxScroll / 51 : 1
  }
  pan(dx: number) {
    this.scroll = Math.max(0, Math.min(this.maxScroll, this.scroll + dx))
    return this.scroll > 0 && this.scroll < this.maxScroll
  }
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
    const ms = elapsed % 4800
    const c = b.c
    const role = roles[this.selected]
    // Keep the cat's edge-to-edge book at least as wide as the viewport.
    const extra = Math.min(1.3, (height - 680) / 164)
    const galleryZoom = role === 'cat' ? 1 + 0.33 * extra : 0.83 + 0.34 * extra
    const zoom = gallery ? galleryZoom : Math.min(1.16, height / 740)
    const ground = gallery ? height - 315 - 73 * extra : height * 0.557
    c.save()
    c.translate(0, (844 - height) / 2)
    if (layer !== 'pet') {
      c.fillStyle = '#160e30'
      c.fillRect(0, 0, 390, height)
      const skyHeight = Math.max(height, 390 * 1.5)
      b.img('palace', 195, skyHeight / 2, skyHeight / 1.5, skyHeight)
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
    c.rect(0, 0, 390, height)
    c.clip()
    if (layer === 'pet') {
      motes(b, elapsed, 42, height * 0.64)
      enter(c, 195, ground, phase(changeAge, 0, 360), 10, 16, 0.985)
    }
    c.translate(195, ground)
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
    const unit = gallery ? 1 : 390 / 592,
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
    const cycle = (dir: number) => this.choose((this.selected + dir + roles.length) % roles.length)
    const notice = (msg: string) => {
      this.notice = msg
      this.refresh()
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
      text(types[kind], x, y, h * 0.65, '#ffe9c4', w - 10)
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
      ;['图鉴', '成就'].forEach((label, i) => {
        const x = i === 0 ? 63 : 529,
          y = 252 * s
        c.save()
        enter(c, x, y, phase(age, 65 + (i % 2) * 75, 380), 0, i === 0 ? -32 : 32, 0.82)
        sprite('ornaments', 39 + 295 * i, 642, 290, 295, x, y, 79, 92)
        text(label, x, y + 27, 18, gold)
        c.restore()
        hit(x, y, 89, 96, () => {
          if (i === 0) {
            this.scroll = Math.min(this.maxScroll, Math.max(0, this.selected - 2) * 75)
            this.go('codex')
          } else this.go('album')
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
      const fade = c.createLinearGradient(0, H - 354, 0, H)
      fade.addColorStop(0, '#150b2600')
      fade.addColorStop(0.38, '#160e2be6')
      fade.addColorStop(1, '#130d28')
      c.fillStyle = fade
      c.fillRect(0, H - 354, 390, 354)
      court(b, 'back', 34, 56, 40)
      hit(34, 56, 58, 58, () => this.go('home'))
      text('灵宠图鉴', 195, 56, 23, gold, 240, true)
      const rule = (y: number, width: number) => {
        const g = c.createLinearGradient(195 - width / 2, 0, 195 + width / 2, 0)
        g.addColorStop(0, '#f3b66d00')
        g.addColorStop(0.5, '#f9dcad')
        g.addColorStop(1, '#f3b66d00')
        c.fillStyle = g
        c.fillRect(195 - width / 2, y, width, 1)
        c.save()
        c.translate(195, y)
        c.rotate(Math.PI / 4)
        c.fillStyle = gold
        c.fillRect(-2.3, -2.3, 4.6, 4.6)
        c.restore()
      }
      rule(81, 239)
      rule(H - 183, 334)
      c.save()
      enter(c, 195, H - 224, phase(changeAge, 40, 290), 9)
      text(pet.name, 195, H - 224, 28, gold, 300, true)
      c.restore()
      const y = H - 113
      const hasFox = game.ziling
      pets.forEach((entry, i) => {
        const x = 45 + i * 75 - this.scroll
        if (x <= -30 || x >= 420) return
        const special = i === roles.length
        const locked = i >= roles.length && !(special && hasFox)
        c.save()
        if (i === this.selected) {
          c.shadowColor = '#ffb151'
          c.shadowBlur = 18
          box(x - 32, y - 32, 64, 64, 11, '#edb05c')
          c.shadowBlur = 0
        }
        if (i < roles.length) b.avatar(roles[i], x, y, 65, true, i === this.selected)
        else {
          c.save()
          box(x - 31, y - 31, 62, 62, 11, '#2b1943')
          c.clip()
          if (special) b.img('ziling', x, y + 15, 74, 99)
          else {
            const card = [4, 7, 9][i - roles.length - 1]
            sprite(
              'cards',
              [33, 386, 736, 1086][card % 4],
              [27, 376, 725][Math.floor(card / 4)],
              326,
              329,
              x,
              y,
              65,
              65,
            )
          }
          if (locked) {
            c.fillStyle = '#1e133b93'
            c.fillRect(x - 33, y - 33, 66, 66)
          }
          c.restore()
          ornament(b, 'portrait.png', x, y, 83)
          if (locked) control(b, 'lock.png', x, y, 33)
        }
        text(entry.name, x, y + 45, 12, i === this.selected ? gold : '#f2e6f4', 72)
        c.restore()
        hit(x, y + 9, 74, 94, () => {
          if (locked) return notice(special ? '集齐灵契仙录全部成就后解锁' : entry.name + '尚未解锁')
          if (special) return this.go('ziling')
          this.pan(x - Math.max(45, Math.min(345, x)))
          this.choose(i)
        })
      })
      box(144, H - 34, 102, 3, 1.5, '#d5b1ea44')
      box(144 + (51 * this.scroll) / this.maxScroll, H - 34, 51, 3, 1.5, gold)
    }
    if (this.notice) {
      court(b, 'tag', 195, H * 0.51, 300, 62)
      text(this.notice, 195, H * 0.51, 14, gold, 246)
    }
    c.restore()
  }
}
