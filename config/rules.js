/* 本作规则参数（社区参考模型，非官方公式）。可由后续版本继续调整。 */
(function (root) {
  'use strict';

  const GAME_RULE_CONFIG = {
    classicSlots: 4,
    challengeMin: 7,
    challengeMax: 16,
    visibleSlots: 16,
    pageFlip: false,
    cycleWindow: 3,
    conflictChance: 0.5,
    targetSelection: 'uniform',

    classicInitialSkills: ['必杀', '连击', '偷袭', '吸血'],
    challengeCoreSkills: ['高级必杀', '高级连击', '高级偷袭', '高级吸血'],
    // 法术流挑战 / 经典红底核心：与物理核心一一对应，保证两种流派都有 4 个高级红底。
    challengeSpellCoreSkills: ['高级法术暴击', '高级法术波动', '高级魔之心', '高级法术连击'],
    // 挑战每关开局由关卡数据附带 1-3 个特殊技能（计入红格，可被红书顶掉）；
    // 具体每关的 n / 特殊数量 / 红底数量见 config/stages.js。
    challengeCoreHighCount: 4,
    challengeSpecialCount: 1,

    // 高级兽决按功能分为物理 / 法术 / 辅助三类；每局只启用一种攻击流派。
    bookAttackTypes: ['physical', 'spell'],
    bookCategories: ['physical', 'spell', 'support'],
    bookCategoryLabels: {
      physical: '物理',
      spell: '法术',
      support: '辅助',
    },
    defaultAttackType: 'physical',

    // 每轮固定三张红书：只从 high（高级兽决）中抽取，三张互不重复且避开灵宠已有技能。
    // 手牌只允许本局攻击类型 + 辅助；优先保证至少 2 张攻击书，攻击书不足时由辅助补位。
    cardTiers: ['high'],
    cardCount: 3,
    minAttackCards: 2,
    maxSupportCards: 1,
    // 辅助按适用流派过滤：物理局只出物理型 / 双型辅助，法术局只出法术型 / 双型辅助。
    supportTypeFilter: true,

    // 同类型表：同组兽决同时最多出现 limit 本（当前固定 1）。
    // 当前生效范围：灵宠与手牌一起判断；灵宠已有组内成员时，其余成员不再出书。
    // 后续新增同类型组时，按同样结构追加即可，例如：
    // { id: '...', name: '...', members: ['...', '...'], limit: 1, scope: 'pet+hand' }
    sameTypeGroups: [
      {
        id: 'four-aoe',
        name: '四系群法',
        members: ['地狱烈火', '奔雷咒', '水漫金山', '泰山压顶'],
        limit: 1,
        scope: 'pet+hand',
      },
    ],

    // 主书：电脑版社区口径中的核心输出书，不是网易官方术语。
    // 参考社区“连必吸夜偷”以及“高魔心 / 高法暴 / 高法连 / 高法波”的法系主书说法；
    // 高级神佑复生等生存书在本作仍归辅助，不列入主书。
    mainBooks: {
      physical: ['高级连击', '高级必杀', '高级偷袭', '高级夜战', '高级吸血'],
      spell: ['高级魔之心', '高级法术暴击', '高级法术连击', '高级法术波动'],
    },
    // 主书可用时优先进入手牌；主书用尽后才从非主书攻击书 / 辅助书中补位。
    mainBookPriority: true,

    tierLabels: {
      high: '高级兽决',
      low: '低级兽决',
      weak: '低级兽决',
      sp: '特殊技能',
    },

    // 计算规则：每轮只使用 1 张；其余作废；无失败。
    // 挑战中特殊技能被顶掉仍可继续并全红通关，但本局不计完美通关。
    unlimitedBooks: true,
    hasFailure: false,
    perfectRequiresSpecial: true,
  };

  root.GAME_RULE_CONFIG = GAME_RULE_CONFIG;
  if (typeof module !== 'undefined' && module.exports) module.exports = GAME_RULE_CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this);
