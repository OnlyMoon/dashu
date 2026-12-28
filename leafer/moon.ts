import type { Brush } from './draw'
import { Game, stages } from './model'
import { spirit } from './spirits'

const types = ['全部', '攻击型', '法术型', '肉盾型']
const pets = [
  { name: '月影猫灵', type: 1 },
  { name: '青丘狐灵', type: 2 },
  { name: '赤羽凤灵', type: 3 },
  { name: '九尾天狐', type: 2 },
  { name: '玄甲龟灵', type: 3 },
  { name: '灵鹿仙子', type: 2 },
  { name: '玉蟾灵姬', type: 2 },
  { name: '白泽神兽', type: 3 },
  { name: '应龙', type: 1 },
  { name: '朱雀', type: 1 },
]
const profiles = [
  {
    intro: ['月下而生的灵猫，身姿灵动，擅长物理攻击，', '以凌厉的连击闻名三界。'],
    position: '物理输出 · 高爆发',
    trait: '物理主书丰富，成型速度快',
    books: ['高级连击', '高级必杀', '高级偷袭', '高级夜战', '高级吸血'],
    story: ['每逢月圆，灵猫便踏着月影来到湖畔。', '花瓣落水前，她已掠过九重宫阙。'],
  },
  {
    intro: ['来自青丘的狐灵，善于凝聚月华，', '以灵动的法术迎击强敌。'],
    position: '法术输出 · 群攻',
    trait: '狐尾聚灵，擅长法术连击',
    books: ['高级法连', '高级法暴', '高级法波', '高级魔心', '高级感知'],
    story: ['青丘的薄雾里，藏着一盏不灭的灯。', '狐灵将它化作法球，为旅人照亮归途。'],
  },
  {
    intro: ['赤羽如霞的凤灵，以羽翼凝成护盾，', '守护身后的同伴。'],
    position: '前排守护 · 高生存',
    trait: '羽甲护身，擅长持久作战',
    books: ['高级防御', '高级强壮', '高级招架', '高级反震', '高级神佑'],
    story: ['神凰曾以一身赤羽，挡住天外流火。', '从此每当暮色降临，金羽便照亮宫门。'],
  },
]
const tabs = ['基本信息', '技能池', '出书规则', '传记']
const gold = '#ffe4a2'
type Hit = { x: number; y: number; w: number; h: number; action: () => void }
type Go = (target: 'home' | 'codex' | 'settings' | 'classic' | 'challenge') => void

export class MoonMenu {
  selected = 0
  filter = 0
  tab = 0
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
  draw(b: Brush, game: Game, gallery: boolean, height: number, buttons: Hit[]) {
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
      key: 'ornaments' | 'cards' | 'companions',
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
    const pet = pets[this.selected],
      profile = profiles[this.selected]
    const available = profiles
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
      const top = Math.max(0, H * 0.055)
      c.fillStyle = '#100d23'
      c.fillRect(0, 0, 592, H)
      const artH = (H - top) * 1.055,
        artW = Math.max(592, (artH * 853) / 1844)
      if (this.selected === 0) b.img('moon', 296, top + artH / 2, artW, artH)
      else
        sprite(
          'companions',
          this.selected === 1 ? 0 : 630,
          0,
          623,
          1254,
          296,
          top + (H - top) / 2,
          Math.max(592, (H - top) / 2),
          H - top,
        )
      const fade = c.createLinearGradient(0, 650 * s, 0, H)
      fade.addColorStop(0, '#150e2800')
      fade.addColorStop(0.2, '#150e2855')
      fade.addColorStop(0.42, '#130b2866')
      fade.addColorStop(1, '#160d2844')
      c.fillStyle = fade
      c.fillRect(0, 650 * s, 592, H)
      b.img('settings', 545, 110 * s, 46)
      hit(545, 110 * s, 76, 76, () => this.go('settings'))
      ;['图鉴', '成就', '仙途', '任务'].forEach((label, i) => {
        const x = i < 2 ? 63 : 535,
          y = (252 + (i % 2) * 106) * s
        sprite('ornaments', 39 + 295 * i, 642, 290, 295, x, y, 79, 92)
        text(label, x, y + 27, 18, gold)
        if (i !== 1) {
          dot(x + 30, y - 35, 8, gold)
          dot(x + 30, y - 35, 7, '#ef5344')
        }
        hit(x, y, 89, 96, () => {
          if (i === 0) {
            this.filter = 0
            this.tab = 0
            this.go('codex')
          } else notice(label + '暂未开放')
        })
      })
      const shade = c.createRadialGradient(296, 801 * s, 12, 296, 801 * s, 210)
      shade.addColorStop(0, '#190e2abf')
      shade.addColorStop(1, '#190e2a00')
      c.fillStyle = shade
      c.fillRect(0, 585 * s, 592, 438 * s)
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
      for (const sign of [-1, 1]) {
        const x = 289 + sign * 171
        arrow(x, 789 * s, sign)
        hit(x, 789 * s, 86, 90, () => cycle(sign))
      }
      profiles.forEach((_, i) => {
        const x = 296 + (i - 1) * 22
        dot(x, 867 * s, 6, this.selected === i ? '#ffda89' : '#d6c5e448')
        hit(x, 867 * s, 22, 38, () => this.choose(i))
      })
      ;(['classic', 'challenge'] as const).forEach((mode, i) => {
        const y = (983 + 132 * i) * s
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
        hit(296, y, 486, 118 * s, () => this.go(mode))
      })
    } else {
      const bg = b.images.codex
      const split = 693 * s
      // The painted panels extend vertically on phones. Keep the face at its natural aspect ratio.
      c.drawImage(bg, 0, 0, 960, H)
      c.save()
      c.beginPath()
      c.rect(376, 0, 584, split)
      c.clip()
      if (this.selected === 0) {
        const k = Math.min(s, 1.56)
        c.drawImage(bg, 376, 0, 584, 693, 668 - 292 * k, 0, 584 * k, split)
      } else {
        const w = Math.max(584, split * 0.66)
        sprite(
          'companions',
          this.selected === 1 ? 0 : 630,
          0,
          623,
          Math.min(1040, (623 * split) / w),
          668,
          split / 2,
          w,
          split,
        )
      }
      c.restore()
      const line = '#ca9c8377',
        fs = s > 1.2 ? 1.21 : 1
      box(-24, -4, 137, 82 * s, 38, '#4a34648a', '#e2b784', 2)
      arrow(61, 39 * s, -1, 1.14)
      hit(57, 40 * s, 115, 80 * s, () => this.go('home'))
      text('图鉴', 193, 39 * s, 43 * fs, gold, 106, true)
      dot(287, 39 * s, 21, '#e6c083')
      dot(287, 39 * s, 19, '#392347')
      text('?', 287, 39 * s, 27, gold)
      hit(287, 39 * s, 72, 76 * s, () => notice('选择已解锁灵宠，查看资料和推荐兽诀'))
      c.fillStyle = line
      c.fillRect(100, 114 * s, 1.5, 1067 * s)
      c.fillRect(116, 169 * s, 244, 1.5)
      text('灵宠图鉴', 173, 145 * s, 22 * fs, '#fff0e4', 123)
      text(profiles.length + ' / ' + pets.length, 325, 145 * s, 22 * fs)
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
        const locked = i >= profiles.length,
          active = i === this.selected
        const h = Math.min(174 * s, 238),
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
        const a = [33, 386, 736, 1086][i % 4],
          v = [27, 376, 725][Math.floor(i / 4)]
        const labelH = 30 * fs
        const imageH = h - labelH
        const mid = top + (h - labelH) / 2
        sprite('cards', a, v, 326, 329, x, mid, Math.min(imageH, 183), imageH)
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
        hit(x, y, w + 8, h + 6, () => (locked ? notice(entry.name + '尚未解锁') : this.choose(i)))
      })
      text(pet.name, 488, 139 * s, 38, gold, 194, true)
      badge(467, 191 * s, 114, 31 * fs, pet.type)
      c.save()
      c.shadowColor = '#ff8742'
      c.shadowBlur = 12
      box(860, 135 * s - 32, 68, 64, 32, '#44223b94', '#dba460', 2)
      c.fillStyle = gold
      c.font = 'italic bold 46px Georgia,serif'
      c.textAlign = 'center'
      c.fillText('SSR', 893, 135 * s + 16)
      c.restore()
      if (available.length > 1)
        for (const dir of [-1, 1]) {
          const x = dir < 0 ? 416 : 923
          arrow(x, 378 * s, dir, 1.35)
          hit(x, 378 * s, 75, 116 * s, () => cycle(dir))
        }
      box(402, split, 536, 49 * s, 17, '#322042', '#b78680', 1.5)
      tabs.forEach((name, i) => {
        const x = 470 + i * 134,
          y = 717 * s,
          active = this.tab === i
        if (active) box(x - 67, split, 134, 49 * s, 18, '#ffd389', '#ffeabe', 2)
        else if (i) {
          c.fillStyle = line
          c.fillRect(x - 67, y - 11 * s, 1, 22 * s)
        }
        text(name, x, y, 21 * fs, active ? '#46233a' : '#ffeede', 124)
        hit(x, y, 134, 57 * s, () => {
          this.tab = i
          this.refresh()
        })
      })
      const size = 160 * fs
      sprite('cards', 1050, 729, 398, 357, 491, 891 * s, 181 * fs, 146 * fs)
      if (this.selected === 0) sprite('cards', 729, 716, 310, 355, 482, 853 * s, size * 0.88, size)
      else spirit(b, this.selected === 1 ? 'fox' : 'phoenix', 0, 490, 850 * s, 192 * fs)
      const lines =
        this.tab === 3
          ? profile.story
          : this.tab === 2
            ? ['每轮从三本兽诀中选一本打书。', '全红即可通关，外观不影响概率。']
            : this.tab === 1
              ? ['推荐兽诀见下方，实际出书', '由关卡流派和技能规则决定。']
              : profile.intro
      lines.forEach((str, i) => text(str, 764, (775 + 26 * i) * s, 17 * fs, '#f6e3ee', 340))
      ;[
        ['类型', types[pet.type]],
        ['定位', profile.position],
        ['特点', profile.trait],
      ].forEach(([key, val], i) => {
        const y = (847 + 38 * i) * s
        text(key, 637, y, 19 * fs, gold)
        if (i === 0) emblem(pet.type, 701, y, 26 * fs)
        text(val, i === 0 ? 762 : 797, y, 17 * fs, '#fff0df', 248)
        c.fillStyle = '#d8bfd415'
        c.fillRect(594, y - 22 * s, 332, 2)
      })
      box(406, 970 * s, 530, 184 * s, 16, '#4c2d580f', line)
      text('核心主书（推荐组合）', 530, 993 * s, 21 * fs, gold, 241, true)
      profile.books.forEach((book, i) => {
        const x = 472 + 101 * i
        sprite('ornaments', 39 + i * 237, 958, 230, 228, x, 1062 * s, 83, 83)
        box(x - 43, 1121 * s - 14 * fs, 86, 28 * fs, 7, '#24162e96')
        text(book, x, 1121 * s, 17 * fs, gold, 86)
      })
    }
    if (this.notice) {
      const w = gallery ? 960 : 592
      const y = H * 0.51
      box(w * 0.14, y - 36, w * 0.72, 72, 22, '#201432f5', '#ecc38b', 2)
      text(this.notice, w / 2, y, gallery ? 31 : 23, gold, w * 0.67)
    }
    c.restore()
  }
}
