/*
 * 冲突跳位表（初版示例配置）。
 * 每条：newSkill 打入时，若 existingSkill 在场，则按 chance 触发跳位；
 * existingSkill 向 side（front / back）跳，挤掉该端位的技能。
 *
 * 说明：这是依据玩家社区常见冲突对整理的玩法配置，不是官方内部公式。
 * 方向、概率、完整列表都可以继续调整。
 */
(function (root) {
  'use strict';

  const GAME_SKILL_CONFLICTS = [
    // 高级神佑复生 ↔ 力劈华山
    { newSkill: '高级神佑复生', existingSkill: '力劈华山', side: 'front', chance: 0.5 },
    { newSkill: '力劈华山', existingSkill: '高级神佑复生', side: 'back', chance: 0.5 },

    // 须弥真言 ↔ 再生
    { newSkill: '须弥真言', existingSkill: '再生', side: 'back', chance: 0.5 },
    { newSkill: '再生', existingSkill: '须弥真言', side: 'front', chance: 0.5 },

    // 高级感知 ↔ 鬼魂术
    { newSkill: '高级感知', existingSkill: '鬼魂术', side: 'front', chance: 0.5 },
    { newSkill: '鬼魂术', existingSkill: '高级感知', side: 'back', chance: 0.5 },

    // 高级夜战 ↔ 连击
    { newSkill: '高级夜战', existingSkill: '连击', side: 'back', chance: 0.5 },
    { newSkill: '连击', existingSkill: '高级夜战', side: 'front', chance: 0.5 },
  ];

  root.GAME_SKILL_CONFLICTS = GAME_SKILL_CONFLICTS;
  if (typeof module !== 'undefined' && module.exports) module.exports = GAME_SKILL_CONFLICTS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
