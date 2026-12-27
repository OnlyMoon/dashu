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
