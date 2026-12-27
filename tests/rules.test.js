'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const data = require('../generated/cbg-skills.js');
const iconAtlas = require('../generated/icon-atlas.json');
const skillOrder = require('../config/skill-order.js');
const rules = require('../config/rules.js');
const conflicts = require('../config/conflicts.js');
const stageApi = require('../config/stages.js');
const bookCategories = require('../config/book-categories.js');
const { createGameEngine } = require('../engine.js');

const stageData = stageApi.data;

function makeEngine(overrides = {}) {
  return createGameEngine({
    skills: data.skills,
    skillOrder,
    ruleConfig: rules,
    conflicts: [],
    rng: Math.random,
    ...overrides,
  });
}

function fixedRng(value) {
  return () => value;
}

function petFrom(e, names, enteredRound = 0) {
  return e.sortPet(names.map((name) => e.makeInstance(name, enteredRound)));
}

function fixedTargetEngine(t, n) {
  return makeEngine({ rng: fixedRng((t + 0.5) / n), conflicts: [] });
}

test('cbg data: 170 skills, levels, order and icon-atlas mapping complete', () => {
  assert.equal(data.skills.length, 170);
  assert.equal(new Set(data.skills.map((s) => s.name)).size, 170);
  assert.equal(skillOrder.length, 170);
  assert.equal(new Set(skillOrder).size, 170);
  assert.equal(iconAtlas.count, 170);
  assert.equal(Object.keys(iconAtlas.positions).length, 170);
  assert.ok(fs.existsSync(path.join(__dirname, '..', iconAtlas.url)), 'icon atlas image exists');
  assert.deepEqual(data.iconAtlas, {
    url: iconAtlas.url,
    columns: iconAtlas.columns,
    rows: iconAtlas.rows,
    tile: iconAtlas.tile,
    gap: iconAtlas.gap,
    padding: iconAtlas.padding,
    width: iconAtlas.width,
    height: iconAtlas.height,
  });
  assert.equal(iconAtlas.width, iconAtlas.padding * 2 + iconAtlas.columns * iconAtlas.tile
    + (iconAtlas.columns - 1) * iconAtlas.gap);
  assert.equal(iconAtlas.height, iconAtlas.padding * 2 + iconAtlas.rows * iconAtlas.tile
    + (iconAtlas.rows - 1) * iconAtlas.gap);
  const iconIndices = new Set();
  for (const skill of data.skills) {
    assert.ok(Number.isInteger(skill.icon), `icon index for ${skill.name}`);
    assert.equal(iconAtlas.positions[skill.name], skill.icon);
    iconIndices.add(skill.icon);
    assert.ok(skillOrder.includes(skill.name), `order for ${skill.name}`);
  }
  assert.equal(iconIndices.size, 170);
  const counts = data.tiers;
  assert.deepEqual(counts, { low: 56, weak: 5, high: 46, sp: 63 });
});

test('high book categories: 46 high books split into physical / spell / support', () => {
  const high = data.skills.filter((skill) => skill.tier === 'high');
  assert.equal(high.length, 46);
  for (const skill of high) {
    assert.ok(['physical', 'spell', 'support'].includes(skill.category), `category for ${skill.name}`);
    assert.ok(Array.isArray(skill.types) && skill.types.length > 0, `types for ${skill.name}`);
    assert.ok(skill.types.every((type) => ['physical', 'spell'].includes(type)), `valid types for ${skill.name}`);
  }
  assert.deepEqual(data.categories, { physical: 12, spell: 9, support: 25 });
  assert.deepEqual(data.supportTypes, { physicalOnly: 2, spellOnly: 9, both: 14 });
  assert.equal(Object.keys(bookCategories.HIGH_BOOK_CATEGORIES).length, 46);
  for (const skill of data.skills) {
    if (skill.tier !== 'high') {
      assert.equal(skill.category, null, `non-high category for ${skill.name}`);
      assert.equal(skill.types, null, `non-high types for ${skill.name}`);
    }
  }
  for (const name of ['高级必杀', '高级连击', '高级偷袭', '高级吸血']) {
    assert.equal(high.find((skill) => skill.name === name).category, 'physical');
    assert.deepEqual(high.find((skill) => skill.name === name).types, ['physical']);
  }
  for (const name of ['高级魔之心', '高级法术暴击', '高级法术连击', '高级法术波动']) {
    assert.equal(high.find((skill) => skill.name === name).category, 'spell');
    assert.deepEqual(high.find((skill) => skill.name === name).types, ['spell']);
  }
  for (const name of ['高级敏捷', '高级防御', '高级神佑复生', '高级驱鬼']) {
    assert.equal(high.find((skill) => skill.name === name).category, 'support');
    assert.deepEqual(high.find((skill) => skill.name === name).types, ['physical', 'spell']);
  }
  assert.deepEqual(high.find((skill) => skill.name === '高级冥思').types, ['spell']);
  assert.deepEqual(high.find((skill) => skill.name === '高级招架').types, ['physical']);
  assert.equal(rules.minAttackCards, 2);
  assert.deepEqual(rules.bookCategoryLabels, { physical: '物理', spell: '法术', support: '辅助' });
  assert.equal(rules.sameTypeGroups[0].id, 'four-aoe');
  assert.equal(rules.sameTypeGroups[0].name, '四系群法');
  assert.equal(rules.sameTypeGroups[0].limit, 1);
  assert.deepEqual(rules.sameTypeGroups[0].members, ['地狱烈火', '奔雷咒', '水漫金山', '泰山压顶']);
  assert.deepEqual(rules.mainBooks.physical, ['高级连击', '高级必杀', '高级偷袭', '高级夜战', '高级吸血']);
  assert.deepEqual(rules.mainBooks.spell, ['高级魔之心', '高级法术暴击', '高级法术连击', '高级法术波动']);
  assert.equal(rules.mainBookPriority, true);
  for (const [type, names] of Object.entries(rules.mainBooks)) {
    for (const name of names) {
      const skill = high.find((entry) => entry.name === name);
      assert.ok(skill, `main book exists: ${name}`);
      assert.equal(skill.category, type, `main book category: ${name}`);
    }
  }
});

const EXPECTED_CLASSIC_N = [
  4, 4,
  5, 5, 5,
  6, 6, 6, 6, 6,
  7, 7, 7, 7, 7,
  8, 8, 8, 8, 8,
  9, 9, 9, 9, 9,
  10, 10, 10, 10, 10,
];

test('stage data: 10x10 challenge, linear specials 1-3, max 16 skills; classic 30 levels 4-10', () => {
  assert.equal(stageApi.error, null);
  assert.ok(stageData);
  assert.equal(stageData.counts.challenge, 100);
  assert.equal(stageData.counts.chapters, 10);
  assert.equal(stageData.counts.classic, 30);
  assert.deepEqual(stageData.challengeChapters.map((c) => c.n), [7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);

  const curve = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
  for (const chapter of stageData.challengeChapters) {
    assert.equal(chapter.stages.length, 10, `chapter ${chapter.index}`);
    assert.deepEqual(chapter.stages.map((s) => s.specials), curve, `specials curve chapter ${chapter.index}`);
    for (const stage of chapter.stages) {
      assert.equal(stage.n, chapter.n);
      assert.ok(stage.n <= 16);
      assert.ok(stage.specials <= 3);
      assert.ok(stage.coreHigh + stage.specials < stage.n, `at least one blue at stage ${stage.index}`);
      assert.ok(stage.n - stage.coreHigh - stage.specials >= 1);
    }
  }
  assert.deepEqual(stageData.classic.map((s) => s.n), EXPECTED_CLASSIC_N);
  assert.deepEqual(
    stageData.classic.slice(0, 3).map((s) => [s.n, s.coreHigh, s.forceBlue]),
    [[4, 2, true], [4, 1, false], [5, 0, false]]
  );
  assert.ok(stageData.classic.every((s) => s.specials === 0));
  assert.ok(stageData.classic.every((s) => s.forceBlue === false || s.index === 1));
  assert.ok(stageData.classic.slice(2).every((s) => s.coreHigh === 0));
  assert.ok(stageData.classic.every((s) => s.n <= 10));
  assert.ok(stageData.classic.every((s, i, arr) => i === 0 || s.n >= arr[i - 1].n));
  assert.ok(stageData.classic.every((s, i) => s.attackType === (i % 2 === 0 ? 'physical' : 'spell')));
  assert.ok(stageData.challenge.every((s, i) => s.attackType === (i % 2 === 0 ? 'physical' : 'spell')));
  assert.equal(stageData.grid.capacity, 16);
  assert.equal(rules.visibleSlots, 16);
});

test('stage builder supports custom chapters, sublevels and classic levels', () => {
  const custom = stageApi.buildStageData({
    grid: { cols: 4, rows: 4, capacity: 16 },
    limits: { maxSkills: 16, maxSpecials: 3, minBlue: 1 },
    classicLevels: [4, 7],
    challengeChapters: [
      { n: 8, specials: [1, 2] },
      { n: 12, specials: [3] },
    ],
  });
  assert.equal(custom.counts.classic, 2);
  assert.equal(custom.counts.challenge, 3);
  assert.equal(custom.counts.chapters, 2);
  assert.deepEqual(custom.classic.map((s) => s.n), [4, 7]);
  assert.deepEqual(custom.classic.map((s) => s.attackType), ['physical', 'spell']);
  assert.deepEqual(custom.classic.map((s) => [s.n, s.coreHigh, s.forceBlue]), [[4, 0, false], [7, 0, false]]);
  assert.deepEqual(custom.challenge.map((s) => [s.index, s.chapter, s.chapterStage, s.n, s.specials, s.coreHigh]), [
    [1, 1, 1, 8, 1, 4],
    [2, 1, 2, 8, 2, 4],
    [3, 2, 1, 12, 3, 4],
  ]);
  assert.deepEqual(custom.challengeChapters.map((c) => [c.index, c.n, c.firstIndex, c.lastIndex]), [
    [1, 8, 1, 2],
    [2, 12, 3, 3],
  ]);
  assert.deepEqual(custom.challenge.map((s) => s.attackType), ['physical', 'spell', 'physical']);
  assert.throws(() => stageApi.buildStageData({
    classicLevels: [4],
    challengeChapters: [{ n: 8, specials: [4] }],
  }), /specials/);
  assert.throws(() => stageApi.buildStageData({
    classicLevels: [4],
    challengeChapters: [{ n: 74, specials: [1] }],
  }), /n=/);
  assert.throws(() => stageApi.buildStageData({
    classicLevels: [11],
    challengeChapters: [{ n: 8, specials: [1] }],
  }), /经典第 1 关/);
  assert.throws(() => stageApi.buildStageData({
    classicLevels: [{ n: 4, coreHigh: 4 }],
    challengeChapters: [{ n: 8, specials: [1] }],
  }), /coreHigh/);
  assert.throws(() => stageApi.buildStageData({
    classicLevels: [{ n: 4, attackType: 'fire' }],
    challengeChapters: [{ n: 8, specials: [1] }],
  }), /attackType/);
  const intro = stageApi.buildStageData({
    classicLevels: [{ n: 4, coreHigh: 2, forceBlue: true }, { n: 7, coreHigh: 1 }, 10],
    challengeChapters: [{ n: 8, specials: [1] }],
  });
  assert.deepEqual(intro.classic.map((s) => [s.n, s.coreHigh, s.forceBlue]), [[4, 2, true], [7, 1, false], [10, 0, false]]);

  const fixedTypes = stageApi.buildStageData({
    classicLevels: [{ n: 4, attackType: 'spell' }, { n: 5, attackType: 'physical' }, 6],
    challengeChapters: [
      { n: 8, specials: [1], attackType: 'physical' },
      { n: 9, specials: [1, 2] },
    ],
  });
  assert.deepEqual(fixedTypes.classic.map((s) => s.attackType), ['spell', 'physical', 'physical']);
  assert.deepEqual(fixedTypes.challenge.map((s) => s.attackType), ['physical', 'spell', 'physical']);
});

test('initial pets: classic all blue; challenge uses stage specials and red core', () => {
  const e = makeEngine();
  const classic = e.createClassicPet();
  assert.deepEqual(classic.map((s) => s.name).sort(), ['必杀', '偷袭', '吸血', '连击'].sort());
  assert.equal(classic.length, 4);
  assert.equal(e.redCount(classic), 0);
  assert.equal(e.blueCount(classic), 4);
  assert.equal(classic.filter((s) => s.tier === 'sp').length, 0);

  const classic7 = e.createClassicPet(7);
  assert.equal(classic7.length, 7);
  assert.equal(e.redCount(classic7), 0);
  assert.equal(e.blueCount(classic7), 7);
  assert.equal(new Set(classic7.map((s) => s.name)).size, 7);

  const stage1 = stageData.challenge[0];
  const c7 = e.createChallengePet(stage1.n, { specialCount: stage1.specials, coreHigh: stage1.coreHigh });
  assert.equal(c7.length, 7);
  assert.equal(e.redCount(c7), 5);
  assert.equal(e.blueCount(c7), 2);
  assert.equal(c7.filter((s) => s.tier === 'sp').length, 1);
  assert.equal(new Set(c7.map((s) => s.name)).size, 7);
  for (const core of rules.challengeCoreSkills) {
    assert.ok(c7.some((s) => s.name === core), `missing core ${core}`);
  }

  const spellStage = stageData.challenge[1];
  const spell = e.createChallengePet(spellStage.n, {
    specialCount: spellStage.specials,
    coreHigh: spellStage.coreHigh,
    attackType: 'spell',
  });
  assert.deepEqual(
    spell.filter((s) => s.tier === 'high').map((s) => s.name).sort(),
    rules.challengeSpellCoreSkills.slice(0, spellStage.coreHigh).sort()
  );

  // 7 技能 + 3 特殊：红底自动让位，保留 1 个蓝格。
  const triple = stageData.challenge.find((s) => s.n === 7 && s.specials === 3);
  assert.ok(triple);
  const c7s3 = e.createChallengePet(triple.n, { specialCount: triple.specials, coreHigh: triple.coreHigh });
  assert.equal(c7s3.length, 7);
  assert.equal(c7s3.filter((s) => s.tier === 'sp').length, 3);
  assert.equal(c7s3.filter((s) => s.tier === 'high').length, 3);
  assert.equal(e.blueCount(c7s3), 1);
  assert.equal(e.redCount(c7s3), 6);

  const last = stageData.challenge[stageData.challenge.length - 1];
  const c16 = e.createChallengePet(last.n, { specialCount: last.specials, coreHigh: last.coreHigh });
  assert.equal(c16.length, 16);
  assert.equal(c16.filter((s) => s.tier === 'sp').length, 3);
  assert.equal(e.redCount(c16), 7);
  assert.equal(e.blueCount(c16), 9);
  assert.equal(new Set(c16.map((s) => s.name)).size, 16);
});

test('drawRound: three unique high red books, none already on the pet', () => {
  const e = makeEngine({ rng: fixedRng(0.42) });
  const stage = stageData.challenge[0];
  const pet = e.createChallengePet(stage.n, { specialCount: stage.specials, coreHigh: stage.coreHigh });
  const petNames = new Set(pet.map((s) => s.name));
  const cards = e.drawRound(pet);
  assert.equal(cards.length, 3);
  assert.deepEqual(cards.map((c) => c.group), ['high', 'high', 'high']);
  for (const card of cards) {
    assert.equal(card.tier, 'high');
    assert.ok(['physical', 'support'].includes(card.category), `${card.name} should be physical or support`);
    assert.ok(!petNames.has(card.name), `${card.name} should not already be on pet`);
    assert.equal(cards.filter((c) => c.name === card.name).length, 1);
  }
});

test('drawRound: excludeNames keeps a rerolled hand disjoint from the previous batch', () => {
  for (const [attackType, stagePos] of [['physical', 0], ['spell', 1]]) {
    const e = makeEngine({ rng: fixedRng(0.42) });
    const stage = stageData.challenge[stagePos];
    const pet = e.createChallengePet(stage.n, {
      specialCount: stage.specials,
      coreHigh: stage.coreHigh,
      attackType,
    });
    const previous = e.drawRound(pet, { attackType });
    const previousNames = new Set(previous.map((card) => card.name));
    const cards = e.drawRound(pet, {
      attackType,
      excludeNames: Array.from(previousNames),
    });
    assert.equal(cards.length, 3);
    assert.equal(new Set(cards.map((card) => card.name)).size, 3);
    for (const card of cards) {
      assert.ok(!previousNames.has(card.name), `${card.name} should not repeat a previous card`);
    }
  }
});

test('drawRound: one attack type per run, at least two attack books per hand', () => {
  for (const [attackType, stagePos] of [['physical', 0], ['spell', 1]]) {
    const e = makeEngine({ rng: fixedRng(0.42) });
    const stage = stageData.challenge[stagePos];
    const pet = e.createChallengePet(stage.n, {
      specialCount: stage.specials,
      coreHigh: stage.coreHigh,
      attackType,
    });
    const petNames = new Set(pet.map((entry) => entry.name));
    const cards = e.drawRound(pet, { attackType });
    const categories = cards.map((card) => card.category);
    assert.equal(cards.length, 3);
    assert.ok(categories.every((category) => category === attackType || category === 'support'));
    assert.ok(categories.filter((category) => category === attackType).length >= 2);
    assert.ok(categories.filter((category) => category === 'support').length <= 1);
    assert.ok(!categories.includes(attackType === 'physical' ? 'spell' : 'physical'));
    assert.equal(new Set(cards.map((card) => card.name)).size, 3);
    for (const card of cards) {
      assert.ok(!petNames.has(card.name), `${card.name} should not already be on pet`);
    }
  }
});

test('drawRound: support books match the current attack type', () => {
  const e = makeEngine({ rng: Math.random });
  for (const [attackType, stagePos] of [['physical', 0], ['spell', 1]]) {
    const stage = stageData.challenge[stagePos];
    const pet = e.createChallengePet(stage.n, {
      specialCount: stage.specials,
      coreHigh: stage.coreHigh,
      attackType,
    });
    for (let i = 0; i < 80; i += 1) {
      const cards = e.drawRound(pet, { attackType });
      for (const card of cards) {
        assert.ok(Array.isArray(card.types), `types for card ${card.name}`);
        if (card.category === 'support') {
          assert.ok(card.types.includes(attackType), `${card.name} support should match ${attackType}`);
        } else {
          assert.equal(card.category, attackType, `attack card ${card.name}`);
        }
      }
    }
  }
});

test('drawRound: main books are prioritized before secondary attack books and supports', () => {
  const e = makeEngine({ rng: Math.random });
  const lowPet = e.createClassicPet(4);
  for (const [attackType, mainBooks] of Object.entries(rules.mainBooks)) {
    for (let i = 0; i < 20; i += 1) {
      const cards = e.drawRound(lowPet, { attackType });
      assert.equal(cards.length, 3);
      assert.ok(cards.every((card) => card.category === attackType && card.main));
      assert.ok(cards.every((card) => mainBooks.includes(card.name)));
    }
  }

  // 主书已全部在灵宠身上时，手牌不再出现主书。
  const physicalMainPet = e.sortPet(
    rules.mainBooks.physical.map((name) => e.makeInstance(name, 0))
  );
  for (let i = 0; i < 20; i += 1) {
    const cards = e.drawRound(physicalMainPet, { attackType: 'physical' });
    assert.ok(cards.every((card) => !card.main));
    assert.ok(cards.filter((card) => card.category === 'physical').length >= 2);
    assert.ok(cards.filter((card) => card.category === 'support').length <= 1);
  }
});

test('drawRound: four AOE spell books are mutually exclusive on pet and in hand', () => {
  const aoe = rules.sameTypeGroups[0].members;
  assert.deepEqual(aoe, ['地狱烈火', '奔雷咒', '水漫金山', '泰山压顶']);
  const e = makeEngine({ rng: Math.random });
  const stage = stageData.challenge[1];
  const pet = e.createChallengePet(stage.n, {
    specialCount: stage.specials,
    coreHigh: stage.coreHigh,
    attackType: 'spell',
  });

  for (let i = 0; i < 50; i += 1) {
    const cards = e.drawRound(pet, { attackType: 'spell' });
    assert.ok(cards.filter((card) => aoe.includes(card.name)).length <= 1);
    assert.ok(cards.filter((card) => card.category === 'support').length <= 1);
  }

  // 灵宠已有一本四系群法后，其余三本不再进入手牌。
  const petWithAoe = e.sortPet(['地狱烈火', '高级魔之心', '高级法术暴击']
    .map((name) => e.makeInstance(name, 0)));
  for (let i = 0; i < 20; i += 1) {
    const cards = e.drawRound(petWithAoe, { attackType: 'spell' });
    assert.ok(cards.every((card) => !aoe.includes(card.name)));
    assert.ok(cards.filter((card) => card.category === 'spell').length >= 2);
    assert.ok(cards.filter((card) => card.category === 'support').length <= 1);
  }
});

test('drawRound: falls back to support when the selected attack pool is exhausted', () => {
  const e = makeEngine({ rng: fixedRng(0.3) });
  const spellAttack = data.skills
    .filter((skill) => skill.tier === 'high' && skill.category === 'spell')
    .map((skill) => skill.name);
  const support = data.skills
    .filter((skill) => skill.tier === 'high' && skill.category === 'support')
    .slice(0, 4)
    .map((skill) => skill.name);
  const pet = e.sortPet(spellAttack.concat(support).map((name) => e.makeInstance(name, 0)));
  const cards = e.drawRound(pet, { attackType: 'spell' });
  assert.equal(cards.length, 3);
  assert.ok(cards.every((card) => card.category === 'support'));
  assert.ok(cards.every((card) => !pet.some((entry) => entry.name === card.name)));
});

test('drawRound: rejects unknown attack types', () => {
  const e = makeEngine();
  const pet = e.createChallengePet(stageData.challenge[0].n, {
    specialCount: stageData.challenge[0].specials,
    coreHigh: stageData.challenge[0].coreHigh,
  });
  assert.throws(() => e.drawRound(pet, { attackType: 'fire' }), /invalid attack type/);
});

test('challenge special skill can be overwritten by a red book', () => {
  const e = makeEngine({ conflicts: [], rng: fixedRng(0) });
  const stage = stageData.challenge.find((s) => s.n === 7 && s.specials === 3);
  const pet = e.createChallengePet(stage.n, { specialCount: stage.specials, coreHigh: stage.coreHigh });
  const special = pet.find((s) => s.tier === 'sp');
  assert.ok(special, 'challenge pet should start with a special skill');
  const sorted = e.sortPet(pet);
  const targetIndex = sorted.findIndex((s) => s.name === special.name);
  const targetEngine = fixedTargetEngine(targetIndex, pet.length);
  const book = data.skills
    .filter((s) => s.tier === 'high' && !pet.some((p) => p.name === s.name))
    .map((s) => s.name)[0];
  const out = targetEngine.applyBook(pet, book, 0);
  assert.equal(out.result.lost.name, special.name);
  assert.equal(out.result.lost.tier, 'sp');
  assert.ok(!out.pet.some((s) => s.name === special.name));
});

test('normal cover / front push / back push classification', () => {
  // 顺序 A < B < C < D，X 排在 B 与 C 之间，因此 p=2。
  const A = skillOrder[0];
  const B = skillOrder[2];
  const C = skillOrder[4];
  const D = skillOrder[6];
  const X = skillOrder[3];
  const names = [A, B, C, D];

  const cases = [
    { t: 0, primary: 'front', expectedOrder: [B, X, C, D] },
    { t: 1, primary: 'cover', expectedOrder: [A, X, C, D] },
    { t: 2, primary: 'cover', expectedOrder: [A, B, X, D] },
    { t: 3, primary: 'back', expectedOrder: [A, B, X, C] },
  ];

  for (const c of cases) {
    const e = fixedTargetEngine(c.t, 4);
    const pet = petFrom(e, names);
    const out = e.applyBook(pet, X, 0);
    assert.equal(out.result.primary, c.primary, `t=${c.t}`);
    assert.equal(out.result.insertionIndex, 2, 'p');
    assert.deepEqual(out.pet.map((s) => s.name), c.expectedOrder, `order for t=${c.t}`);
    assert.equal(out.pet.length, 4);
    assert.equal(out.result.round, 1);
    assert.equal(out.result.applied.name, X);
    assert.equal(out.result.applied.enteredRound, 1);
  }
});

test('cover classification at insertion boundaries p=0 and p=N', () => {
  // p=0: X 排在全部宠物技能之前，顶掉目标下标 t=0（p 的后继）→ 覆盖。
  {
    const e = fixedTargetEngine(0, 3);
    const petNames = [skillOrder[2], skillOrder[3], skillOrder[4]];
    const newX = skillOrder[0];
    const pet = petFrom(e, petNames);
    const out = e.applyBook(pet, newX, 0);
    assert.equal(out.result.insertionIndex, 0);
    assert.equal(out.result.primary, 'cover');
  }

  // p=N: X 排在全部宠物技能之后，顶掉最后一位（p 的前驱）→ 覆盖。
  {
    const e = fixedTargetEngine(2, 3);
    const pet = petFrom(e, [skillOrder[0], skillOrder[1], skillOrder[2]]);
    const X = skillOrder[3];
    const out = e.applyBook(pet, X, 0);
    assert.equal(out.result.insertionIndex, 3);
    assert.equal(out.result.primary, 'cover');
  }
});

test('cycle is labelled when a recent book is overwritten and red count does not increase', () => {
  const highSkills = data.skills.filter((s) => s.tier === 'high').map((s) => s.name);
  const petNames = highSkills.slice(0, 4);
  const X = highSkills[4];
  const e = fixedTargetEngine(0, 4);

  // 4 个 high 技能，全部是上一轮刚打上的；目标 t=0。
  const recentPet = petFrom(e, petNames, 4);
  const recentOut = e.applyBook(recentPet, X, 4);
  assert.ok(['cover', 'front', 'back'].includes(recentOut.result.primary));
  assert.equal(recentOut.result.redBefore, 4);
  assert.equal(recentOut.result.redAfter, 4);
  assert.equal(recentOut.result.cycle, true);

  // 同样顶掉 recent 位置，但该技能是很久以前打上的，不算循环。
  const oldPet = petFrom(e, petNames, 1);
  const oldOut = e.applyBook(oldPet, X, 4);
  assert.equal(oldOut.result.cycle, false);
});

test('cycle is not labelled when red count increases', () => {
  const highSkills = data.skills.filter((s) => s.tier === 'high').map((s) => s.name);
  const lowSkills = data.skills.filter((s) => s.tier === 'low').map((s) => s.name);
  const petNames = [lowSkills[0], lowSkills[1], lowSkills[2], lowSkills[3]];
  const X = highSkills[0];
  const e = fixedTargetEngine(0, 4);
  const pet = petFrom(e, petNames, 4);

  const out = e.applyBook(pet, X, 4);
  assert.equal(out.result.redBefore, 0);
  assert.equal(out.result.redAfter, 1);
  assert.equal(out.result.cycle, false);
});

test('conflict jump: partner present and triggered causes edge skill to be lost', () => {
  const e = makeEngine({ conflicts, rng: fixedRng(0) });
  const pet = petFrom(e, ['高级必杀', '高级连击', '力劈华山', '高级吸血']);
  const X = '高级神佑复生';
  const edgeName = e.sortPet(pet)[0].name;
  const out = e.applyBook(pet, X, 0);

  assert.equal(out.result.jumped, true);
  assert.equal(out.result.primary, 'jump');
  assert.equal(out.result.conflictPartner, '力劈华山');
  assert.equal(out.result.jumpSide, 'front');
  assert.equal(out.result.lost.name, edgeName);
  assert.ok(out.pet.some((s) => s.name === '力劈华山'));
  assert.ok(out.pet.some((s) => s.name === X));
});

test('conflict jump is not triggered when the chance roll fails', () => {
  const e = makeEngine({ conflicts, rng: fixedRng(0.99) });
  const pet = petFrom(e, ['高级必杀', '高级连击', '力劈华山', '高级吸血']);
  const out = e.applyBook(pet, '高级神佑复生', 0);
  assert.equal(out.result.jumped, false);
  assert.ok(out.result.primary === 'cover' || out.result.primary === 'front' || out.result.primary === 'back');
});

test('engine rejects applying a skill already on the pet or unknown skill', () => {
  const e = makeEngine();
  const pet = e.createClassicPet();
  assert.throws(() => e.applyBook(pet, '必杀', 0), /already has skill/);
  assert.throws(() => e.applyBook(pet, '不存在的技能', 0), /unknown book/);
});

test('engine rejects applying a second AOE spell from the same type group', () => {
  const e = makeEngine();
  const pet = e.sortPet(['地狱烈火', '高级魔之心', '高级法术暴击', '高级法术连击']
    .map((name) => e.makeInstance(name, 0)));
  assert.throws(() => e.applyBook(pet, '奔雷咒', 0), /same type skill/);
});

test('4x4 grid: a 16-skill pet fits all slots and never marks hidden skills', () => {
  const last = stageData.challenge[stageData.challenge.length - 1];
  const e = makeEngine({ rng: fixedRng(0) }); // 顶掉 t=0
  const pet = e.createChallengePet(last.n, { specialCount: last.specials, coreHigh: last.coreHigh });
  assert.equal(pet.length, 16);
  const X = data.skills
    .filter((s) => s.tier === 'high' && !pet.some((p) => p.name === s.name))
    .map((s) => s.name)[0];
  const out = e.applyBook(pet, X, 0);
  assert.equal(out.pet.length, 16);
  assert.equal(out.result.lostHidden, false);
  assert.equal(out.result.addedHidden, false);
});
