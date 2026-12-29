const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, validate, coreNames } = require('../config/goals');
const stages = require('../config/stages').data.challenge;
const stage = stages[3];
const initialCore = coreNames(stage);
const high = name => ({ name, tier: 'high', enteredRound: 0 });
const special = { name: '灵', tier: 'sp' };
const run = { initialCore, specialNames: ['灵', '羽'], usedBooks: stage.maxBooks,
  pet: [...initialCore.map(high), high('甲'), high('乙'), special] };

test('最后一本成功优先，特殊不计高级，特殊与次数失败分别判断', () => {
  assert.equal(evaluate(stage, run).stars, 2);
  const pet = [...run.pet.slice(0, 5), special, { tier: 'weak' }];
  assert.equal(evaluate(stage, { ...run, pet }).reason, '用书次数已耗尽');
  assert.equal(evaluate(stage, { ...run, pet: pet.slice(0, 5), usedBooks: 1 }).failed, true);
  assert.equal(evaluate(stage, { ...run, pet, usedBooks: 8 }).failed, false);
  assert.equal(evaluate(stage, { ...run, pet, usedBooks: 8 }).required[0].actual, 5);
});
test('非全红可过，指定书缺失时全红也不算，旧局沿用无蓝书', () => {
  const pet = [...run.pet.slice(0, 6), { tier: 'weak' }];
  assert.equal(evaluate(stages[0], { pet }).won, true);
  assert.equal(evaluate(stages[0], { pet, legacy: true }).won, false);
  assert.equal(evaluate(stages[2], { pet: run.pet }).won, false);
  assert.equal(evaluate(stages[2], { pet: run.pet, legacy: true }).won, true);
});
test('重新打入的核心不算开局保留，可选失败不影响通关', () => {
  const pet = run.pet.map(s => ({ ...s, enteredRound: 1 }));
  assert.equal(evaluate(stage, { ...run, pet }).stars, 1);
  const goals = [{ type: 'preserveInitialCore', count: 1 }];
  assert.equal(evaluate({ ...stage, goals }, { ...run, pet }).failed, true);
});
test('校验流派、互斥、开局、容量与最少用书', () => {
  const check = (...skills) => validate({ ...stage, starGoals: [], goals: [{ type: 'hasSkills', skills }] });
  stages.filter(s => s.goals).forEach(validate);
  check('地狱烈火');
  assert.throws(() => check('高级夜战'), /不可用/);
  assert.throws(() => check('地狱烈火', '水漫金山'), /互斥/);
  assert.throws(() => check(initialCore[0]), /开局/);
  assert.throws(() => validate({ ...stage, maxBooks: 1 }), /不足/);
  assert.throws(() => validate({ ...stage, specials: 0 }), /不足/);
});

test('失败不解锁，重玩只改进记录，最后一关不越界', () => {
  const { updateProgress } = require('../config/goals');
  const start = { clears: {}, unlocked: 1 };
  assert.equal(updateProgress(start, 1, 100, 6, { won: false }), start);
  const first = updateProgress(start, 1, 100, 6, { won: true, stars: 3 });
  assert.equal(first.unlocked, 2);
  const retry = updateProgress(first, 1, 100, 4, { won: true, stars: 1 });
  assert.deepEqual(retry.clears[1], { bestBooks: 4, stars: 3, perfect: true, perfectBestBooks: 6 });
  assert.equal(updateProgress(retry, 100, 100, 8, { won: true, stars: 1 }).unlocked, 100);
});

test('清蓝进度按技能分格，复合目标按达标项分格', () => {
  const pet = [...run.pet, { tier: 'weak' }, { tier: 'low' }];
  assert.deepEqual(evaluate(stages[99], { pet }).meter, { label: '清蓝进度', value: 7, total: 9 });
  assert.deepEqual(evaluate(stage, { ...run, pet: pet.slice(0, 6) }).meter,
    { label: '必达条件', value: 1, total: 2 });
});
