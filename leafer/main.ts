import { MoonMenu } from './moon'
import { victoryIdle } from './victory-idle'
import { shake } from './shake'
import { Leafer, Canvas, PointerEvent } from 'leafer-game'
import { roles, classes, names, Game, Mode, Move, Skill, stages, StoragePort } from './model'
import { Brush, cell } from './draw'
import { flight, timing, skills, success } from './effects'
import { actions, victory, victoryScene } from './victory'
import { load } from './assets'
declare function require(path: string): any
const audio = require('../sfx.js')
export interface Host extends StoragePort {
  view: HTMLCanvasElement | string
  size(): { width: number; height: number; ratio: number }
  image(): HTMLImageElement
  eventer?: object
  reduced?: boolean
}
type Menu =
  | 'codex'
  | 'spirits'
  | 'home'
  | 'settings'
  | 'victory'
  | 'levels'
  | 'info'
  | 'restart'
  | 'leave'
  | 'clear'
  | ''
export async function launch(host: Host) {
  const images = await load(host.image),
    game = new Game(host, Math.random, true)
  const size = host.size(),
    ratio = size.ratio
  const scene = new Leafer({
    view: host.view,
    width: size.width,
    height: size.height,
    pixelRatio: ratio,
    eventer: host.eventer,
  })
  // Limit the dirty area during idle playback. Only the backdrop and dialogs span the screen.
  function layer(x = 0, y = 0, width = 390, h = 0, density = ratio) {
    const node = new Canvas({ width, height: h || 844, pixelRatio: density, hittable: false })
    scene.add(node)
    return {
      node,
      x,
      y,
      h,
      density,
      b: new Brush(node.context as unknown as CanvasRenderingContext2D, images),
    }
  }
  const base = layer(),
    dragon = layer(230, 95, 106, 100)
  const panel = layer(128, 334, 254, 262)
  const tiles = layer(),
    overlay = layer()
  const layers = [base, dragon, panel, tiles, overlay]
  let scale = 1,
    height = 844,
    offset = 0,
    left = 0,
    dirty = true,
    tileDirty = true,
    hint = 0,
    lastIdle = 0
  let menu: Menu = game.atHome ? 'home' : game.won ? 'victory' : '',
    page = 0,
    info: Skill | undefined
  const homeStart = Date.now()
  let lastHomeFrame = -Infinity
  let victoryStart = 0,
    lastVictoryFrame = -Infinity
  let warningUntil = 0,
    warning = ''
  let move: Move | undefined,
    started = 0,
    landed = false,
    hit = false,
    finished = false
  let buttons: { x: number; y: number; w: number; h: number; action: () => void }[] = []
  let noticeTimer: ReturnType<typeof setTimeout>
  const moon = new MoonMenu(
    (next) => {
      moon.notice = ''
      if (next === 'classic') {
        const index = game.unlocked('classic')
        start('classic', game.progress.classic[index] ? 1 : index)
      } else if (next === 'challenge') open('levels')
      else open(next)
    },
    () => {
      dirty = true
      clearTimeout(noticeTimer)
      if (moon.notice)
        noticeTimer = setTimeout(() => {
          moon.notice = ''
          dirty = true
        }, 1500)
    },
  )
  audio.setEnabled(game.progress.sound)
  function resize() {
    const s = host.size()
    scene.resize({ width: s.width, height: s.height })
    const menuHeight = menu === 'codex' ? 520 : menu === 'home' ? 680 : 0
    scale = menuHeight
      ? Math.min(s.width / 390, s.height / menuHeight)
      : Math.min(s.width / 390, s.height / 680, 1.6)
    left = (s.width - 390 * scale) / 2
    height = s.height / scale
    offset = (height - 844) / 2
    // Canvas nodes are drawn at their logical size and then scaled by `scale`.
    // Match the device pixel density so layers stay as sharp as DOM/CSS content.
    const density = ratio * scale
    layers.forEach((layer) => {
      const { node, x, y, h, b } = layer
      layer.density = density
      node.set({
        pixelRatio: density,
        height: h || height,
        x: left + x * scale,
        y: h ? (offset + y) * scale : 0,
        scaleX: scale,
        scaleY: scale,
      })
      b.c = node.context as unknown as CanvasRenderingContext2D
    })
    dirty = true
    lastIdle = 0
  }
  function paint(layer: typeof base, draw: (b: Brush) => void, bg = false) {
    const { node, b, x, y, h, density } = layer,
      c = b.c
    c.save()
    c.setTransform(density, 0, 0, density, 0, 0)
    c.clearRect(0, 0, 390, height)
    if (bg) b.backdrop(height)
    c.translate(-x, h ? -y : offset)
    draw(b)
    c.restore()
    node.paint()
  }
  function drawIdle(now: number) {
    if (!lastIdle) paint(dragon, (b) => b.img('dragon', 283, 144, 95, 79))
    dragon.node.y = (offset + dragon.y + 3 * Math.sin(now / 1600)) * scale
    lastIdle = now || 1
  }
  function open(next: Menu) {
    if (next === 'home') {
      game.atHome = true
      game.persist()
    }
    if (next === 'victory') victoryStart = Date.now()
    const previous = menu
    menu = next
    if ([previous, next].some((m) => m === 'home' || m === 'codex')) resize()
    dirty = true
    if (next === 'levels') page = Math.floor((game.unlocked('challenge') - 1) / 10)
  }
  function start(m: Mode, n: number) {
    warningUntil = 0
    game.start(m, n)
    lastIdle = 0
    move = undefined
    hint = Date.now() + 300
    open('')
  }
  function dialog(b: Brush) {
    const { run: r, progress } = game
    buttons = []
    if (!menu) return
    if (menu === 'victory') {
      victoryScene(b, game, height, victory, !host.reduced)
      buttons = actions(game).map((btn) => ({
        ...btn,
        action: () =>
          btn.id === 'home' ? open('home') : start(r.mode, r.stageIndex + Number(btn.id === 'next')),
      }))
      return
    }
    if (menu === 'home' || menu === 'codex') {
      moon.draw(b, game, menu === 'codex', height, buttons)
      return
    }
    b.c.fillStyle = '#0b071caf'
    b.c.fillRect(0, -offset, 390, height)
    b.panel('board', 14, 142, 362, 560, 96, 96, 96, 0.55)
    function button(label: string, x: number, y: number, w: number, action?: () => void, primary = false) {
      b.courtButton(x, y, w, 46, primary, !!action)
      b.text(label, x, y, 15, action ? '#ffdf92' : '#908593')
      if (action) buttons.push({ x, y, w, h: 46, action })
    }
    const home = () => open('home'),
      back = () => open(game.won ? 'victory' : '')
    if (menu === 'restart' || menu === 'leave' || menu === 'clear') {
      const reset = menu === 'clear',
        leaving = menu === 'leave'
      b.text(reset ? '清除本地数据？' : leaving ? '离开本局？' : '重新开始本局？', 195, 320, 23)
      b.text(
        reset ? '将删除 Leafer 版全部进度和设置，无法恢复。' : '当前灵宠、技能顺序和用书进度将重置。',
        195,
        380,
        13,
      )
      button('取消', 122, 495, 132, () => (reset ? open('settings') : back()))
      button(
        '确认',
        268,
        495,
        132,
        () => {
          if (leaving) {
            home()
            return
          }
          if (reset) {
            game.progress = { classic: {}, challenge: {}, sound: true }
            audio.setEnabled(true)
            start('classic', 1)
          } else start(r.mode, r.stageIndex)
        },
        true,
      )
    } else if (menu === 'levels') {
      const list = stages.challenge,
        unlocked = game.unlocked('challenge')
      b.text('挑战 · 第 ' + (page + 1) + ' 大关', 195, 207, 21)
      for (let i = 0; i < 10; i++) {
        const n = page * 10 + i + 1,
          record = progress.challenge[n]
        if (list[n - 1])
          button(
            '第 ' + n + ' 关' + (record?.perfect ? ' ★' : record ? ' ✓' : n > unlocked ? ' · 锁' : ''),
            123 + (i % 2) * 144,
            270 + Math.floor(i / 2) * 56,
            135,
            n <= unlocked ? () => start('challenge', n) : undefined,
            n === unlocked,
          )
      }
      button(
        '上一页',
        110,
        557,
        116,
        page
          ? () => {
              page--
              dirty = true
            }
          : undefined,
      )
      button(
        '下一页',
        280,
        557,
        116,
        (page + 1) * 10 < list.length
          ? () => {
              page++
              dirty = true
            }
          : undefined,
      )
      button('返回', 195, 620, 150, home)
    } else if (menu === 'spirits') {
      b.text('灵宠外观', 195, 219, 23, '#ffe49c')
      b.text('外观不影响出书流派和技能概率', 195, 254, 12)
      for (const [i, id] of roles.entries()) {
        const x = 95 + (i % 3) * 100,
          y = 309 + Math.floor(i / 3) * 122
        b.avatar(id, x, y, 62)
        const selected = game.progress.spirit === id
        b.text(names[id], x, y + 43, 13, selected ? '#ffd269' : '#fff5db')
        b.text(['物理型', '法术型', '肉盾型'][classes[id] - 1], x, y + 60, 11, '#f4dbb8')
        if (selected) b.text('✓', x + 32, y - 20, 16, '#ffd269')
        buttons.push({
          x,
          y: y + 13,
          w: 96,
          h: 116,
          action: () => {
            game.progress.spirit = id
            game.persist()
            lastIdle = 0
            back()
          },
        })
      }
      button((game.progress.spirit ? '' : '✓  ') + '随机 · 灵猫或神凰', 195, 534, 230, () => {
        delete game.progress.spirit
        game.persist()
        lastIdle = 0
        back()
      })
      button('返回', 195, 606, 150, back)
    } else if (menu === 'settings') {
      b.text('设置', 195, 235, 24)
      button('音效 ' + (progress.sound ? '开' : '关'), 195, 320, 215, () => {
        progress.sound = !progress.sound
        audio.setEnabled(progress.sound)
        game.persist()
        dirty = true
      })
      if (!game.atHome) {
        button('重新挑战', 195, 390, 215, () => open('restart'))
        button('返回主页', 195, 460, 215, () => open('leave'))
      }
      button('清除本地数据', 195, 530, 215, () => open('clear'))
      button(game.atHome ? '返回主页' : '继续游戏', 195, 608, 180, game.atHome ? home : back, !game.atHome)
    } else if (menu === 'info' && info) {
      b.icon(info, 195, 250, 70)
      b.text(info.name, 195, 315, 21)
      const lines = (info.description || '').match(/.{1,19}/gu) || []
      lines.slice(0, 10).forEach((s, i) => b.text(s, 195, 360 + i * 22, 13))
      button('返回', 195, 620, 160, back)
    }
  }
  function tap(x: number, y: number) {
    audio.unlock()
    if (menu) {
      const btn = buttons.find((b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2)
      if (btn) {
        audio.play('click')
        btn.action()
        buttons = []
      }
      return
    }
    if (move && (!finished || move.win)) return
    if (move) {
      move = undefined
      tileDirty = true
      panel.node.x = left + panel.x * scale
    }
    if (x > 5 && x < 129 && y > 350 && y < 521) return open('spirits')
    if (y >= 630 && y <= 755 && x >= 16 && x < 375) {
      const i = Math.floor((x - 16) / 121)
      if ((x - 16) % 121 > 116) return
      move = game.play(i)
      if (move) {
        warningUntil = 0
        audio.play('card')
        started = Date.now()
        landed = hit = finished = false
        dirty = true
        hint = Infinity
      }
      return
    }
    if (y > 596 && y < 630 && x > 277 && x < 378) {
      audio.play('click')
      game.reroll()
      hint = Date.now() + 300
      dirty = true
    } else if (y > 105 && y < 176 && x < 68) open('leave')
    else if (y > 105 && y < 176 && x > 320) open('settings')
    else {
      info = game.run.pet.find((s, i) => Math.abs(cell(i).x - x) < 24 && Math.abs(cell(i).y - y) < 22)
      if (info) open('info')
    }
  }
  scene.on(PointerEvent.TAP, (e) => tap((e.x - left) / scale, e.y / scale - offset))
  function frame() {
    const now = Date.now(),
      age = now - started
    const moonPage = menu === 'home' || menu === 'codex'
    const animateHome = menu === 'home' && !host.reduced
    const gallery = menu === 'codex'
    if (dirty) {
      paint(
        base,
        (b) => {
          if (moonPage) moon.stage(b, gallery, height, 0, animateHome ? 'sky' : 'both')
          else if (!game.atHome) b.board(game)
        },
        !moonPage,
      )
      for (const l of [dragon, panel, tiles]) l.node.visible = !game.atHome
      if (!game.atHome) paint(panel, (b) => b.skillPanel(game))
      panel.node.x = left + panel.x * scale
      overlay.node.visible = !!menu
      if (game.atHome) lastIdle = 0
      if (animateHome) {
        tiles.node.visible = true
        lastHomeFrame = -Infinity
      }
      if (menu === 'victory') {
        // Cache the illustration, scores and buttons beneath the moving parts.
        paint(base, dialog)
        for (const l of [dragon, panel, overlay]) l.node.visible = false
        tiles.node.visible = !host.reduced
        if (!victoryStart) victoryStart = now
        lastVictoryFrame = -Infinity
      } else paint(overlay, dialog)
      dirty = false
      tileDirty = true
    }
    if (menu) {
      if (animateHome && now - lastHomeFrame >= 32) {
        paint(tiles, (b) => moon.stage(b, false, height, now - homeStart, 'pet'))
        lastHomeFrame = now
      }
      if (moonPage) return
      if (menu === 'victory') {
        if (!host.reduced && now - lastVictoryFrame >= 32) {
          paint(tiles, (b) => victoryIdle(b, now - victoryStart, game.spirit))
          lastVictoryFrame = now
        }
        return
      }
      if (!game.atHome && tileDirty) {
        paint(tiles, (b) => {
          b.slots()
          skills(b, game)
        })
        drawIdle(now)
        tileDirty = false
      }
      return
    }
    if (now - lastIdle >= 33 && (!host.reduced || !lastIdle)) {
      drawIdle(host.reduced ? 0 : now)
    }
    if (move) {
      const m = move,
        clock = timing(m),
        end = host.reduced ? 180 : clock.end,
        at = host.reduced ? 0 : clock.hit
      if (!landed && age >= (host.reduced ? 0 : flight)) {
        const { primary, cycle } = m.result
        audio.play(primary === 'cover' ? 'cover' : primary === 'jump' ? 'jump' : 'insert')
        if (cycle) audio.play('cycle', { delay: 0.18 })
        landed = true
      }
      if (!hit && age >= at) {
        hit = true
        if (m.success) audio.play('success', { combo: game.run.combo })
      }
      if (!finished && age >= end) {
        finished = true
        hint = now + 300
        if (m.win)
          audio.play('victory', { perfect: game.perfect, final: !stages[game.run.mode][game.run.stageIndex] })
        else if (m.result.lost.tier === 'sp') {
          audio.play('specialLost')
          warning = '特殊技能「' + m.result.lost.name + '」已被顶掉'
          warningUntil = now + 1600
        }
      }
      if (m.win && !host.reduced && age >= end && age < end + victory) {
        overlay.node.visible = true
        paint(overlay, (b) => victoryScene(b, game, height, age - end))
        // Once the illustration is opaque, the board no longer needs to render.
        if (age - end >= 790) return
      }
      if (m.win && age >= end + (host.reduced ? 70 : victory)) {
        move = undefined
        open('victory')
      } else if (!m.win && finished && (host.reduced || !m.success || age >= at + 960)) move = undefined
      tileDirty = true
    }
    if (warningUntil && now >= warningUntil) {
      warningUntil = 0
      tileDirty = true
    }
    if (tileDirty || (hint > 0 && now >= hint)) {
      paint(tiles, (b) => {
        const active = host.reduced ? undefined : move
        const motion = shake(
          active?.result.primary === 'cover' ? age - flight : -1,
          active?.success ? age - timing(active).hit : -1,
          game.run.combo,
        )
        // CSS pixels stay constant across viewport sizes. Only the skill grid rotates.
        panel.node.x = left + panel.x * scale + motion.panel
        b.c.save()
        b.c.translate(254.5 + (motion.panel + motion.x) / scale, 477.5 + motion.y / scale)
        b.c.rotate((motion.degrees * Math.PI) / 180)
        b.c.translate(-254.5, -477.5)
        b.slots()
        skills(b, game, active, age)
        b.c.restore()
        if (now >= hint) b.hints(game, now - hint)
        if (warningUntil) {
          b.panel('pill', 62, 300, 266, 40)
          b.text(warning, 195, 320, 13, '#ffb598')
        }
        if (move && !host.reduced) {
          const { hit } = timing(move)
          if (move.success && age >= hit) success(b, move, game.run.combo, age - hit)
        }
      })
      tileDirty = false
      if (now >= hint + 360) hint = -Infinity
    }
  }
  resize()
  hint = Date.now() + 300
  function tick() {
    frame()
    scene.nextRender(tick)
  }
  tick()
  return resize
}
