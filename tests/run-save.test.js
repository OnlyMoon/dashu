'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const data = require('../generated/cbg-skills.js');
const skillOrder = require('../config/skill-order.js');
const rules = require('../config/rules.js');
const stageApi = require('../config/stages.js');
const { createGameEngine } = require('../engine.js');
const RunSave = require('../run-save.js');

const stageData = stageApi.data;
const skills = new Map(data.skills.map((skill) => [skill.name, skill]));

function makeDeps() {
  const engine = createGameEngine({
    skills: data.skills,
    skillOrder,
    ruleConfig: rules,
    conflicts: [],
    rng: Math.random,
  });
  const maps = {
    classic: new Map(stageData.classic.map((stage) => [stage.index, stage])),
    challenge: new Map(stageData.challenge.map((stage) => [stage.index, stage])),
  };
  return {
    engine,
    skills,
    rules,
    getStage(mode, index) {
      return maps[mode] ? maps[mode].get(Number(index)) || null : null;
    },
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function challengeSnapshot(engine, stage) {
  const pet = engine.createChallengePet(stage.n, {
    specialCount: stage.specials,
    coreHigh: stage.coreHigh,
    attackType: stage.attackType,
  });
  const cards = engine.drawRound(pet, { attackType: stage.attackType });
  return {
    mode: 'challenge',
    stageIndex: stage.index,
    attackType: stage.attackType,
    pet,
    cards,
    usedBooks: 0,
    combo: 0,
    history: [],
    specialNames: pet.filter((entry) => entry.tier === 'sp').map((entry) => entry.name),
    savedAt: 1700000000000,
  };
}

test('run save: serializes and restores the current challenge round', () => {
  const deps = makeDeps();
  const stage = stageData.challenge[0];
  const snapshot = challengeSnapshot(deps.engine, stage);
  const serialized = RunSave.serialize(snapshot);
  const restored = RunSave.normalize(clone(serialized), deps);

  assert.ok(restored);
  assert.equal(restored.mode, 'challenge');
  assert.equal(restored.stageIndex, stage.index);
  assert.equal(restored.attackType, stage.attackType);
  assert.equal(restored.won, false);
  assert.equal(restored.usedBooks, 0);
  assert.equal(restored.combo, 0);
  assert.deepEqual(restored.pet.map((entry) => entry.name), snapshot.pet.map((entry) => entry.name));
  assert.deepEqual(restored.cards.map((card) => card.name), snapshot.cards.map((card) => card.name));
  assert.deepEqual(restored.specialNames, snapshot.specialNames);
  assert.equal(restored.history.length, 0);
  assert.ok(restored.cards.every((card) => card.group === 'high' && skills.has(card.name)));
  assert.ok(restored.cards.every((card) => typeof card.main === 'boolean'));
});

test('run save: restores post-book state, current cards, used books and battle log', () => {
  const deps = makeDeps();
  const stage = stageData.challenge[0];
  const before = challengeSnapshot(deps.engine, stage);
  const outcome = deps.engine.applyBook(before.pet, before.cards[0].name, 0);
  const after = {
    ...before,
    pet: outcome.pet,
    cards: deps.engine.drawRound(outcome.pet, { attackType: before.attackType }),
    usedBooks: 1,
    combo: 1,
    history: [{ ...outcome.result, n: stage.n }],
  };
  const restored = RunSave.normalize(clone(RunSave.serialize(after)), deps);

  assert.ok(restored);
  assert.equal(restored.usedBooks, 1);
  assert.equal(restored.combo, 1);
  assert.deepEqual(restored.pet.map((entry) => entry.name), outcome.pet.map((entry) => entry.name));
  assert.deepEqual(
    restored.pet.map((entry) => entry.enteredRound),
    outcome.pet.map((entry) => entry.enteredRound)
  );
  assert.deepEqual(restored.cards.map((card) => card.name), after.cards.map((card) => card.name));
  assert.equal(restored.history.length, 1);
  assert.equal(restored.history[0].applied.name, outcome.result.applied.name);
  assert.equal(restored.history[0].lost.name, outcome.result.lost.name);
  assert.equal(restored.history[0].primary, outcome.result.primary);
  assert.equal(restored.history[0].n, stage.n);
});

test('run save: keeps a won round as a win and rejects cards left in hand', () => {
  const deps = makeDeps();
  const stage = stageData.classic[0];
  const pet = deps.engine.sortPet(
    ['高级必杀', '高级连击', '高级偷袭', '高级吸血'].map((name) => deps.engine.makeInstance(name, 0))
  );
  const snapshot = {
    mode: 'classic',
    stageIndex: stage.index,
    pet,
    cards: [],
    usedBooks: 2,
    combo: 0,
    history: [],
    specialNames: [],
  };
  const restored = RunSave.normalize(clone(RunSave.serialize(snapshot)), deps);
  assert.ok(restored);
  assert.equal(restored.won, true);
  assert.deepEqual(restored.cards, []);

  const orphanCards = deps.engine.drawRound(pet);
  const withCards = RunSave.normalize(
    clone(RunSave.serialize({ ...snapshot, cards: orphanCards })),
    deps
  );
  assert.equal(withCards, null);
});

test('run save: restores the attack type and rejects cards from the other attack type', () => {
  const deps = makeDeps();
  const spellStage = stageData.challenge[1];
  const snapshot = challengeSnapshot(deps.engine, spellStage);
  const restored = RunSave.normalize(clone(RunSave.serialize(snapshot)), deps);
  assert.ok(restored);
  assert.equal(restored.attackType, 'spell');
  assert.ok(restored.cards.every((card) => card.category === 'spell' || card.category === 'support'));

  const physicalBook = data.skills.find((skill) => skill.tier === 'high' && skill.category === 'physical');
  const mixed = clone(RunSave.serialize(snapshot));
  mixed.cards[0] = physicalBook.name;
  assert.equal(RunSave.normalize(mixed, deps), null);

  const mismatchedType = clone(RunSave.serialize(snapshot));
  mismatchedType.attackType = 'physical';
  assert.equal(RunSave.normalize(mismatchedType, deps), null);

  const mixedPet = clone(RunSave.serialize(snapshot));
  const nonHighIndex = mixedPet.pet.findIndex((entry) => skills.get(entry.name).tier !== 'high');
  mixedPet.pet[nonHighIndex].name = physicalBook.name;
  assert.equal(RunSave.normalize(mixedPet, deps), null);
});

test('run save: enforces the four AOE same-type group', () => {
  const deps = makeDeps();
  const spellStage = stageData.challenge[1];
  const snapshot = challengeSnapshot(deps.engine, spellStage);

  const twoInPet = clone(RunSave.serialize(snapshot));
  const nonHighIndices = twoInPet.pet
    .map((entry, index) => (skills.get(entry.name).tier !== 'high' ? index : -1))
    .filter((index) => index >= 0);
  twoInPet.pet[nonHighIndices[0]].name = '地狱烈火';
  twoInPet.pet[nonHighIndices[1]].name = '奔雷咒';
  assert.equal(RunSave.normalize(twoInPet, deps), null);

  const twoInHand = clone(RunSave.serialize(snapshot));
  twoInHand.cards = ['地狱烈火', '奔雷咒', '高级遗志'];
  assert.equal(RunSave.normalize(twoInHand, deps), null);

  const petAndHand = clone(RunSave.serialize(snapshot));
  const index = petAndHand.pet.findIndex((entry) => skills.get(entry.name).tier !== 'high');
  petAndHand.pet[index].name = '地狱烈火';
  petAndHand.cards = ['奔雷咒', '高级遗志', '高级反震'];
  assert.equal(RunSave.normalize(petAndHand, deps), null);
});

test('run save: enforces support books matching the attack type', () => {
  const deps = makeDeps();
  const stage = stageData.challenge[0];
  const snapshot = challengeSnapshot(deps.engine, stage);
  const spellOnlySupport = data.skills.find((skill) => (
    skill.tier === 'high'
    && skill.category === 'support'
    && skill.types.length === 1
    && skill.types[0] === 'spell'
  ));
  assert.ok(spellOnlySupport);

  const badCard = clone(RunSave.serialize(snapshot));
  badCard.cards[0] = spellOnlySupport.name;
  assert.equal(RunSave.normalize(badCard, deps), null);

  const badPet = clone(RunSave.serialize(snapshot));
  const index = badPet.pet.findIndex((entry) => skills.get(entry.name).tier !== 'high');
  badPet.pet[index].name = spellOnlySupport.name;
  assert.equal(RunSave.normalize(badPet, deps), null);
});

test('run save: filters malformed history entries but keeps valid ones', () => {
  const deps = makeDeps();
  const stage = stageData.challenge[0];
  const snapshot = challengeSnapshot(deps.engine, stage);
  const outcome = deps.engine.applyBook(snapshot.pet, snapshot.cards[0].name, 0);
  const good = { ...outcome.result, n: stage.n };
  const restored = RunSave.normalize(
    clone(RunSave.serialize({
      ...snapshot,
      usedBooks: 1,
      history: [
        good,
        { ...good, n: stage.n + 1 },
        { ...good, applied: { name: '不存在的技能' } },
        { ...good, lost: null },
        null,
      ],
    })),
    deps
  );

  assert.ok(restored);
  assert.equal(restored.history.length, 1);
  assert.equal(restored.history[0].applied.name, outcome.result.applied.name);
});

test('run save: rejects corrupt, stale or inconsistent round data', () => {
  const deps = makeDeps();
  const stage = stageData.challenge[0];
  const base = clone(RunSave.serialize(challengeSnapshot(deps.engine, stage)));
  assert.ok(RunSave.normalize(clone(base), deps));

  const cases = [
    (value) => { value.version = 999; },
    (value) => { value.mode = 'tutorial'; },
    (value) => { value.stageIndex = 9999; },
    (value) => { value.pet.pop(); },
    (value) => { value.pet[1].name = value.pet[0].name; },
    (value) => { value.pet[0].name = '不存在的技能'; },
    (value) => { value.cards.pop(); },
    (value) => { value.cards[1] = value.cards[0]; },
    (value) => {
      value.cards[0] = value.pet.find((entry) => skills.get(entry.name).tier === 'high').name;
    },
    (value) => { value.specialNames = []; },
    (value) => { value.specialNames = ['不存在的特殊技能']; },
    (value) => { value.cards = 'not-an-array'; },
  ];

  for (const mutate of cases) {
    const bad = clone(base);
    mutate(bad);
    assert.equal(RunSave.normalize(bad, deps), null);
  }

  assert.equal(RunSave.normalize(null, deps), null);
  assert.equal(RunSave.normalize({ version: 1 }, deps), null);
  assert.equal(RunSave.normalize(base, null), null);
});

test('挑战存档区分旧局与新目标，非全红成功与失败均可恢复且无手牌', () => {
  const deps = makeDeps();
  const snapshot = challengeSnapshot(deps.engine, stageData.challenge[0]);
  const old = RunSave.serialize(snapshot);
  assert.equal(RunSave.normalize(old, deps).legacy, true);
  snapshot.initialCore = snapshot.pet.filter(s => s.tier === 'high').map(s => s.name);
  snapshot.pet[snapshot.pet.findIndex(s => s.tier === 'low' || s.tier === 'weak')] =
    deps.engine.makeInstance(snapshot.cards[0].name, 1);
  Object.assign(snapshot, { usedBooks: 1, cards: [], settled: true });
  const saved = RunSave.serialize(snapshot);
  assert.equal(RunSave.normalize(saved, deps).won, true);
  assert.equal(RunSave.normalize(saved, deps).settled, true);
  assert.equal(RunSave.normalize({ ...saved, initialCore: [] }, deps), null);
  const stage = stageData.challenge[3];
  const failed = challengeSnapshot(deps.engine, stage);
  failed.initialCore = failed.pet.filter(s => s.tier === 'high').map(s => s.name);
  failed.usedBooks = stage.maxBooks;
  failed.cards = [];
  assert.equal(RunSave.normalize(RunSave.serialize(failed), deps).failed, true);
});

test('经典模式仍以全红判胜，挑战目标与用书次数不会影响经典续局', () => {
  const deps = makeDeps();
  const stage = stageData.classic[0];
  const { attackType, coreHigh, n } = stage;
  const pet = deps.engine.createChallengePet(n, { specialCount: 0, coreHigh, attackType });
  const cards = deps.engine.drawRound(pet, { attackType });
  const snapshot = { mode: 'classic', stageIndex: 1, attackType, pet, cards, usedBooks: 100 };
  const run = RunSave.normalize(RunSave.serialize(snapshot), deps);
  assert.equal(run.won, false);
  assert.equal(run.failed, false);
  const red = pet.filter(s => s.tier === 'high').concat(cards.slice(0, n - coreHigh));
  const end = RunSave.normalize(RunSave.serialize({ ...snapshot, pet: red, cards: [] }), deps);
  assert.equal(end.won, true);
});

test('旧局按新红书目标达标时清空手牌，已结束的旧局保留原判定', () => {
  const deps = makeDeps();
  for (const finished of [false, true]) {
    const snapshot = challengeSnapshot(deps.engine, stageData.challenge[finished ? 0 : 1]);
    snapshot.initialCore = snapshot.pet.filter(s => s.tier === 'high').map(s => s.name);
    const index = snapshot.pet.findIndex(s => finished ? s.tier === 'sp' : deps.engine.isBlueTier(s.tier));
    snapshot.pet[index] = deps.engine.makeInstance(snapshot.cards[0].name, 1);
    snapshot.usedBooks = 1;
    snapshot.cards = finished ? [] : deps.engine.drawRound(snapshot.pet, { attackType: snapshot.attackType });
    const saved = RunSave.serialize({ ...snapshot, settled: finished });
    assert.equal(saved.goalVersion, 2);
    const restored = RunSave.normalize({ ...saved, goalVersion: 1 }, deps);
    assert.equal(restored.won, true);
    assert.equal(restored.settled, finished);
    assert.deepEqual(restored.cards, []);
    assert.equal(RunSave.normalize(RunSave.serialize(restored), deps).won, true);
  }
});
