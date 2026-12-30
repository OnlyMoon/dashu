import { Inertia } from './inertia'
import { Album, foxDetail } from './album'
import { enter, phase, glint, motes } from './ui-motion'
import { court } from './dialogs'
import { silkButton, panelHeading, menuRow, control, script, ornament } from './dialogs'
import { TrialMap, trialPanel, trialStars } from './trials'
import { MoonMenu } from './moon'
import { victoryIdle } from './victory-idle'
import { shake } from './shake'
import { Leafer, Canvas, PointerEvent } from 'leafer-game'
import { roles, unlockStage, classes, names, ObjectiveRow, Game, Mode, Move, Skill, stages, StoragePort } from './model'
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
  | 'album'
  | 'ziling'
  | 'reveal'
  | 'codex'
  | 'spirits'
  | 'home'
  | 'settings'
  | 'victory'
  | 'levels'
  | 'preview'
  | 'details'
  | 'failure'
  | 'info'
  | 'restart'
  | 'leave'
  | 'clear'
  | ''
export async function launch(host: Host) {
  const game = new Game(host, Math.random, true)
  const loading = load(host.image)
  audio.setEnabled(game.progress.sound)
  if (!host.eventer) audio.warmup()
  const images = await loading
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
    petals = layer(230, 95, 106, 100)
  const counters = layer(0, 160, 390, 184)
  const hand = layer(10, 628, 370, 136)
  const panel = layer(128, 334, 254, 262)
  const tiles = layer(),
    overlay = layer()
  const layers = [base, petals, counters, hand, panel, tiles, overlay]
  let scale = 1,
    height = 844,
    offset = 0,
    left = 0,
    dirty = true,
    tileDirty = true,
    hint = 0,
    lastIdle = 0
  let menu: Menu = game.atHome ? 'home' : game.won ? 'victory' : game.trial?.failed ? 'failure' : '',
    info: Skill | undefined
  const album = new Album()
  const inertia = new Inertia()
  let fromCodex = false
  const revealPending = () => game.ziling && !game.progress.ledger!.seen
  if (revealPending()) menu = 'reveal'
  const map = new TrialMap()
  let lastMap = 0
  let homeStart = Date.now(),
    changeStart = homeStart,
    menuStart = homeStart
  let dealStart = homeStart,
    counterStart = homeStart,
    intro = true,
    previousRows: ObjectiveRow[] = []
  let homeAnimating = true,
    handAnimating = true,
    counterAnimating = true,
    failureAnimating = true
  const ageOf = (start: number) => (host.reduced ? Infinity : Date.now() - start)
  const boardLayers = [petals, counters, hand, panel, tiles]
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
      } else if (next === 'challenge') {
        open('levels')
        map.enter(game.unlocked('challenge'), height)
      } else if (next === 'album') {
        album.filter(0, game.ziling)
        open(next)
      } else {
        if (next === 'ziling') fromCodex = true
        open(next)
      }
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
  moon.selected = roles.indexOf(game.spirit)
  function resize() {
    const s = host.size()
    scene.resize({ width: s.width, height: s.height })
    const menuHeight = menu === 'codex' || menu === 'home' ? 680 : 0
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
    if (!lastIdle)
      paint(petals, (b) => {
        ornament(b, 'petals.png', 281, 142, 94)
        ornament(b, 'sparkles.png', 304, 128, 40)
      })
    petals.node.y = (offset + petals.y + 3 * Math.sin(now / 1600)) * scale
    lastIdle = now || 1
  }
  function open(next: Menu) {
    inertia.stop()
    if (next === 'home') {
      moon.selected = roles.indexOf(game.spirit)
      game.atHome = true
      game.persist()
    }
    if ((next === 'victory' || next === 'failure') && revealPending()) next = 'reveal'
    if (next === 'victory') victoryStart = Date.now()
    menuStart = Date.now()
    if (next === 'failure') failureAnimating = true
    if (next === 'home' || next === 'codex') {
      homeStart = changeStart = menuStart
      homeAnimating = true
    }
    const previous = menu
    menu = next
    if ([previous, next].some((m) => m === 'home' || m === 'codex')) resize()
    dirty = true
  }
  function returnMap() {
    map.enter(game.run.stageIndex, height, true)
    game.atHome = true
    game.persist()
    open('levels')
  }
  function start(m: Mode, n: number) {
    warningUntil = 0
    game.start(m, n)
    dealStart = counterStart = Date.now()
    previousRows = []
    intro = handAnimating = counterAnimating = true
    lastIdle = 0
    move = undefined
    hint = Date.now() + 300
    open('')
  }
  function dialog(b: Brush) {
    const { run: r, progress } = game
    buttons = []
    if (!menu) return
    if (menu === 'album') {
      album.draw(
        b,
        game,
        height,
        buttons,
        ageOf(menuStart),
        () => open('home'),
        () => {
          fromCodex = false
          open('ziling')
        },
      )
      return
    }
    if (menu === 'ziling' || menu === 'reveal') {
      foxDetail(b, ageOf(menuStart), menu === 'reveal')
      buttons.push({
        x: 195,
        y: 422,
        w: 390,
        h: height,
        action: () => {
          if (menu === 'reveal') {
            game.progress.ledger!.seen = true
            game.persist()
            open(game.atHome ? 'home' : game.won ? 'victory' : game.trial?.failed ? 'failure' : '')
          } else open(fromCodex ? 'codex' : 'album')
        },
      })
      return
    }
    if (menu === 'victory') {
      victoryScene(b, game, height, victory, !host.reduced)
      buttons = actions(game, height).map((btn) => ({
        ...btn,
        action: () =>
          btn.id === 'map'
            ? returnMap()
            : btn.id === 'home'
              ? open('home')
              : start(r.mode, r.stageIndex + Number(btn.id === 'next')),
      }))
      return
    }
    if (menu === 'home' || menu === 'codex') {
      moon.draw(b, game, menu === 'codex', height, buttons, ageOf(homeStart), ageOf(changeStart))
      return
    }
    if (menu === 'levels' || menu === 'preview') {
      map.draw(
        b,
        game,
        height,
        host.reduced ? 0 : Math.sin(Date.now() / 640),
        buttons,
        (n) => {
          map.selected = n
          open('preview')
        },
        () => open('home'),
      )
      if (menu === 'levels') return
      buttons = []
    }
    b.c.fillStyle = '#0b071caf'
    b.c.fillRect(0, -offset, 390, height)
    if (menu === 'preview' || menu === 'details' || menu === 'failure') {
      const index = menu === 'preview' ? map.selected : r.stageIndex
      if (menu === 'failure') enter(b.c, 195, 422, phase(ageOf(menuStart), 0, 290), 10, 0, 1)
      trialPanel(
        b,
        game,
        index,
        menu,
        button,
        menu === 'failure' ? returnMap : () => open(menu === 'preview' ? 'levels' : ''),
        () => start('challenge', index),
      )
      return
    }
    function button(label: string, x: number, y: number, w: number, action?: () => void, primary = false) {
      silkButton(b, label, x, y, w, primary)
      if (action) buttons.push({ x, y, w, h: 46, action })
    }
    const home = () => open('home'),
      back = () => open(game.won ? 'victory' : '')
    if (menu === 'restart' || menu === 'leave' || menu === 'clear') {
      const reset = menu === 'clear',
        leaving = menu === 'leave'
      const cancel = () => (reset ? open('settings') : back())
      const title = reset ? '清除本地数据' : leaving ? '离开本局' : '重新开始本局'
      const top = panelHeading(b, title, 315, cancel, buttons)
      control(b, reset ? 'erase.png' : leaving ? 'leave.png' : 'restart.png', 195, top + 124, 74)
      const lines = reset
        ? ['将删除本机关卡、成就进度和设置。', '清除后无法恢复。']
        : [
            leaving ? '离开后将放弃本局进度。' : '本局灵宠、技能和用书次数将重置。',
            '已保存的通关记录不受影响。',
          ]
      lines.forEach((line, i) =>
        script(b, line, 195, top + 183 + 25 * i, 15, i === 1 && reset ? '#b13d46' : '#734352', 275),
      )
      button('取消', 123, top + 261, 132, cancel)
      button(
        reset ? '确认清除' : leaving ? '离开' : '重新开始',
        267,
        top + 261,
        132,
        () => {
          if (leaving) {
            if (r.mode === 'challenge') returnMap()
            else home()
            return
          }
          if (reset) {
            game.progress = { classic: {}, challenge: {}, sound: true, spirit: 'cat' }
            audio.setEnabled(true)
            start('classic', 1)
          } else start(r.mode, r.stageIndex)
        },
        true,
      )
    } else if (menu === 'spirits') {
      const top = panelHeading(b, '灵宠外观', 514, back, buttons)
      script(b, '仅改变外观，流派和出书概率不变', 195, top + 88, 13, '#915d63')
      for (const [i, id] of roles.entries()) {
        const x = 99 + (i % 3) * 96,
          y = top + 150 + Math.floor(i / 3) * 120
        const selected = game.spirit === id
        b.avatar(id, x, y, 66, true, selected)
        script(b, names[id], x, y + 48, 15, selected ? '#953a79' : '#603141')
        if (!game.hasSpirit(id)) {
          control(b, 'lock.png', x, y, 36)
          script(b, '经典第' + unlockStage[id] + '关解锁', x, y + 67, 11, '#945c5e')
          continue
        }
        script(b, ['物理型', '法术型', '肉盾型'][classes[id] - 1], x, y + 67, 12, '#945c5e')
        if (selected) control(b, 'selected.png', x + 27, y - 21, 28)
        buttons.push({
          x,
          y: y + 13,
          w: 96,
          h: 116,
          action: () => {
            game.selectSpirit(id)
            lastIdle = 0
            back()
          },
        })
      }
      if (game.hasSpirit('phoenix')) button((game.progress.spirit ? '' : '✓  ') + '随机 · 灵猫或神凰', 195, top + 391, 228, () => {
        delete game.progress.spirit
        game.persist()
        lastIdle = 0
        back()
      })
      button('返回', 195, top + 454, 177, back, true)
    } else if (menu === 'settings') {
      const done = game.atHome ? home : back
      const h = game.atHome ? 325 : 441
      const top = panelHeading(b, '设 置', h, done, buttons)
      let y = top + 118
      const item = (
        id: Parameters<typeof menuRow>[1],
        label: string,
        action: () => void,
        toggle?: boolean,
      ) => {
        menuRow(b, id, label, y, toggle)
        buttons.push({ x: 195, y, w: 274, h: 54, action })
        y += 58
      }
      item(
        progress.sound ? 'sound.png' : 'silent.png',
        '游戏音效',
        () => {
          progress.sound = !progress.sound
          audio.setEnabled(progress.sound)
          if (progress.sound) {
            audio.play('toggleOn')
            if (!host.eventer) audio.warmup()
          }
          game.persist()
        },
        progress.sound,
      )
      if (!game.atHome) {
        item('restart.png', '重新挑战', () => open('restart'))
        item('leave.png', r.mode === 'challenge' ? '返回地图' : '返回主页', () => open('leave'))
      }
      item('erase.png', '清除本地数据', () => open('clear'))
      button(game.atHome ? '返回主页' : '继续游戏', 195, top + h - 66, 207, done, true)
    } else if (menu === 'info' && info) {
      const lines = (info.description || '暂无技能说明').match(/.{1,16}/gu) || []
      const h = 310 + lines.length * 25
      const top = panelHeading(b, info.name, h, back, buttons)
      b.icon(info, 195, top + 131, 69)
      script(
        b,
        info.tier === 'sp' ? '特殊技能' : info.tier === 'high' ? '高级技能' : '低级技能',
        195,
        top + 190,
        14,
        '#95587d',
      )
      lines.forEach((line, i) => script(b, line, 195, top + 222 + 25 * i, 15, '#64384b', 266))
      button('知道了', 195, top + h - 57, 174, back, true)
    }
  }
  let pressed = ''
  function feedback(name: string) {
    if (pressed !== name) audio.play(name)
    pressed = ''
  }
  function buttonAt(x: number, y: number) {
    return buttons.find((b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2)
  }
  function cardAt(x: number, y: number) {
    if (y < 630 || y > 755 || x < 16 || x >= 375 || (x - 16) % 121 > 116) return -1
    return Math.floor((x - 16) / 121)
  }
  function openFromBoard(next: Menu) {
    feedback('click')
    open(next)
  }
  function tap(x: number, y: number) {
    audio.unlock()
    if (menu) {
      const btn = buttonAt(x, y)
      if (btn) {
        feedback('click')
        const selected = moon.selected
        btn.action()
        if ((menu === 'home' || menu === 'codex') && moon.selected !== selected) {
          changeStart = Date.now()
          homeAnimating = true
        }
        dirty = true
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
    if (
      game.run.mode === 'challenge' &&
      ((y > 345 && y < 383 && x > 210) || (x >= 15 && x <= 375 && y > 229 && y < 337))
    )
      return openFromBoard('details')
    if (x > 5 && x < 129 && y > 350 && y < 521) return openFromBoard('spirits')
    const i = cardAt(x, y)
    if (i >= 0) {
      const before = game.objectives
      move = game.play(i)
      if (move) {
        warningUntil = 0
        feedback('card')
        started = Date.now()
        previousRows = before
        intro = false
        dealStart = -Infinity
        counterStart = started
        counterAnimating = true
        // Keep frame-driven playback as the fallback for mini-games and locked contexts.
        const cue = !host.eventer && !host.reduced && audio.timeline()
        landed = hit = !!cue
        finished = false
        if (cue) {
          audio.land(move.result, (name: string, options?: { delay: number }) => cue(flight, name, options))
          if (move.success) cue(timing(move).hit, 'success', { combo: game.run.combo })
        }
        dirty = true
        hint = Infinity
      }
      return
    }
    if (y > 596 && y < 630 && x > 277 && x < 378) {
      feedback('reroll')
      game.reroll()
      dealStart = Date.now()
      handAnimating = true
      hint = Date.now() + 300
      dirty = true
    } else if (y > 105 && y < 176 && x < 68) openFromBoard('leave')
    else if (y > 105 && y < 176 && x > 320) openFromBoard('settings')
    else {
      info = game.run.pet.find((s, i) => Math.abs(cell(i).x - x) < 24 && Math.abs(cell(i).y - y) < 22)
      if (info) openFromBoard('info')
    }
  }
  let drag: number | undefined
  let factor = 1
  let swiped = false
  function scrollList(delta: number) {
    if (menu === 'levels') {
      map.pan(delta, height)
      buttons = []
      dirty = true
    } else if (menu === 'album' || menu === 'codex') {
      const list = menu === 'album' ? album : moon
      if (!list.pan(delta)) inertia.stop()
      paint(overlay, dialog)
    }
  }
  scene.on(PointerEvent.DOWN, (e) => {
    swiped = false
    pressed = ''
    if (!host.eventer) {
      audio.unlock()
      const x = (e.x - left) / scale,
        y = e.y / scale - offset
      // Scrollable lists must stay silent until a tap is confirmed.
      if (menu) {
        if (menu !== 'levels' && !(menu === 'codex' && e.y / scale >= height - 169) && buttonAt(x, y))
          pressed = 'click'
      } else if (!move || (finished && !move.win)) {
        if (game.run.cards[cardAt(x, y)]) pressed = 'card'
        else if (y > 596 && y < 630 && x > 277 && x < 378) pressed = 'reroll'
        else if (y > 105 && y < 176 && ((x > 5 && x < 68) || (x > 320 && x < 378))) pressed = 'click'
      }
      if (pressed) audio.play(pressed)
    }
    inertia.stop()
    drag = undefined
    factor = 1
    if (menu === 'codex' && e.y / scale >= height - 169) {
      drag = e.x
      factor = moon.dragFactor((e.x - left) / scale, height - e.y / scale)
    } else if (
      menu === 'levels' ||
      (menu === 'album' && e.y / scale > (height - album.panelHeight(height)) / 2 + album.listTop)
    ) {
      drag = e.y
    }
    if (drag !== undefined && menu !== 'levels') inertia.begin(Date.now())
  })
  scene.on(PointerEvent.MOVE, (e) => {
    if (drag === undefined) return
    const pos = menu === 'codex' ? e.x : e.y
    const distance = (drag - pos) / scale
    if (menu !== 'levels') {
      if (!swiped && Math.abs(distance) < 5) return
      swiped = true
      inertia.sample(distance * factor, Date.now())
    }
    drag = pos
    scrollList(distance * factor)
  })
  scene.on(PointerEvent.UP, () => {
    drag = undefined
    inertia.release(Date.now(), host.reduced)
  })
  if (!host.eventer && typeof window !== 'undefined')
    window.addEventListener('wheel', (e) => {
      inertia.stop()
      scrollList((menu === 'codex' ? e.deltaX || e.deltaY : e.deltaY) / scale)
    })
  scene.on(PointerEvent.TAP, (e) => !swiped && tap((e.x - left) / scale, e.y / scale - offset))
  function frame() {
    const now = Date.now(),
      age = now - started
    const drift = inertia.step(now)
    if (drift) scrollList(drift)
    const moonPage = menu === 'home' || menu === 'codex'
    const animateHome = moonPage && !host.reduced
    const gallery = menu === 'codex'
    if (!game.atHome && menu !== 'victory') {
      if (dirty || handAnimating) {
        const elapsed = menu ? Infinity : ageOf(dealStart)
        paint(hand, (b) => b.hand(game, elapsed))
        handAnimating = elapsed < 340
      }
      if (dirty || counterAnimating) {
        const elapsed = menu ? Infinity : ageOf(counterStart)
        paint(counters, (b) => b.counters(game, elapsed, previousRows, intro))
        counterAnimating = elapsed < 720
      }
    }
    if (dirty) {
      paint(
        base,
        (b) => {
          if (menu === 'ziling' || menu === 'reveal') {
            const bg = 'palace'
            const sky = b.images[bg]
            const w = Math.max(390, (height * sky.width) / sky.height)
            b.img(bg, 195, 422, w, (w * sky.height) / sky.width)
            b.c.fillStyle = '#28143999'
            b.c.fillRect(0, -offset, 390, height)
          } else if (moonPage) moon.stage(b, gallery, height, 0, animateHome ? 'sky' : 'both')
          else if (game.atHome && (menu === 'settings' || menu === 'clear' || menu === 'album')) {
            moon.stage(b, false, height, 0, 'both')
            moon.draw(b, game, false, height, [])
          } else if (!game.atHome) b.board(game)
        },
        !moonPage,
      )
      for (const l of boardLayers) l.node.visible = !game.atHome && menu !== 'reveal'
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
        for (const l of boardLayers) l.node.visible = false
        // The moving skirt extends into the star row. Cache that row above the portrait.
        const trial = game.trial
        overlay.node.visible = !!trial && !host.reduced
        if (trial && !host.reduced) paint(overlay, (b) => trialStars(b, trial.stars))
        tiles.node.visible = !host.reduced
        if (!victoryStart) victoryStart = now
        lastVictoryFrame = -Infinity
      } else paint(overlay, dialog)
      dirty = false
      tileDirty = true
    }
    if (menu) {
      if (animateHome && now - lastHomeFrame >= 32) {
        paint(tiles, (b) => moon.stage(b, gallery, height, now - homeStart, 'pet', now - changeStart))
        if (homeAnimating) {
          paint(overlay, dialog)
          homeAnimating = now - homeStart < 1040 || now - changeStart < 375
        }
        lastHomeFrame = now
      }
      if (menu === 'failure' && failureAnimating && !host.reduced) {
        paint(overlay, dialog)
        failureAnimating = now - menuStart < 290
      }
      if (menu === 'levels' && !host.reduced && now - lastMap > 50) {
        paint(overlay, dialog)
        lastMap = now
      }
      if (menu === 'album' || menu === 'reveal' || menu === 'ziling') {
        if (
          !host.reduced &&
          now - lastMap >= 32 &&
          (menu !== 'album' || now - Math.max(menuStart, album.changed) < 1030)
        ) {
          paint(overlay, dialog)
          lastMap = now
        }
        return
      }
      if (moonPage) return
      if (menu === 'victory') {
        if (!host.reduced && now - lastVictoryFrame >= 32) {
          paint(tiles, (b) => {
            const elapsed = now - victoryStart
            victoryIdle(b, elapsed, game.spirit)
            motes(b, elapsed, 155, 369)
            const primary = actions(game, height)[0]
            glint(b, primary.x, primary.y - 20, primary.w * 0.82, phase(elapsed % 4300, 350, 950))
          })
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
        audio.land(m.result)
        landed = true
      }
      if (!hit && age >= at) {
        hit = true
        if (m.success) audio.play('success', { combo: game.run.combo })
      }
      if (!finished && age >= end) {
        finished = true
        game.settleTrial()
        if (m.failed) {
          audio.play('failure')
          move = undefined
          open('failure')
          return
        }
        hint = now + 300
        if (!m.win && revealPending()) {
          move = undefined
          open('reveal')
          return
        }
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
          court(b, 'tag', 195, 320, 278, 55)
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
