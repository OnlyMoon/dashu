/*
 * 打书改书布拉斯 规则引擎（纯逻辑，无 DOM 依赖）
 *
 * 模型是依据玩家社区讨论整理的玩法实现：
 * - 技能按顺序表排列；
 * - 每次从现有技能中随机顶掉一个，再把新兽决插入顺序表对应位置；
 * - 按被顶技能与插入位的关系给出覆盖 / 插入·前推 / 插入·后推；
 * - 冲突表可触发跳位事件；
 * - 顶掉最近 K 次内刚打入的技能且红格没有增加时标记循环；
 * - 技能格固定 4×4 = 16 格；每轮只出三张红书（高级兽决）。
 * - 高级兽决分为物理 / 法术 / 辅助；每局只使用一种攻击流派，
 *   物理书与法术书不会同局出现；每轮手牌优先保证至少两张本局攻击书。
 * - 辅助再分物理型 / 法术型 / 双型，按本局流派过滤；同类型表定义互斥组，
 *   同组兽决同时在灵宠与手牌中最多出现一本。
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
  const BOOK_ATTACK_TYPES = new Set(['physical', 'spell']);
  const BOOK_CATEGORIES = new Set(['physical', 'spell', 'support']);

  const DEFAULT_RULES = {
    classicSlots: 4,
    challengeMin: 7,
    challengeMax: 16,
    visibleSlots: 16,
    cycleWindow: 3,
    conflictChance: 0.5,
    classicInitialSkills: ['必杀', '连击', '偷袭', '吸血'],
    challengeCoreSkills: ['高级必杀', '高级连击', '高级偷袭', '高级吸血'],
    challengeSpellCoreSkills: ['高级法术暴击', '高级法术波动', '高级魔之心', '高级法术连击'],
    challengeCoreHighCount: 4,
    challengeSpecialCount: 1,
    cardTiers: ['high'],
    cardCount: 3,
    defaultAttackType: 'physical',
    minAttackCards: 2,
    maxSupportCards: 1,
    supportTypeFilter: true,
    sameTypeGroups: [],
    mainBooks: { physical: [], spell: [] },
    mainBookPriority: true,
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

    const sameTypeGroups = [];
    const sameTypeGroupOf = new Map();
    if (Array.isArray(ruleConfig.sameTypeGroups)) {
      ruleConfig.sameTypeGroups.forEach((groupConfig, groupIndex) => {
        const group = Array.isArray(groupConfig) ? groupConfig : groupConfig && groupConfig.members;
        if (!Array.isArray(group) || group.length < 2) {
          throwError('same type group must contain at least 2 skills');
        }
        if (!Array.isArray(groupConfig) && groupConfig && groupConfig.limit !== undefined && Number(groupConfig.limit) !== 1) {
          throwError(`same type group limit is currently fixed at 1: ${groupConfig.id || groupIndex}`);
        }
        for (const name of group) {
          if (typeof name !== 'string' || !skillByName.has(name)) {
            throwError(`same type group references unknown skill: ${name}`);
          }
          if (sameTypeGroupOf.has(name)) {
            throwError(`skill appears in multiple same type groups: ${name}`);
          }
          sameTypeGroupOf.set(name, groupIndex);
        }
        sameTypeGroups.push(group.slice());
      });
    }

    const mainBookSets = { physical: new Set(), spell: new Set() };
    if (ruleConfig.mainBooks && typeof ruleConfig.mainBooks === 'object') {
      for (const type of BOOK_ATTACK_TYPES) {
        const list = ruleConfig.mainBooks[type];
        if (list === undefined) continue;
        if (!Array.isArray(list)) throwError(`main books for ${type} must be an array`);
        for (const name of list) {
          const skill = skillByName.get(name);
          if (!skill) throwError(`main book references unknown skill: ${name}`);
          if (skill.tier !== 'high') throwError(`main book must be high tier: ${name}`);
          if (skill.category !== type) throwError(`main book category mismatch: ${name}`);
          mainBookSets[type].add(name);
        }
      }
    }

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

    function normalizeAttackType(value, fallback) {
      const candidate = value === undefined || value === null || value === ''
        ? fallback
        : value;
      if (!BOOK_ATTACK_TYPES.has(candidate)) throwError(`invalid attack type: ${candidate}`);
      return candidate;
    }

    function highCategoryOf(name) {
      const skill = skillInfo(name);
      if (skill.tier !== 'high') return null;
      if (!BOOK_CATEGORIES.has(skill.category)) {
        throwError(`missing high book category: ${name}`);
      }
      return skill.category;
    }

    function highTypesOf(name) {
      const skill = skillInfo(name);
      if (skill.tier !== 'high') return null;
      if (!Array.isArray(skill.types) || !skill.types.length) {
        throwError(`missing high book types: ${name}`);
      }
      if (skill.types.some((type) => !BOOK_ATTACK_TYPES.has(type))) {
        throwError(`invalid high book types: ${name}`);
      }
      if (skill.category === 'physical' && !skill.types.includes('physical')) {
        throwError(`physical book missing physical type: ${name}`);
      }
      if (skill.category === 'spell' && !skill.types.includes('spell')) {
        throwError(`spell book missing spell type: ${name}`);
      }
      return skill.types;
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
        category: skill.category || null,
        types: Array.isArray(skill.types) ? skill.types : null,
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

    function takeSameTypeRandom(pools, usedGroups) {
      const eligible = [];
      for (const pool of pools) {
        for (let i = 0; i < pool.length; i += 1) {
          const name = pool[i];
          const group = sameTypeGroupOf.get(name);
          if (group !== undefined && usedGroups.has(group)) continue;
          eligible.push({ pool, index: i });
        }
      }
      if (!eligible.length) return null;
      const choice = eligible[randomIndex(eligible.length)];
      const [name] = choice.pool.splice(choice.index, 1);
      const group = sameTypeGroupOf.get(name);
      if (group !== undefined) usedGroups.add(group);
      return name;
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
      const attackType = normalizeAttackType(opts.attackType, ruleConfig.defaultAttackType || 'physical');
      const coreSource = attackType === 'spell'
        ? ruleConfig.challengeSpellCoreSkills
        : coreNames;
      if (!Array.isArray(coreSource)) {
        throwError(`missing challenge core skills for ${attackType} attack type`);
      }
      const requestedCore = Number.isFinite(Number(opts.coreHigh))
        ? Number(opts.coreHigh)
        : (Number(ruleConfig.challengeCoreHighCount) || 4);
      const coreCount = Math.min(coreSource.length, Math.max(0, requestedCore), total);
      const chosen = [];
      for (const name of coreSource.slice(0, coreCount)) {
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

    function drawRound(pet, options) {
      const opts = options || {};
      const petNames = namesOnPet(pet);
      const cards = [];
      const cardCount = Math.max(1, Number(ruleConfig.cardCount) || 3);
      const configuredTiers = Array.isArray(ruleConfig.cardTiers) && ruleConfig.cardTiers.length
        ? ruleConfig.cardTiers
        : ['high'];
      const allowedTiers = new Set(configuredTiers);
      const requestedAttackType = opts.attackType !== undefined
        ? opts.attackType
        : ruleConfig.defaultAttackType;
      const attackType = normalizeAttackType(requestedAttackType, 'physical');
      const excludeNames = new Set();
      if (Array.isArray(opts.excludeNames)) {
        for (const item of opts.excludeNames) {
          const name = typeof item === 'string' ? item : item && item.name;
          if (name) excludeNames.add(name);
        }
      }
      const minAttackCards = Math.max(
        0,
        Math.min(
          cardCount,
          Number(opts.minAttackCards !== undefined ? opts.minAttackCards : ruleConfig.minAttackCards) || 0
        )
      );
      const maxSupportCards = Math.max(
        0,
        Math.min(
          cardCount,
          Number(opts.maxSupportCards !== undefined ? opts.maxSupportCards : ruleConfig.maxSupportCards) || 0
        )
      );
      const blockedByGroup = new Set();
      for (const group of sameTypeGroups) {
        if (group.some((name) => petNames.has(name))) {
          group.forEach((name) => blockedByGroup.add(name));
        }
      }
      const pool = cardPool(allowedTiers, petNames).filter((name) => {
        if (excludeNames.has(name)) return false;
        if (blockedByGroup.has(name)) return false;
        const category = highCategoryOf(name);
        if (category === null) return true;
        if (category === attackType) return true;
        if (category === 'support') {
          if (ruleConfig.supportTypeFilter === false) return true;
          return highTypesOf(name).includes(attackType);
        }
        return false;
      });
      if (pool.length < cardCount) {
        throwError(`not enough available red books at ${pet.length} skills`);
      }

      const attackPool = pool.filter((name) => highCategoryOf(name) === attackType);
      const supportPool = pool.filter((name) => highCategoryOf(name) === 'support');
      const otherPool = pool.filter((name) => highCategoryOf(name) === null);
      const mainSet = mainBookSets[attackType];
      const mainPriority = ruleConfig.mainBookPriority !== false;
      const mainAttackPool = mainPriority ? attackPool.filter((name) => mainSet.has(name)) : [];
      const secondaryAttackPool = mainPriority
        ? attackPool.filter((name) => !mainSet.has(name))
        : attackPool.slice();
      const picked = [];
      const usedGroups = new Set();
      let supportPicked = 0;

      // 先尽量凑足本局攻击书；主书优先于非主书攻击书。
      while (picked.length < Math.min(minAttackCards, cardCount)) {
        let name = takeSameTypeRandom([mainAttackPool], usedGroups);
        if (!name) name = takeSameTypeRandom([secondaryAttackPool], usedGroups);
        if (!name) break;
        picked.push(name);
      }

      // 其余位置先补主书，主书用尽后再从非主书攻击书 / 辅助书中抽取。
      while (picked.length < cardCount) {
        let name = takeSameTypeRandom([mainAttackPool], usedGroups);
        if (!name) {
          const allowSupport = supportPicked < maxSupportCards;
          const pools = allowSupport
            ? [secondaryAttackPool, supportPool, otherPool]
            : [secondaryAttackPool, otherPool];
          name = takeSameTypeRandom(pools, usedGroups);
          if (!name && !allowSupport) {
            // 攻击书不足时只能放宽辅助书上限，避免手牌不足三张。
            name = takeSameTypeRandom([supportPool], usedGroups);
          }
        }
        if (!name) throwError(`no available skill for red-book card at ${pet.length} skills`);
        if (highCategoryOf(name) === 'support') supportPicked += 1;
        picked.push(name);
      }

      // 洗牌，避免两张攻击书永远固定出现在前两格。
      for (let i = picked.length - 1; i > 0; i -= 1) {
        const j = randomIndex(i + 1);
        const temp = picked[i];
        picked[i] = picked[j];
        picked[j] = temp;
      }

      for (const name of picked) {
        if (!name) throwError(`no available skill for red-book card at ${pet.length} skills`);
        const skill = skillInfo(name);
        cards.push({
          name: skill.name,
          tier: skill.tier,
          category: skill.category,
          types: Array.isArray(skill.types) ? skill.types : null,
          main: mainSet.has(skill.name),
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
      for (const group of sameTypeGroups) {
        if (group.includes(bookName) && group.some((name) => petNames.has(name))) {
          throwError(`same type skill already present: ${bookName}`);
        }
      }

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
