import { enter, phase } from './ui-motion'
import { silkButton } from './dialogs'
import { trialScores } from './trials'
import { spirit } from './spirits'
import { portrait } from './victory-layers'
import { Brush, cell, clamp, mix } from './draw'
import { Game, stages, names } from './model'

export const victory = 2300
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3

// Keep controls inside the shortest 680-unit viewport. Coordinates are shared with hit testing.
export function actions(game: Game, height = 844) {
  const extra = clamp((height - 680) / 164)
  const primary = 677 + 23 * extra
  const secondary = 737 + 38 * extra
  const { mode, stageIndex } = game.run
  const final = !stages[mode][stageIndex]
  if (mode === 'challenge')
    return [
      { id: final ? 'map' : 'next', label: final ? '返回地图' : '下一关', x: 195, y: primary, w: 246, h: 44 },
      ...(final ? [] : [{ id: 'map', label: '返回地图', x: 111, y: secondary, w: 137, h: 38 }]),
      { id: 'retry', label: '重新挑战', x: final ? 195 : 279, y: secondary, w: 137, h: 38 },
    ]
  const replay = { id: 'retry', label: '再来一次', x: final ? 195 : 279, y: secondary, w: 137, h: 42 }
  return [
    { id: final ? 'home' : 'next', label: final ? '返回主页' : '下一关', x: 195, y: primary, w: 246, h: 56 },
    ...(final ? [] : [{ id: 'home', label: '返回主页', x: 111, y: secondary, w: 137, h: 42 }]),
    replay,
  ]
}

function headline(b: Brush, game: Game, t: number) {
  const c = b.c,
    r = game.run
  c.save()
  c.globalAlpha = clamp(t * 3)
  c.translate(195, 146 - 12 * ease(t))
  const zoom = 1 + 0.28 * (1 - ease(t))
  c.scale(zoom, zoom)
  const mode = r.mode === 'classic' ? '经典' : '挑战'
  b.text(
    mode + '  ·  第 ' + r.stageIndex + ' 关' + (game.stage.name && !r.legacy ? ' · ' + game.stage.name : ''),
    0,
    -35,
    13,
    '#ffe7be',
  )
  c.font = '900 41px "STKaiti", "KaiTi", serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  const title = r.mode === 'challenge' ? '挑战成功' : '全红通关'
  const ink = c.createLinearGradient(0, -20, 0, 24)
  ink.addColorStop(0, '#fffde8')
  ink.addColorStop(0.42, '#ffeb9f')
  ink.addColorStop(0.76, '#f6a642')
  ink.addColorStop(1, '#fff7be')
  c.strokeStyle = '#451538'
  c.lineWidth = 5
  c.strokeText(title, 0, 5)
  c.shadowColor = '#fe9c3c'
  c.shadowBlur = 10
  c.fillStyle = ink
  c.fillText(title, 0, 3)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.fillRect(101, 2, 48, 1)
    c.translate(111, 2)
    c.rotate(Math.PI / 4)
    c.fillRect(-4, -4, 8, 8)
    c.restore()
  }
  c.restore()
}

function results(b: Brush, game: Game, t: number, animated: boolean, height: number) {
  const { run: r } = game
  const c = b.c
  c.save()
  c.globalAlpha = clamp(t * 2)
  c.translate(0, 24 * (1 - ease(t)))
  if (r.mode === 'challenge') trialScores(b, game, t, !animated, height)
  else {
    const stats = [
      ['本局用书', r.usedBooks],
      game.newlyUnlocked ? ['新解锁灵宠', names[game.newlyUnlocked]] : ['最佳用书', game.best],
      ['全红技能', r.pet.length + '/' + r.pet.length],
    ]
    for (const y of [546, 617]) {
      const line = c.createLinearGradient(20, y, 370, y)
      line.addColorStop(0, 'rgba(255,198,93,0)')
      line.addColorStop(0.5, '#ffe4a4')
      line.addColorStop(1, 'rgba(255,198,93,0)')
      c.fillStyle = line
      c.fillRect(20, y, 350, 1)
    }
    stats.forEach(([label, value], i) => {
      const x = 83 + i * 112
      if (i) {
        c.fillStyle = '#8e674d'
        c.fillRect(x - 56, 564, 1, 36)
      }
      c.save()
      enter(c, x, 584, phase(t, i * 0.14, 0.59), 10, 0, 0.75)
      b.text(label, x, 565, 12, '#f1d9ce')
      b.text(value, x, 593, i === 1 && game.newlyUnlocked ? 17 : 24, i ? '#fff1c4' : '#ffcb5e')
      c.restore()
    })
  }
  c.globalAlpha = 1
  for (const [i, { label, x, y, w }] of actions(game, height).entries()) {
    const primary = i === 0
    c.save()
    enter(c, x, y, phase(t, primary ? 0.22 : 0.43, 0.56), 14, 0, 0.86)
    silkButton(b, label, x, y, w, primary)
    c.restore()
  }
  c.restore()
}

// The incoming skills follow quadratic arcs from their actual final slots into the open book.
function gather(b: Brush, game: Game, age: number) {
  const c = b.c,
    pet = game.run.pet
  pet.forEach((s, i) => {
    const t = clamp((age - 290 - (i * 400) / pet.length) / 720)
    if (!t || t === 1) return
    const from = cell(i),
      arc = 4 * t * (1 - t)
    const side = i % 4 < 2 ? -1 : 1
    const x = mix(from.x, 192, t) + arc * side * (i % 2 ? 106 : 124)
    const y = mix(from.y, 483, t) - arc * (90 + (i % 4) * 15)
    c.save()
    c.globalAlpha = clamp(t * 6) * clamp((1 - t) * 6)
    b.img('gold_dust', x, y, 94)
    b.icon(s, x, y, 38 * (1 - t * t))
    c.restore()
  })
}

export function shadePortrait(c: CanvasRenderingContext2D) {
  const shade = c.createLinearGradient(0, 40, 0, 625)
  shade.addColorStop(0, '#100a2300')
  shade.addColorStop(0.13, 'rgba(16,10,35,0.24)')
  shade.addColorStop(0.36, 'rgba(16,10,35,0)')
  shade.addColorStop(0.73, 'rgba(16,10,35,0)')
  shade.addColorStop(0.9, 'rgba(16,10,35,0.94)')
  shade.addColorStop(1, '#100a23')
  c.fillStyle = shade
  c.fillRect(0, 40, 390, 585)
}

// Fade the lap before the score divider. Reuse this pass in reduced motion.
export function seatedVictory(b: Brush, role: Exclude<Game['spirit'], 'cat'>, time: number) {
  const c = b.c
  c.save()
  c.beginPath()
  c.rect(0, 165, 390, 380)
  c.clip()
  spirit(b, role, time)
  const fade = c.createLinearGradient(0, 429, 0, 545)
  fade.addColorStop(0, '#100a2300')
  fade.addColorStop(0.55, '#100a2366')
  fade.addColorStop(1, '#100a23')
  c.fillStyle = fade
  c.fillRect(0, 429, 390, 116)
  c.restore()
}

export function victoryScene(b: Brush, game: Game, height: number, age = victory, animated = false) {
  const c = b.c,
    top = (844 - height) / 2
  const reveal = clamp((age - 340) / 450)
  if (reveal > 0) {
    c.save()
    c.globalAlpha = reveal
    c.fillStyle = '#100a23'
    c.fillRect(0, top, 390, height)
    b.img('palace', 195, 312.5, 625 / 1.5, 625)
    c.save()
    if (animated) {
      // Only the lower, stationary part of the book sits behind the scores.
      c.beginPath()
      c.rect(0, 524, 390, 101)
      c.clip()
    }
    if (game.spirit === 'cat') portrait(b, 0)
    c.restore()
    shadePortrait(c)
    if (game.spirit !== 'cat') {
      c.fillStyle = '#100a23'
      c.fillRect(0, 545, 390, 80)
      if (!animated) seatedVictory(b, game.spirit, 0)
    }
    c.restore()
  }
  if (age < victory) {
    gather(b, game, age)
    if (age > 660 && age < 1780) {
      c.save()
      c.globalAlpha = clamp((age - 660) / 230) * clamp((1780 - age) / 250)
      b.text('万 法 归 卷', 195, 598 - 18 * ease((age - 660) / 800), 25, '#ffdd88')
      b.text(
        game.run.mode === 'challenge' ? '必达条件已完成' : game.run.pet.length + ' 项技能  ·  全部点亮',
        195,
        621,
        13,
        '#fff0d3',
      )
      c.restore()
    }
    c.save()
    c.globalCompositeOperation = 'lighter'
    const burst = clamp((age - 1020) / 900)
    c.globalAlpha = Math.sin(Math.PI * burst)
    b.img('impact_flash', 192, 483, 180 + 250 * burst, 136)
    b.img('gold_ring', 192, 483, 60 + 490 * burst, 25 + 120 * burst)
    for (let i = 0; i < 38; i++) {
      const t = clamp((age - 650 - ((i * 73) % 600)) / 1040)
      if (!t || t === 1) continue
      const x = 192 + Math.cos(i * 2.4) * ease(t) * (82 + (i % 6) * 25)
      const y = 483 - t * (120 + (i % 8) * 41)
      c.globalAlpha = Math.sin(Math.PI * t)
      b.img('impact_flash', x, y, 7 + (i % 5), 18)
    }
    c.restore()
  }
  if (age >= 1340) headline(b, game, (age - 1340) / 400)
  if (age >= 1780) results(b, game, (age - 1780) / (victory - 1780), animated, height)
}
