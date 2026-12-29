const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { join } = require('node:path')
const out = join(__dirname, 'dist', 'model.cjs')
buildSync({ entryPoints: [join(__dirname, 'model.ts')], bundle: true, platform: 'node', outfile: out })
const { Game, engine, stages, roles } = require(out)
function memory() {
  let value = null
  return {
    read: () => value,
    write: (next) => {
      value = next
    },
  }
}
test('经典第一关必顶两蓝，按引擎排序，保存并恢复', () => {
  const store = memory()
  const game = new Game(store)
  const old = game.run.cards.map((c) => c.name)
  game.reroll()
  assert.ok(game.run.cards.every((c) => !old.includes(c.name)))
  assert.equal(game.play(1).success, true)
  const resumed = new Game(store)
  assert.deepEqual(resumed.run.pet, game.run.pet)
  assert.deepEqual(
    resumed.run.cards.map((c) => c.name),
    game.run.cards.map((c) => c.name),
  )
  assert.equal(resumed.play(2).win, true)
  assert.equal(resumed.run.combo, 2)
  assert.equal(resumed.best, 2)
  assert.equal(resumed.play(0), undefined)
  const won = new Game(store)
  assert.equal(won.won, true)
  assert.equal(won.unlocked('classic'), 2)
  won.start('classic', 3)
  assert.equal(won.stage.index, 1)
})
test('全部关卡的开局、抽书、结算和恢复', () => {
  const store = memory(),
    game = new Game(store)
  for (const mode of ['classic', 'challenge']) {
    for (const stage of stages[mode]) {
      game.start(mode, stage.index)
      assert.equal(game.stage, stage)
      assert.equal(game.run.pet.length, stage.n)
      assert.equal(game.run.cards.length, 3)
      assert.equal(game.run.specialNames.length, stage.specials)
      const { result, old } = game.play(0)
      assert.equal(old[result.lostOldIndex].name, result.lost.name)
      assert.equal(game.run.pet[result.addedIndex].name, result.applied.name)
      assert.deepEqual(game.run.pet, engine.sortPet(game.run.pet))
      const restored = new Game(store)
      assert.equal(restored.stage, stage)
      assert.deepEqual(restored.run.pet, game.run.pet)
      game.progress[mode][stage.index] = { bestBooks: 10, perfect: false, perfectBestBooks: null }
    }
  }
})

const shakeOut = join(__dirname, 'dist', 'shake.cjs')
buildSync({ entryPoints: [join(__dirname, 'shake.ts')], bundle: true, platform: 'node', outfile: shakeOut })
const { shake } = require(shakeOut)

test('覆盖只震技能格，三连起独立叠加打书台横震，逐段匹配原版 CSS', () => {
  const panel = [0, -1.5, 3, -4, 4, -4, 4, -4, 3, -1.5, 0]
  const grid = [
    [0, 0, 0],
    [-1.33, 0.67, -0.067],
    [2, -1, 0.08],
    [-2.33, 1, -0.093],
    [2.33, -0.67, 0.093],
    [-2.33, 1, -0.093],
  ]
  panel.forEach((dx, i) => {
    const [x, y, degrees] = grid[Math.min(i, 10 - i)]
    assert.deepEqual(shake(i * 44, i * 42, 2), { panel: 0, x, y, degrees })
    assert.deepEqual(shake(i * 44, i * 42, 3), { panel: dx, x, y, degrees })
    assert.deepEqual(shake(-1, i * 42, 5), { panel: dx, x: 0, y: 0, degrees: 0 })
  })
  assert.deepEqual(shake(441, 421, 3), shake(-1, -1, 0))
})

test('灵猫和神凰按局随机，手选、刷新和通关不重抽，流派独立', () => {
  const store = memory()
  const rolls = [0.499, 0.5]
  const game = new Game(store, () => rolls.shift())
  assert.equal(game.spirit, 'cat')
  const original = JSON.stringify(game.run)
  for (const id of roles) {
    game.progress.spirit = id
    game.persist()
    assert.equal(new Game(store).spirit, id)
    assert.equal(JSON.stringify(game.run), original)
  }
  delete game.progress.spirit
  game.play(0)
  game.play(1)
  assert.equal(new Game(store, () => 0.9).spirit, 'cat')
  game.start('classic', 2)
  assert.equal(game.run.attackType, 'spell')
  assert.equal(game.spirit, 'phoenix')
  assert.equal(new Game(store, () => 0).spirit, 'phoenix')
  assert.equal(rolls.length, 0)
  const old = JSON.parse(store.read())
  delete old.randomSpirit
  store.write(JSON.stringify(old))
  assert.equal(new Game(store, () => 0).spirit, 'cat')
  assert.equal(new Game(store, () => 1).spirit, 'cat')
})

test('首次进入主页，已开局存档直接续玩', () => {
  const store = memory()
  const game = new Game(store, () => 0.9, true)
  assert.equal(game.atHome, true)
  assert.equal(JSON.parse(store.read()).run, null)
  game.start('classic', 1)
  game.play(0)
  const resumed = new Game(store, () => 0, true)
  assert.equal(resumed.atHome, false)
  assert.equal(resumed.spirit, 'phoenix')
  assert.equal(resumed.run.usedBooks, 1)
})

const moonOut = join(__dirname, 'dist', 'moon.cjs')
buildSync({ entryPoints: [join(__dirname, 'moon.ts')], bundle: true, platform: 'node', outfile: moonOut })
const { MoonMenu } = require(moonOut)
test('主页和图鉴共用浏览选择，分类、锁定及返回不影响对局', () => {
  const targets = []
  const menu = new MoonMenu(
    (target) => targets.push(target),
    () => {},
  )
  const store = memory()
  const game = new Game(store, () => 0.9)
  const saved = store.read()
  const gradient = { addColorStop() {} }
  const c = new Proxy({ globalAlpha: 1 }, { get: (o, k) => o[k] ?? (() => gradient) })
  const brush = { c, avatar() {}, img() {}, images: new Proxy({}, { get: () => ({ width: 1254 }) }) }
  function tap(gallery, x, y, h = 1280) {
    const unit = 390 / (gallery ? 960 : 592)
    const buttons = []
    menu.draw(brush, game, gallery, h * unit, buttons)
    const btn = buttons.find(
      (b) =>
        Math.abs(x * unit - b.x) <= b.w / 2 && Math.abs(y * unit + (844 - h * unit) / 2 - b.y) <= b.h / 2,
    )
    assert.ok(btn)
    btn.action()
  }
  tap(false, 460, 789)
  assert.equal(menu.selected, 1)
  tap(false, 63, 252)
  tap(true, 301, 473)
  assert.equal(menu.selected, 3)
  tap(true, 301, 860)
  assert.match(menu.notice, /尚未解锁/)
  assert.equal(menu.selected, 3)
  tap(true, 50, 445)
  assert.equal(menu.selected, 2)
  tap(true, 51, 163)
  tap(true, 923, 650)
  assert.equal(menu.selected, 1)
  tap(true, 57, 65, 2080)
  tap(false, 296, 983)
  tap(false, 296, 1115)
  assert.deepEqual(targets, ['codex', 'home', 'classic', 'challenge'])
  assert.equal(store.read(), saved)
})

const idleOut = join(__dirname, 'dist', 'idle.cjs')
buildSync({
  entryPoints: [join(__dirname, 'victory-idle.ts')],
  bundle: true,
  platform: 'node',
  outfile: idleOut,
})
const { victoryIdle } = require(idleOut)
test('六只灵宠在主页和结算循环播放，图鉴保持静态', () => {
  const menu = new MoonMenu(
    () => {},
    () => {},
  )
  assert.equal(roles.length, 6)
  for (const [i, role] of roles.entries()) {
    const key = role === 'cat' ? 'victoryParts' : role + 'Parts'
    menu.selected = i
    const frame = (elapsed, gallery) => {
      const poses = []
      const images = { [key]: {} }
      const c = new Proxy(
        {
          globalAlpha: 1,
          drawImage(image, ...args) {
            if (image === images[key]) poses.push(['part', ...args])
          },
          rotate(angle) {
            poses.push(['rotate', angle])
          },
          transform(...args) {
            poses.push(['transform', ...args])
          },
          createLinearGradient() {
            return { addColorStop() {} }
          },
        },
        { get: (o, k) => o[k] ?? (() => {}) },
      )
      const b = { c, images, img() {} }
      if (gallery === undefined) victoryIdle(b, elapsed, role)
      else menu.stage(b, gallery, 844, elapsed)
      assert.ok(poses.some((p) => p[0] === 'part'))
      return poses
    }
    assert.deepEqual(frame(0, true), frame(1220, true))
    assert.notDeepEqual(frame(0, false), frame(1220, false))
    assert.deepEqual(frame(1220, false), frame(6020, false))
    assert.notDeepEqual(frame(0), frame(1220))
    assert.deepEqual(frame(1220), frame(6020))
    if (role !== 'cat') {
      const parts = (ms) => frame(ms).filter((p) => p[0] === 'part').length
      assert.equal(parts(1220), parts(0) + 1)
      assert.ok(frame(1220).filter((p) => p[0] === 'transform').length >= 5)
    }
  }
})

test('整轮待机固定躯干和脸部，仅部件沿关节运动', () => {
  const seated = require('./seated.json')
  const cat = require('./victory-parts.json')
  for (const role of roles) {
    const frames = role === 'cat' ? cat : seated[role]
    const fixed = role === 'cat' ? ['head', 'dress', 'book'] : ['body']
    const moving = role === 'cat' ? ['paw', 'curlL', 'sleeveL'] : ['curl', 'sleeve', 'tassel', 'accent']
    const poses = new Map([...fixed, ...moving].map((id) => [id, new Set()]))
    const image = {}
    const images = { [role === 'cat' ? 'victoryParts' : role + 'Parts']: image }
    let transforms = []
    const stack = []
    const c = new Proxy(
      {
        globalAlpha: 1,
        save() {
          stack.push(transforms.slice())
        },
        restore() {
          transforms = stack.pop()
        },
        drawImage(img, u, v, ...rect) {
          if (img !== image) return
          for (const [id, samples] of poses) {
            if (frames[id][0] === u && frames[id][1] === v) samples.add(JSON.stringify([transforms, rect]))
          }
        },
        createLinearGradient() {
          return { addColorStop() {} }
        },
      },
      {
        get: (obj, k) =>
          obj[k] ??
          ((...args) => {
            if (['rotate', 'scale', 'translate', 'transform'].includes(k)) transforms.push([k, ...args])
          }),
      },
    )
    for (let ms = 0; ms < 4800; ms += 120) victoryIdle({ c, images, img() {} }, ms, role)
    for (const id of fixed) assert.equal(poses.get(id).size, 1, role + ' ' + id)
    for (const id of moving) assert.ok(poses.get(id).size > 10, role + ' ' + id)
    assert.equal(stack.length, 0)
  }
})

test('挑战首关非全红过关，结算与恢复只记一次，老记录保留', () => {
  const store = memory()
  const game = new Game(store)
  game.start('challenge', 1)
  const index = game.run.pet.findIndex((s) => engine.isBlueTier(s.tier))
  game.run.pet[index] = engine.makeInstance(game.run.cards[0].name, 1)
  game.run.cards = []
  game.run.usedBooks = 1
  assert.equal(game.trial.won, true)
  assert.equal(engine.blueCount(game.run.pet), 1)
  game.persist()
  const restored = new Game(store)
  assert.equal(restored.unlocked('challenge'), 2)
  assert.equal(restored.progress.challenge[1].stars, 3)
  assert.equal(restored.run.settled, true)
  const previous = store.read()
  restored.settleTrial()
  restored.reroll()
  assert.equal(store.read(), previous)
  assert.equal(restored.play(0), undefined)
  const old = JSON.parse(previous)
  delete old.progress.challenge[1].stars
  old.run = null
  store.write(JSON.stringify(old))
  assert.equal(new Game(store).progress.challenge[1].stars, 3)
})

test('挑战次数耗尽后恢复失败结算，不解锁且可重新开始', () => {
  const store = memory(),
    game = new Game(store)
  for (let i = 1; i < 4; i++)
    game.progress.challenge[i] = { bestBooks: 5, perfect: false, perfectBestBooks: null }
  game.start('challenge', 4)
  game.run.usedBooks = game.stage.maxBooks
  game.run.cards = []
  game.persist()
  const restored = new Game(store)
  assert.equal(restored.trial.failed, true)
  assert.equal(restored.unlocked('challenge'), 4)
  assert.equal(restored.progress.challenge[1].stars, 1)
  assert.equal(restored.play(0), undefined)
  restored.start('challenge', 4)
  assert.equal(restored.trial.failed, false)
  assert.equal(restored.run.cards.length, 3)
})

test('界面补间在起止帧钳位，减少动效时直接显示最终状态', () => {
  const entry = buildSync({
    entryPoints: [join(__dirname, 'ui-motion.ts')], bundle: true, platform: 'node', write: false,
  })
  const target = { exports: {} }
  require('node:vm').runInNewContext(entry.outputFiles[0].text, { module: target })
  const { phase, enter, pop, easeOut } = target.exports
  assert.equal(phase(80, 100, 300), 0)
  assert.equal(phase(250, 100, 300), .5)
  assert.equal(phase(408, 100, 300), 1)
  assert.ok(pop(.7) > 1 && pop(.7) < 1.12)
  assert.ok(easeOut(.5) > .5)
  const c = {
    globalAlpha: .7, x: 0, y: 0, zoom: 1,
    translate(x,y) { this.x += x * this.zoom; this.y += y * this.zoom },
    scale(x,y) { assert.equal(x,y); this.zoom *= x },
  }
  enter(c, 195, 691, phase(Infinity, 130, 430))
  assert.deepEqual([c.x,c.y,c.zoom,c.globalAlpha],[0,0,1,.7])
})
