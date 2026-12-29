const test = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, validate, coreNames, objectiveRows } = require('../config/goals');
const stages = require('../config/stages').data.challenge;
const stage = stages[3];
const initialCore = coreNames(stage);
const high = name => ({ name, tier: 'high', enteredRound: 0 });
const special = { name: '灵', tier: 'sp' };
const run = { initialCore, specialNames: ['灵', '羽'], usedBooks: stage.maxBooks,
  pet: [...initialCore.map(high), high('甲'), high('乙'), special] };

test('最后一本成功优先，特殊计入红书，特殊与次数失败分别判断', () => {
  assert.equal(evaluate(stage, run).stars, 2);
  const pet = [...run.pet.slice(0, 5), special, { tier: 'weak' }];
  assert.equal(evaluate(stage, { ...run, pet }).reason, '用书次数已耗尽');
  assert.equal(evaluate(stage, { ...run, pet: pet.slice(0, 5), usedBooks: 1 }).failed, true);
  assert.equal(evaluate(stage, { ...run, pet, usedBooks: 8 }).failed, false);
  assert.equal(evaluate(stage, { ...run, pet, usedBooks: 8 }).required[0].actual, 6);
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
  assert.throws(() => validate({ ...stages[1], goals: [{ type: 'highCount', count: 7 }], maxBooks: 1 }), /不足/);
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
  assert.deepEqual(evaluate(stage, { ...run, pet: pet.slice(1, 8) }).meter,
    { label: '必达条件', value: 1, total: 2 });
});

test('经典单行，挑战每关展示全部加星条件，最多三行', () => {
  const classic = objectiveRows(null, 2, 4);
  assert.equal(classic.length, 1);
  assert.equal(classic[0].value, '2 / 4');
  for (const s of stages) {
    const verdict = evaluate(s, run);
    const rows = objectiveRows(verdict);
    assert.equal(rows.length, 1 + verdict.optional.length);
    assert.ok(rows.length <= 3);
    assert.equal(rows[0].done, verdict.won);
  }
  const legacy = objectiveRows(evaluate(stages[99], { pet: [{ tier: 'weak' }] }));
  assert.equal(legacy[0].value, '剩 1 本');
  assert.equal(legacy[1].title, '+2 星');
  assert.match(objectiveRows(evaluate(stages[2], run))[0].body, /高级夜战/);
});

test('通关用书上限与加星用书条件各自更新，超出加星限制仍能过关', () => {
  const rows = objectiveRows(evaluate(stage, run));
  assert.deepEqual(rows.map(r => r.title), ['通关', '+1 星', '+1 星']);
  assert.deepEqual(rows.map(r => r.done), [true, true, false]);
  assert.equal(rows[0].value, '余 0 本');
  assert.match(rows[0].body, /红书 7\/7 · 特殊 ≥ 1 ✓/);
  assert.equal(rows[1].value, '现有 4 个');
  assert.equal(rows[2].body, '7 本内通关');
  assert.equal(rows[2].missed, true);
});

test('四个高级和两个特殊算六红，保留特殊另计，替换特殊不增加红书数', () => {
  const pet = [...initialCore.map(high), special, { name: '羽', tier: 'sp' }, { tier: 'low' }];
  const start = evaluate(stage, { ...run, pet, usedBooks: 0 });
  assert.deepEqual(start.required.map(r => r.actual), [6, 2]);
  assert.equal(start.won, false);
  pet[5] = high('甲');
  const replaced = evaluate(stage, { ...run, pet, usedBooks: 1 });
  assert.deepEqual(replaced.required.map(r => r.actual), [6, 1]);
  assert.equal(replaced.won, false);
  pet[6] = high('乙');
  assert.equal(evaluate(stage, { ...run, pet }).won, true);
  pet[4] = high('丙');
  assert.equal(evaluate(stage, { ...run, pet }).failed, true);
  assert.throws(() => validate({ ...stage, goals: [{ type: 'highCount', count: 6 }] }), /开局/);
  assert.throws(() => validate({ ...stage, goals: [{ type: 'highCount', count: 8 }] }), /不足/);
});
