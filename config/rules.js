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
    // 挑战每关开局由关卡数据附带 1-3 个特殊技能（计入红格，可被红书顶掉）；
    // 具体每关的 n / 特殊数量 / 红底数量见 config/stages.js。
    challengeCoreHighCount: 4,
    challengeSpecialCount: 1,

    // 每轮固定三张红书：只从 high（高级兽决）中抽取，三张互不重复且避开灵宠已有技能。
    cardTiers: ['high'],
    cardCount: 3,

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
