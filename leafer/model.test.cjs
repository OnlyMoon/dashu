const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { join } = require('node:path')
const out = join(__dirname, 'dist', 'model.cjs')
buildSync({ entryPoints: [join(__dirname, 'model.ts')], bundle: true, platform: 'node', outfile: out })
const { Game, engine, stages } = require(out)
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
  for (const id of ['phoenix', 'fox', 'cat']) {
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
