/*
 * 打书改书布拉斯 残局存档（当前未完成的本局）。
 *
 * - 独立保存在 localStorage 的 `gaishu-blast:run:v1`，不混入关卡特训进度；
 * - 刷新 / 关闭页面后直接恢复当前关卡、灵宠技能顺序、用书数、待用红书与本局战报；
 * - 同时恢复本局攻击流派，并校验手牌不会混入另一流派的物理 / 法术书、
 *   不会出现不匹配流派辅助，也不会违反同类型表；
 * - 主动返回主页 / 选关、重新开始或经典通关后由页面清除；
 * - 读取时按技能表、关卡表与规则配置做校验，损坏或过期的残局会被丢弃。
 */
(function (root, factory) {
  const api = factory(typeof module !== 'undefined' && module.exports ? require('./config/goals') : root.TrialGoals);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RunSave = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (goals) {
  'use strict';

  const VERSION = 1;
  const KEY = 'gaishu-blast:run:v1';
  const HISTORY_LIMIT = 60;
  const PRIMARIES = ['cover', 'front', 'back', 'jump'];
  const MAX_INT = 1000000000;

  function toInt(value, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.min(max, Math.max(min, Math.floor(number)));
  }

  function nameOf(value) {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && typeof value.name === 'string') return value.name;
    return null;
  }

  function normalizeCards(rawCards, option) {
    if (!Array.isArray(rawCards)) return null;
    const expected = option.won ? 0 : option.cardCount;
    if (rawCards.length !== expected) return null;
    const cards = [];
    for (const item of rawCards) {
      const name = nameOf(item);
      const skill = name ? option.skills.get(name) : null;
      if (!skill) return null;
      if (!option.cardTiers.has(skill.tier)) return null;
      if (option.petNames.has(name)) return null;
      if (skill.tier === 'high') {
        if (skill.category !== option.attackType && skill.category !== 'support') return null;
        if (option.supportTypeFilter && skill.category === 'support') {
          if (!Array.isArray(skill.types) || !skill.types.includes(option.attackType)) return null;
        }
      }
      if (cards.some((card) => card.name === name)) return null;
      cards.push({
        name: skill.name,
        tier: skill.tier,
        category: skill.category || null,
        types: Array.isArray(skill.types) ? skill.types : null,
        main: option.mainBooks.has(name),
        description: skill.description,
        icon: skill.icon,
        group: 'high',
      });
    }
    return cards;
  }

  function normalizeHistory(rawHistory, n, skills, engine) {
    if (!Array.isArray(rawHistory)) return [];
    const entries = [];
    for (const entry of rawHistory.slice(-HISTORY_LIMIT)) {
      if (!entry || typeof entry !== 'object') continue;
      const appliedName = nameOf(entry.applied);
      const lostName = nameOf(entry.lost);
      if (!appliedName || !skills.has(appliedName)) continue;
      if (!lostName || !skills.has(lostName)) continue;
      if (toInt(entry.n, -1, 64) !== n) continue;
      entries.push({
        applied: engine.makeInstance(appliedName, toInt(entry.applied && entry.applied.enteredRound, 0, MAX_INT)),
        lost: engine.makeInstance(lostName, toInt(entry.lost && entry.lost.enteredRound, 0, MAX_INT)),
        primary: PRIMARIES.includes(entry.primary) ? entry.primary : 'cover',
        cycle: entry.cycle === true,
        jumped: entry.jumped === true,
        conflictPartner: skills.has(entry.conflictPartner) ? entry.conflictPartner : null,
        jumpSide: entry.jumpSide === 'back' ? 'back' : (entry.jumpSide === 'front' ? 'front' : null),
        round: toInt(entry.round, 1, MAX_INT),
        usedBooksBefore: toInt(entry.usedBooksBefore, 0, MAX_INT),
        redBefore: toInt(entry.redBefore, 0, n),
        redAfter: toInt(entry.redAfter, 0, n),
        targetIndex: Number.isInteger(entry.targetIndex) ? entry.targetIndex : null,
        insertionIndex: toInt(entry.insertionIndex, 0, n),
        lostOldIndex: toInt(entry.lostOldIndex, 0, n - 1),
        addedIndex: toInt(entry.addedIndex, 0, n - 1),
        lostHidden: entry.lostHidden === true,
        addedHidden: entry.addedHidden === true,
        n,
      });
    }
    return entries;
  }

  function normalize(raw, deps) {
    if (!raw || typeof raw !== 'object') return null;
    if (Number(raw.version) !== VERSION) return null;

    const skills = deps && deps.skills;
    const engine = deps && deps.engine;
    const getStage = deps && deps.getStage;
    const rules = (deps && deps.rules) || {};
    const sameTypeGroups = Array.isArray(rules.sameTypeGroups)
      ? rules.sameTypeGroups
        .map((group) => (Array.isArray(group) ? group : group && group.members))
        .filter((group) => Array.isArray(group) && group.length > 1)
      : [];
    const supportTypeFilter = rules.supportTypeFilter !== false;
    if (!skills || typeof skills.get !== 'function') return null;
    if (!engine || typeof engine.makeInstance !== 'function') return null;
    if (typeof getStage !== 'function') return null;

    const mode = raw.mode === 'classic' || raw.mode === 'challenge' ? raw.mode : null;
    if (!mode) return null;
    const stage = getStage(mode, raw.stageIndex);
    if (!stage) return null;
    const n = toInt(stage.n, 0, 64);
    if (n < 1) return null;
    const stageAttackType = stage.attackType === 'physical' || stage.attackType === 'spell'
      ? stage.attackType
      : null;
    const declaredAttackType = raw.attackType === 'physical' || raw.attackType === 'spell'
      ? raw.attackType
      : null;
    if (declaredAttackType && stageAttackType && declaredAttackType !== stageAttackType) return null;
    const attackType = stageAttackType || declaredAttackType;
    if (!attackType) return null;
    const mainBooks = new Set(
      Array.isArray(rules.mainBooks && rules.mainBooks[attackType])
        ? rules.mainBooks[attackType]
        : []
    );

    if (!Array.isArray(raw.pet) || raw.pet.length !== n) return null;
    const petNames = new Set();
    const pet = [];
    for (const item of raw.pet) {
      const name = nameOf(item);
      const skill = name ? skills.get(name) : null;
      if (!skill || petNames.has(name)) return null;
      petNames.add(name);
      pet.push(engine.makeInstance(name, toInt(item && item.enteredRound, 0, MAX_INT)));
    }
    const sortedPet = engine.sortPet(pet);
    if (sortedPet.some((entry) => {
      const skill = skills.get(entry.name);
      if (skill.tier !== 'high') return false;
      if (skill.category !== attackType && skill.category !== 'support') return true;
      if (supportTypeFilter && skill.category === 'support') {
        return !Array.isArray(skill.types) || !skill.types.includes(attackType);
      }
      return false;
    })) return null;
    for (const group of sameTypeGroups) {
      if (group.filter((name) => petNames.has(name)).length > 1) return null;
    }
    const usedBooks = toInt(raw.usedBooks, 0, MAX_INT);
    const combo = toInt(raw.combo, 0, MAX_INT);

    let specialNames = [];
    if (mode === 'challenge') {
      if (!Array.isArray(raw.specialNames)) return null;
      for (const item of raw.specialNames) {
        const name = nameOf(item);
        const skill = name ? skills.get(name) : null;
        if (!skill || skill.tier !== 'sp') return null;
        if (specialNames.includes(name)) return null;
        specialNames.push(name);
      }
      if (specialNames.length !== toInt(stage.specials, 0, 3)) return null;
      // 特殊技能只会来自开局列表；灵宠身上不应出现列表之外的特殊技能。
      if (sortedPet.some((entry) => entry.tier === 'sp' && !specialNames.includes(entry.name))) return null;
    }

    const legacy = mode === 'challenge' && raw.goalVersion == null;
    const initialCore = [];
    if (mode === 'challenge' && !legacy) {
      if (![1, 2].includes(raw.goalVersion) || !Array.isArray(raw.initialCore)) return null;
      const expected = goals.coreNames(stage);
      if (raw.initialCore.length !== expected.length || !expected.every(name => raw.initialCore.includes(name))) return null;
      initialCore.push(...raw.initialCore);
    }
    // Keep old final results stable. Live v1 hands switch to inclusive red counts.
    const oldFinal = raw.goalVersion === 1 && raw.cards?.length === 0;
    const goalVersion = oldFinal ? 1 : 2;
    const verdict = mode === 'challenge'
      ? goals.evaluate(stage, { pet: sortedPet, specialNames, initialCore, usedBooks, legacy, goalVersion })
      : { won: engine.redCount(sortedPet) === n, failed: false };
    const { won, failed } = verdict;

    const declaredCardCount = Number(rules.cardCount);
    const cardCount = Number.isFinite(declaredCardCount) && declaredCardCount > 0
      ? Math.floor(declaredCardCount)
      : 3;
    const cardTiers = new Set(
      Array.isArray(rules.cardTiers) && rules.cardTiers.length ? rules.cardTiers : ['high']
    );
    const migratedWin = mode === 'challenge' && raw.goalVersion === 1 && !oldFinal && won;
    const cards = normalizeCards(raw.cards, {
      won: !migratedWin && (won || failed),
      cardCount,
      cardTiers,
      attackType,
      mainBooks,
      supportTypeFilter,
      skills,
      petNames,
    });
    if (!cards) return null;
    for (const group of sameTypeGroups) {
      const petMembers = group.filter((name) => petNames.has(name));
      const cardMembers = cards.filter((card) => group.includes(card.name));
      if (petMembers.length > 1) return null;
      if (cardMembers.length > 1) return null;
      if (petMembers.length && cardMembers.length) return null;
    }

    const history = normalizeHistory(raw.history, n, skills, engine);

    return {
      mode,
      stageIndex: stage.index,
      pet: sortedPet,
      cards: migratedWin ? [] : cards,
      usedBooks,
      combo,
      history,
      specialNames,
      won,
      failed,
      initialCore,
      legacy,
      goalVersion,
      settled: (won || failed) && raw.settled === true,
      attackType,
    };
  }

  function serialize(snapshot) {
    const source = snapshot && typeof snapshot === 'object' ? snapshot : {};
    return {
      version: VERSION,
      ...(source.mode === 'challenge' ? {
        settled: source.settled === true,
        ...(source.legacy || !source.initialCore ? {} : { goalVersion: source.goalVersion ?? 2, initialCore: source.initialCore.slice() }),
      } : {}),
      mode: source.mode,
      stageIndex: source.stageIndex,
      attackType: source.attackType,
      pet: Array.isArray(source.pet)
        ? source.pet.map((entry) => ({
          name: entry && entry.name,
          enteredRound: toInt(entry && entry.enteredRound, 0, MAX_INT),
        }))
        : [],
      cards: Array.isArray(source.cards)
        ? source.cards.map((card) => nameOf(card)).filter(Boolean)
        : [],
      usedBooks: toInt(source.usedBooks, 0, MAX_INT),
      combo: toInt(source.combo, 0, MAX_INT),
      history: Array.isArray(source.history) ? source.history.slice(-HISTORY_LIMIT) : [],
      specialNames: Array.isArray(source.specialNames)
        ? source.specialNames.map((name) => nameOf(name)).filter(Boolean)
        : [],
      savedAt: Number.isFinite(Number(source.savedAt)) ? Number(source.savedAt) : Date.now(),
    };
  }

  return {
    VERSION,
    KEY,
    HISTORY_LIMIT,
    serialize,
    normalize,
  };
});
