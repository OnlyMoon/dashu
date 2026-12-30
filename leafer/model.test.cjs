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
test('原关卡、扩展周期和末章的开局、抽书、结算和恢复', () => {
  const store = memory(),
    game = new Game(store)
  for (const mode of ['classic', 'challenge']) {
    assert.equal(stages[mode].length, 3000)
    // Exercise every original stage and each extension pattern, then the final chapter.
    for (const stage of stages[mode]) {
      if (stage.index > 150 && stage.index <= 2990) {
        game.progress[mode][stage.index] = { bestBooks: 10, perfect: false, perfectBestBooks: null }
        continue
      }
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

test('新号仅猫灵，旧存档和随机模式都不能绕过经典通关要求', () => {
  const store = memory()
  const game = new Game(store, () => 0.99)
  assert.deepEqual(roles.filter(id => game.hasSpirit(id)), ['cat'])
  game.selectSpirit('fox')
  assert.equal(game.spirit, 'cat')
  const old = JSON.parse(store.read())
  old.progress.spirit = 'dragon'
  old.randomSpirit = 'phoenix'
  old.progress.challenge[3] = { stars: 3 }
  store.write(JSON.stringify(old))
  const resumed = new Game(store, () => 0.99)
  assert.equal(resumed.spirit, 'cat')
  assert.equal(resumed.hasSpirit('fox'), false)
  delete resumed.progress.spirit
  assert.equal(resumed.spirit, 'cat')
})

test('经典里程碑首次通关解锁，重玩不重复提示，外观跨局保存', () => {
  const store = memory()
  const game = new Game(store, () => 0.9)
  const gates = [0, 3, 15, 40, 100, 200]
  for (let n = 1; n <= 200; n++) {
    game.start('classic', n)
    assert.equal(game.newlyUnlocked, undefined)
    assert.deepEqual(roles.filter(id => game.hasSpirit(id)), roles.filter((_, i) => gates[i] < n))
    for (let i = 0; !game.won && i < 1000; i++) game.play(0)
    assert.ok(game.won)
    const id = roles[gates.indexOf(n)]
    assert.equal(game.newlyUnlocked, id)
    if (id) {
      const original = JSON.stringify(game.run)
      game.selectSpirit(id)
      assert.equal(new Game(store).spirit, id)
      assert.equal(JSON.stringify(game.run), original)
    }
  }
  game.start('classic', 3)
  assert.equal(game.spirit, 'rabbit')
  for (let i = 0; !game.won && i < 1000; i++) game.play(0)
  assert.ok(game.won)
  assert.equal(game.newlyUnlocked, undefined)
  delete game.progress.spirit
  game.start('classic', 2)
  assert.equal(game.run.attackType, 'spell')
  assert.equal(game.spirit, 'phoenix')
  assert.equal(new Game(store, () => 0).spirit, 'phoenix')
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
  assert.equal(resumed.spirit, 'cat')
  assert.equal(resumed.run.usedBooks, 1)
})

const moonOut = join(__dirname, 'dist', 'moon.cjs')
buildSync({ entryPoints: [join(__dirname, 'moon.ts')], bundle: true, platform: 'node', outfile: moonOut })
const { MoonMenu } = require(moonOut)
test('主页和图鉴共用浏览选择，横滑、锁定及返回不影响对局', () => {
  const targets = []
  const menu = new MoonMenu(
    (target) => targets.push(target),
    () => {},
  )
  const store = memory()
  const game = new Game(store, () => 0.9)
  const saved = JSON.stringify(game.run)
  const gradient = { addColorStop() {} }
  const c = new Proxy({ globalAlpha: 1 }, { get: (o, k) => o[k] ?? (() => gradient) })
  const brush = {
    c,
    avatar() {},
    img() {},
    text() {},
    images: new Proxy({}, { get: () => ({ width: 1254 }) }),
  }
  function tap(gallery, x, y, h = gallery ? 844 : 1280) {
    const unit = gallery ? 1 : 390 / 592
    const buttons = []
    menu.draw(brush, game, gallery, h * unit, buttons)
    const btn = buttons.find(
      (b) =>
        Math.abs(x * unit - b.x) <= b.w / 2 && Math.abs(y * unit + (844 - h * unit) / 2 - b.y) <= b.h / 2,
    )
    assert.ok(btn)
    btn.action()
  }
  tap(true, 120, 731)
  assert.match(menu.notice, /经典第3关/)
  assert.equal(menu.selected, 0)
  for (let i = 1; i <= 200; i++) game.progress.classic[i] = { bestBooks: 6 }
  tap(false, 460, 789)
  assert.equal(menu.selected, 1)
  tap(false, 63, 252)
  tap(true, 270, 731)
  assert.equal(menu.selected, 3)
  menu.pan(1000)
  tap(true, 345, 731)
  assert.match(menu.notice, /集齐/)
  assert.equal(menu.selected, 3)
  tap(true, 270, 731)
  assert.equal(menu.selected, 5)
  menu.pan(-1000)
  tap(true, 120, 567, 680)
  assert.equal(menu.selected, 1)
  tap(true, 34, 56)
  tap(false, 529, 252)
  tap(false, 296, 983)
  tap(false, 296, 1115)
  assert.deepEqual(targets, ['codex', 'home', 'album', 'classic', 'challenge'])
  assert.equal(JSON.stringify(game.run), saved)
  assert.equal(new Game(store).spirit, 'fox')
})

const idleOut = join(__dirname, 'dist', 'idle.cjs')
buildSync({
  entryPoints: [join(__dirname, 'victory-idle.ts')],
  bundle: true,
  platform: 'node',
  outfile: idleOut,
})
const { victoryIdle } = require(idleOut)
test('六只灵宠在主页、图鉴和结算循环播放', () => {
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
    assert.notDeepEqual(frame(0, true), frame(1220, true))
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
    entryPoints: [join(__dirname, 'ui-motion.ts')],
    bundle: true,
    platform: 'node',
    write: false,
  })
  const target = { exports: {} }
  require('node:vm').runInNewContext(entry.outputFiles[0].text, { module: target })
  const { phase, enter, pop, easeOut } = target.exports
  assert.equal(phase(80, 100, 300), 0)
  assert.equal(phase(250, 100, 300), 0.5)
  assert.equal(phase(408, 100, 300), 1)
  assert.ok(pop(0.7) > 1 && pop(0.7) < 1.12)
  assert.ok(easeOut(0.5) > 0.5)
  const c = {
    globalAlpha: 0.7,
    x: 0,
    y: 0,
    zoom: 1,
    translate(x, y) {
      this.x += x * this.zoom
      this.y += y * this.zoom
    },
    scale(x, y) {
      assert.equal(x, y)
      this.zoom *= x
    },
  }
  enter(c, 195, 691, phase(Infinity, 130, 430))
  assert.deepEqual([c.x, c.y, c.zoom, c.globalAlpha], [0, 0, 1, 0.7])
})

test('灵契仙录分三组，换书、重开和恢复不会重复计数', () => {
  const store = memory()
  const g = new Game(store)
  assert.deepEqual(
    [1, 2, 3].map((i) => g.achievements.filter((a) => a.group === i).length),
    [8, 8, 8],
  )
  assert.equal(g.achievements.filter((a) => a.done).length, 0)
  g.reroll()
  assert.equal(g.progress.ledger.books, 0)
  g.play(0)
  g.start('classic', 1)
  g.play(1)
  g.play(0)
  const again = new Game(store)
  assert.equal(again.progress.ledger.books, 3)
  assert.equal(again.progress.ledger.combo, 2)
  assert.equal(again.progress.ledger.reds, 1)
  assert.equal(again.ziling, false)
})

test('旧进度仅按已知记录补记，重复加载不增加三星次数', () => {
  const store = memory()
  const clear = { bestBooks: 6, perfect: true }
  store.write(
    JSON.stringify({ home: true, progress: { classic: { 1: clear }, challenge: { 1: clear, 7: clear } } }),
  )
  new Game(store)
  const g = new Game(store)
  assert.equal(g.progress.ledger.books, 18)
  assert.equal(g.progress.ledger.triples, 2)
  assert.equal(g.progress.ledger.reds, 2)
  assert.deepEqual(g.progress.ledger.feats, [])
})

test('最后一项自动解锁，刷新保留，不能选择限定图鉴出战', () => {
  const store = memory()
  const g = new Game(store)
  for (const mode of ['challenge', 'classic']) {
    for (const s of stages[mode].slice(0, 100)) g.progress[mode][s.index] = { bestBooks: 5, perfect: true, stars: 3 }
  }
  g.progress.ledger = {
    books: 999,
    combo: 3,
    triples: 10,
    kept: 3,
    reds: 10,
    feats: ['all', 'last', 'perfect', 'physical', 'spell', 'core'],
  }
  assert.equal(g.ziling, false)
  g.play(0)
  assert.equal(g.ziling, true)
  assert.equal(new Game(store).ziling, true)
  assert.ok(!roles.includes('ziling'))
})

test('首关保留特殊与核心，非全红三星在刷新结算后只记一次', () => {
  const store = memory()
  const g = new Game(store)
  g.start('challenge', 1)
  g.run.pet = ['高级必杀', '幸运', '高级偷袭', '高级吸血', '高级连击', '势如破竹', '遗志'].map((name) =>
    engine.makeInstance(name, 0),
  )
  g.run.specialNames = ['势如破竹']
  g.run.cards = ['高级强力', '高级再生', '高级夜战'].map((name) => engine.makeInstance(name, 0))
  // Use the same guaranteed blue replacement as the tutorial for this fixture.
  const stage = g.stage
  const original = stage.forceBlue
  try {
    stage.forceBlue = true
    assert.equal(g.play(0).win, true)
    const restored = new Game(store)
    restored.settleTrial()
    const ledger = restored.progress.ledger
    assert.equal(ledger.triples, 1)
    assert.equal(ledger.reds, 0)
    assert.equal(ledger.kept, 1)
    assert.deepEqual(ledger.feats.sort(), ['all', 'core', 'physical'])
  } finally {
    if (original === undefined) delete stage.forceBlue
    else stage.forceBlue = original
  }
})

test('经典与挑战胜利页两排按钮间距随屏高调整，末关操作不越界', () => {
  const path = join(__dirname, 'dist', 'actions.cjs')
  buildSync({ entryPoints: [join(__dirname, 'victory.ts')], bundle: true, platform: 'node', outfile: path })
  const { actions } = require(path)
  for (const mode of ['classic', 'challenge']) {
    for (const stageIndex of [1, stages[mode].length]) {
      for (const height of [680, 740, 844, 930]) {
        const [primary, ...rest] = actions({ run: { mode, stageIndex } }, height)
        assert.equal(rest.length, stageIndex === 1 ? 2 : 1)
        for (const button of rest) {
          assert.ok(button.y - primary.y >= 60)
          assert.ok(button.y + button.h / 2 <= 422 + height / 2)
        }
      }
    }
  }
})

test('图鉴与成就惯性随速度衰减，帧率不改变距离，按住和减少动效均可停止', () => {
  const path = join(__dirname, 'dist', 'inertia.cjs')
  buildSync({ entryPoints: [join(__dirname, 'inertia.ts')], bundle: true, platform: 'node', outfile: path })
  const { Inertia } = require(path)
  const motion = new Inertia()
  const flick = (step, distance) => {
    motion.begin(0)
    motion.sample(distance, 20)
    motion.release(20)
    let sum = 0
    for (let t = 20 + step; t < 1500; t += step) sum += motion.step(t)
    return sum
  }
  assert.ok(Math.abs(flick(8, 20) - flick(33, 20)) < 0.001)
  assert.ok(flick(16, 30) > flick(16, 10))
  assert.ok(flick(16, -10) < 0)
  for (const [time, reduced] of [[20, true], [200, false]]) {
    motion.begin(0)
    motion.sample(20, 20)
    motion.release(time, reduced)
    assert.equal(motion.step(300), 0)
  }
  motion.begin(0)
  motion.sample(20, 20)
  motion.release(20)
  assert.ok(motion.step(40) > motion.step(60))
  motion.begin(65)
  assert.equal(motion.step(80), 0)
})

test('300 章关号连续，经典与挑战长线里程碑独立，清档回到仅猫灵', () => {
  const path = join(__dirname, 'dist', 'milestones.cjs')
  buildSync({ entryPoints: [join(__dirname, 'achievements.ts')], bundle: true, platform: 'node', outfile: path })
  const { milestones } = require(path)
  assert.equal(stages.challengeChapters.length, 300)
  for (const [i, chapter] of stages.challengeChapters.entries()) {
    assert.equal(chapter.firstIndex, 10 * i + 1)
    assert.equal(chapter.lastIndex, 10 * i + 10)
    assert.equal(chapter.stages.length, 10)
    assert.ok(chapter.stages.every(s => s.n > s.coreHigh + s.specials && s.n <= 16))
  }
  const store = memory()
  const game = new Game(store)
  for (const mode of ['classic', 'challenge']) {
    const record = { bestBooks: 12, perfect: false, stars: 1 }
    for (let i = 1; i <= (mode === 'classic' ? 2000 : 1000); i++) game.progress[mode][i] = record
  }
  game.persist()
  const resumed = new Game(store)
  assert.equal(resumed.unlocked('classic'), 2001)
  assert.equal(resumed.unlocked('challenge'), 1001)
  assert.deepEqual(milestones(resumed.progress).map(a => a.done), [true,true,true,true,true,false,false,false])
  assert.equal(resumed.achievements.length, 24)
  resumed.progress = { classic: {}, challenge: {}, sound: true }
  resumed.start('classic', 1)
  const fresh = new Game(store)
  assert.deepEqual(roles.filter(id => fresh.hasSpirit(id)), ['cat'])
})
