/*
 * 改书 Blast 规则引擎（纯逻辑，无 DOM 依赖）
 *
 * 模型是依据玩家社区讨论整理的玩法实现：
 * - 技能按顺序表排列；
 * - 每次从现有技能中随机顶掉一个，再把新兽决插入顺序表对应位置；
 * - 按被顶技能与插入位的关系给出覆盖 / 插入·前推 / 插入·后推；
 * - 冲突表可触发跳位事件；
 * - 顶掉最近 K 次内刚打入的技能且红格没有增加时标记循环；
 * - 技能格固定 4×4 = 16 格；每轮只出三张红书（高级兽决）。
 * - 经典为全蓝起手 → 全红；挑战为红底 + 特殊技能 + 蓝格 → 全红。
 * - 挑战每关可带 1-3 个特殊技能（计入红格）；特殊技能可被顶掉，
 *   掉了仍可继续并全红通关，但全部保留才计“完美通关”。
 *
 * 这不是网易官方内部公式，概率与冲突表都是可调配置。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RuleEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RED_TIERS = new Set(['high', 'sp']);
  const BLUE_TIERS = new Set(['low', 'weak']);

  const DEFAULT_RULES = {
    classicSlots: 4,
    challengeMin: 7,
    challengeMax: 16,
    visibleSlots: 16,
    cycleWindow: 3,
    conflictChance: 0.5,
    classicInitialSkills: ['必杀', '连击', '偷袭', '吸血'],
    challengeCoreSkills: ['高级必杀', '高级连击', '高级偷袭', '高级吸血'],
    challengeCoreHighCount: 4,
    challengeSpecialCount: 1,
    cardTiers: ['high'],
    cardCount: 3,
    targetSelection: 'uniform',
  };

  function throwError(message) {
    throw new Error(`[RuleEngine] ${message}`);
  }

  function createGameEngine(input) {
    if (!input || !Array.isArray(input.skills)) throwError('skills is required');
    const ruleConfig = Object.assign({}, DEFAULT_RULES, input.ruleConfig || {});
    const rng = typeof input.rng === 'function' ? input.rng : Math.random;
    const visibleSlots = Number(ruleConfig.visibleSlots) || 12;
    const cycleWindow = Number(ruleConfig.cycleWindow) || 3;
    const conflictChance = Number(ruleConfig.conflictChance) || 0.5;

    const skillByName = new Map();
    for (const skill of input.skills) {
      if (!skill || !skill.name) throwError('invalid skill entry');
      if (skillByName.has(skill.name)) throwError(`duplicate skill: ${skill.name}`);
      skillByName.set(skill.name, skill);
    }
    if (skillByName.size !== input.skills.length) throwError('duplicate skill names in input');

    const orderList = Array.isArray(input.skillOrder) ? input.skillOrder.slice() : [];
    const orderIndex = new Map();
    orderList.forEach((name, index) => {
      if (!orderIndex.has(name)) orderIndex.set(name, index);
    });
    // 为没有进入顺序表的技能补一个稳定的兜底顺序。
    let fallbackIndex = orderList.length;
    for (const skill of input.skills) {
      if (!orderIndex.has(skill.name)) orderIndex.set(skill.name, fallbackIndex++);
    }

    const conflictsByNew = new Map();
    for (const entry of input.conflicts || []) {
      if (!entry || !entry.newSkill || !entry.existingSkill) continue;
      if (!skillByName.has(entry.newSkill) || !skillByName.has(entry.existingSkill)) {
        throwError(`conflict references unknown skill: ${entry.newSkill} / ${entry.existingSkill}`);
      }
      if (!conflictsByNew.has(entry.newSkill)) conflictsByNew.set(entry.newSkill, []);
      conflictsByNew.get(entry.newSkill).push({
        newSkill: entry.newSkill,
        existingSkill: entry.existingSkill,
        side: entry.side === 'back' ? 'back' : 'front',
        chance: typeof entry.chance === 'number' ? entry.chance : conflictChance,
      });
    }

    function rankOf(name) {
      if (!orderIndex.has(name)) throwError(`unknown skill: ${name}`);
      return orderIndex.get(name);
    }

    function skillInfo(name) {
      const skill = skillByName.get(name);
      if (!skill) throwError(`unknown skill: ${name}`);
      return skill;
    }

    function tierOf(name) {
      return skillInfo(name).tier;
    }

    function isRedTier(tier) {
      return RED_TIERS.has(tier);
    }

    function isBlueTier(tier) {
      return BLUE_TIERS.has(tier);
    }

    function redCount(pet) {
      return pet.reduce((count, entry) => count + (isRedTier(skillInfo(entry.name).tier) ? 1 : 0), 0);
    }

    function blueCount(pet) {
      return pet.reduce((count, entry) => count + (isBlueTier(skillInfo(entry.name).tier) ? 1 : 0), 0);
    }

    function makeInstance(name, enteredRound) {
      const skill = skillInfo(name);
      return {
        name: skill.name,
        tier: skill.tier,
        description: skill.description,
        icon: skill.icon,
        enteredRound: Number.isFinite(enteredRound) ? enteredRound : 0,
      };
    }

    function sortPet(pet) {
      return pet
        .map((entry) => entry)
        .sort((a, b) => {
          const rankDiff = rankOf(a.name) - rankOf(b.name);
          if (rankDiff !== 0) return rankDiff;
          return a.name.localeCompare(b.name);
        });
    }

    function randomIndex(length) {
      if (length <= 0) return -1;
      const r = Number(rng());
      const value = Number.isFinite(r) ? Math.min(0.999999999, Math.max(0, r)) : 0;
      return Math.floor(value * length);
    }

    function randomTake(pool) {
      if (!pool.length) return null;
      const index = randomIndex(pool.length);
      return pool.splice(index, 1)[0];
    }

    function namesOnPet(pet) {
      return new Set(pet.map((entry) => entry.name));
    }

    function cardPool(allowedTiers, petNames) {
      return input.skills
        .filter((skill) => allowedTiers.has(skill.tier) && !petNames.has(skill.name))
        .map((skill) => skill.name);
    }

    function createClassicPet(totalArg) {
      const total = Number.isFinite(Number(totalArg))
        ? Number(totalArg)
        : (Number(ruleConfig.classicSlots) || 4);
      if (!Number.isInteger(total) || total < 1) throwError(`invalid classic skill count: ${totalArg}`);
      const initial = Array.isArray(ruleConfig.classicInitialSkills) && ruleConfig.classicInitialSkills.length
        ? ruleConfig.classicInitialSkills
        : ['必杀', '连击', '偷袭', '吸血'];
      const chosen = [];
      for (const name of initial.slice(0, Math.min(total, initial.length))) {
        if (skillByName.has(name) && !chosen.includes(name)) chosen.push(name);
      }
      const used = new Set(chosen);
      const bluePool = input.skills
        .filter((skill) => BLUE_TIERS.has(skill.tier) && !used.has(skill.name))
        .map((skill) => skill.name);
      while (chosen.length < total) {
        const picked = randomTake(bluePool);
        if (!picked) throwError('not enough blue skills to create classic pet');
        chosen.push(picked);
        used.add(picked);
      }
      return sortPet(chosen.map((name) => makeInstance(name, 0)));
    }

    function createChallengePet(n, options) {
      const total = Number(n);
      if (!Number.isInteger(total) || total < 1) throwError(`invalid challenge skill count: ${n}`);
      const opts = options || {};
      const coreNames = Array.isArray(ruleConfig.challengeCoreSkills) ? ruleConfig.challengeCoreSkills : [];
      const requestedCore = Number.isFinite(Number(opts.coreHigh))
        ? Number(opts.coreHigh)
        : (Number(ruleConfig.challengeCoreHighCount) || 4);
      const coreCount = Math.min(coreNames.length, Math.max(0, requestedCore), total);
      const chosen = [];
      for (const name of coreNames.slice(0, coreCount)) {
        if (skillByName.has(name)) chosen.push(name);
      }
      const used = new Set(chosen);

      // 挑战开局附带特殊技能：作为“完美通关”的保留目标，计入红格。
      const spTargetCount = Number.isFinite(Number(opts.specialCount))
        ? Math.max(0, Number(opts.specialCount))
        : Math.max(0, Number(ruleConfig.challengeSpecialCount) || 0);
      const spCount = Math.min(spTargetCount, Math.max(0, total - chosen.length));
      const spPool = input.skills
        .filter((skill) => skill.tier === 'sp' && !used.has(skill.name))
        .map((skill) => skill.name);
      for (let i = 0; i < spCount; i += 1) {
        const picked = randomTake(spPool);
        if (!picked) throwError('not enough special skills to create challenge pet');
        chosen.push(picked);
        used.add(picked);
      }

      const bluePool = input.skills
        .filter((skill) => BLUE_TIERS.has(skill.tier) && !used.has(skill.name))
        .map((skill) => skill.name);
      while (chosen.length < total) {
        const picked = randomTake(bluePool);
        if (!picked) throwError('not enough blue skills to create challenge pet');
        chosen.push(picked);
        used.add(picked);
      }
      return sortPet(chosen.map((name) => makeInstance(name, 0)));
    }

    function drawRound(pet) {
      const petNames = namesOnPet(pet);
      const cards = [];
      const cardCount = Math.max(1, Number(ruleConfig.cardCount) || 3);
      const configuredTiers = Array.isArray(ruleConfig.cardTiers) && ruleConfig.cardTiers.length
        ? ruleConfig.cardTiers
        : ['high'];
      const allowedTiers = new Set(configuredTiers);
      const pool = cardPool(allowedTiers, petNames);
      if (pool.length < cardCount) {
        throwError(`not enough available red books at ${pet.length} skills`);
      }
      for (let i = 0; i < cardCount; i += 1) {
        const name = randomTake(pool);
        if (!name) throwError(`no available skill for red-book card at ${pet.length} skills`);
        const skill = skillInfo(name);
        cards.push({
          name: skill.name,
          tier: skill.tier,
          description: skill.description,
          icon: skill.icon,
          group: 'high',
        });
      }
      return cards;
    }

    function classifyTarget(t, p, n) {
      // 按 PRD 4.5.2 的位置关系分类。t 为被顶技能下标，p 为新技能插入位。
      if (t === p - 1 || t === p) return 'cover';
      if (t <= p - 2) return 'front';
      if (t >= p + 1) return 'back';
      // 理论上不会到这里（p 在 [0,n]）；保留保护。
      return 'cover';
    }

    function applyBook(pet, book, usedBooksBefore) {
      if (!Array.isArray(pet)) throwError('pet is required');
      const bookName = typeof book === 'string' ? book : book && book.name;
      if (!bookName) throwError('book is required');
      if (!skillByName.has(bookName)) throwError(`unknown book: ${bookName}`);
      const n = pet.length;
      if (n < 1) throwError('pet must have at least one skill');
      const petNames = namesOnPet(pet);
      if (petNames.has(bookName)) throwError(`pet already has skill: ${bookName}`);

      const usedBefore = Number.isFinite(usedBooksBefore) ? usedBooksBefore : 0;
      const round = usedBefore + 1;
      const sorted = sortPet(pet);
      const sortedNames = sorted.map((entry) => entry.name);
      const x = skillInfo(bookName);
      const p = sortedNames.reduce((count, name) => count + (rankOf(name) < rankOf(bookName) ? 1 : 0), 0);
      const redBefore = redCount(sorted);

      let jumped = false;
      let conflictPartner = null;
      let jumpSide = null;
      let lostEntry = null;
      let targetIndex = null;
      let primary = null;

      // 1) 冲突跳位优先（依照冲突配置中的顺序；V1 不叠加多次跳位）。
      const conflictEntries = conflictsByNew.get(bookName) || [];
      if (conflictEntries.length) {
        for (const entry of conflictEntries) {
          if (!petNames.has(entry.existingSkill)) continue;
          const chance = Number.isFinite(entry.chance) ? entry.chance : conflictChance;
          if (rng() >= chance) continue;
          const partner = sorted.find((s) => s.name === entry.existingSkill);
          const edge = entry.side === 'front' ? sorted[0] : sorted[n - 1];
          if (!partner || !edge) continue;
          if (edge.name === partner.name) {
            // 冲突对象本来就在目标端位：跳位无效，回退普通结算（由后续逻辑处理）。
            break;
          }
          jumped = true;
          conflictPartner = partner.name;
          jumpSide = entry.side;
          lostEntry = edge;
          primary = 'jump';
          break;
        }
      }

      // 2) 普通顶书：随机选择一个现有技能。
      if (!jumped) {
        if (ruleConfig.targetSelection === 'uniform') {
          targetIndex = randomIndex(n);
        } else {
          // 目前只实现了均匀顶书；其它模式按均匀处理，避免未配置时卡住。
          targetIndex = randomIndex(n);
        }
        lostEntry = sorted[targetIndex];
        primary = classifyTarget(targetIndex, p, n);
      }

      if (!lostEntry) throwError('could not decide lost skill');

      const lostIndex = sorted.findIndex((entry) => entry.name === lostEntry.name);
      const survivors = sorted.filter((entry) => entry.name !== lostEntry.name);
      const added = makeInstance(bookName, round);
      const finalPet = sortPet(survivors.concat([added]));
      const redAfter = redCount(finalPet);
      const addedIndex = finalPet.findIndex((entry) => entry.name === bookName);
      const lostOldIndex = lostIndex;

      const cycle = Boolean(
        lostEntry.enteredRound > 0 &&
        lostEntry.enteredRound >= round - cycleWindow &&
        redAfter <= redBefore
      );

      return {
        pet: finalPet,
        result: {
          applied: added,
          lost: lostEntry,
          primary,
          cycle,
          jumped,
          conflictPartner,
          jumpSide,
          round,
          usedBooksBefore: usedBefore,
          redBefore,
          redAfter,
          targetIndex: jumped ? null : targetIndex,
          insertionIndex: p,
          lostOldIndex,
          addedIndex,
          lostHidden: lostOldIndex >= visibleSlots,
          addedHidden: addedIndex >= visibleSlots,
        },
      };
    }

    return {
      rules: ruleConfig,
      skillCount: input.skills.length,
      skillInfo,
      tierOf,
      isRedTier,
      isBlueTier,
      redCount,
      blueCount,
      makeInstance,
      sortPet,
      drawRound,
      createClassicPet,
      createChallengePet,
      applyBook,
      rankOf,
      randomIndex,
    };
  }

  return {
    createGameEngine,
    RED_TIERS,
    BLUE_TIERS,
  };
});
