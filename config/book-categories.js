/*
 * 高级兽决归类表（物理 / 法术 / 辅助）与辅助类型（物理型 / 法术型 / 双型）。
 *
 * 分类依据：
 * - 《梦幻西游》电脑版官方「魔兽要诀」技能说明：
 *   https://xyq.163.com/introduce/dj011.html
 * - 官方「多技能宠打书教程」中的攻击类 / 防御类 / 辅助类 / 恢复类划分：
 *   https://xyq.163.com/gl/2008/9/15/123_192528.html
 * - 玩家社区常见的攻宠 / 法宠 / 辅助兽决分类：
 *   https://my.163.com/gonglue/2015/10/26/19555_576386.html
 *
 * 口径：
 * - 物理：只强化物理攻击、物理命中 / 暴击 / 连击，或由物理攻击触发的技能；
 * - 法术：只强化法术攻击、法术暴击 / 连击 / 波动，或主动法术输出的技能；
 * - 辅助：防御、恢复、速度、抗性、通用增伤 / 驱鬼等；
 *   其中再按适用流派标注为物理型、法术型或物理 / 法术双型。
 *
 * 说明：高级反击的伤害取决于自身物理伤害，只适合物理宠，归入物理类；
 * 高级反震的伤害取决于所受伤害、不依赖自身物理面板，各类型宠物都可使用，归入辅助类；
 * 高级隐身只能配合物理宠使用，归入物理类；高级驱鬼、高级遗志同时服务物理与法术，归入辅助类。
 * 辅助型别中，物理型只给物理局出，法术型只给法术局出，双型两边都出。
 */
(function (root) {
  'use strict';

  const BOOK_ATTACK_TYPES = ['physical', 'spell'];
  const BOOK_CATEGORIES = ['physical', 'spell', 'support'];
  const BOOK_CATEGORY_LABELS = {
    physical: '物理',
    spell: '法术',
    support: '辅助',
  };
  const SUPPORT_TYPE_LABELS = {
    physical: '物理型',
    spell: '法术型',
    both: '双型',
  };

  const HIGH_BOOK_CATEGORIES = {
    // 物理（12）
    '高级反击': 'physical',
    '高级吸血': 'physical',
    '高级连击': 'physical',
    '高级飞行': 'physical',
    '高级夜战': 'physical',
    '高级隐身': 'physical',
    '高级必杀': 'physical',
    '高级强力': 'physical',
    '高级偷袭': 'physical',
    '高级毒': 'physical',
    '高级合纵': 'physical',
    '高级进击必杀': 'physical',

    // 法术（9）
    '高级魔之心': 'spell',
    '奔雷咒': 'spell',
    '泰山压顶': 'spell',
    '水漫金山': 'spell',
    '地狱烈火': 'spell',
    '高级法术连击': 'spell',
    '高级法术暴击': 'spell',
    '高级法术波动': 'spell',
    '高级进击法暴': 'spell',

    // 辅助（25）
    '高级反震': 'support',
    '高级感知': 'support',
    '高级再生': 'support',
    '高级冥思': 'support',
    '高级慧根': 'support',
    '高级幸运': 'support',
    '高级神迹': 'support',
    '高级招架': 'support',
    '高级永恒': 'support',
    '高级敏捷': 'support',
    '高级防御': 'support',
    '高级鬼魂术': 'support',
    '高级神佑复生': 'support',
    '高级精神集中': 'support',
    '高级否定信仰': 'support',
    '高级雷属性吸收': 'support',
    '高级土属性吸收': 'support',
    '高级火属性吸收': 'support',
    '高级水属性吸收': 'support',
    '移花接木': 'support',
    '高级法术抵抗': 'support',
    '高级盾气': 'support',
    '高级独行': 'support',
    '高级遗志': 'support',
    '高级驱鬼': 'support',
  };

  // 辅助兽决的适用流派：数组里同时含 physical / spell 表示双型，两边都能出。
  const HIGH_BOOK_SUPPORT_TYPES = {
    // 物理型（2）
    '高级招架': ['physical'],
    '高级盾气': ['physical'],

    // 法术型（9）
    '高级冥思': ['spell'],
    '高级慧根': ['spell'],
    '高级精神集中': ['spell'],
    '高级否定信仰': ['spell'],
    '高级雷属性吸收': ['spell'],
    '高级土属性吸收': ['spell'],
    '高级火属性吸收': ['spell'],
    '高级水属性吸收': ['spell'],
    '高级法术抵抗': ['spell'],

    // 双型（14）：物理局与法术局都可出
    '高级反震': ['physical', 'spell'],
    '高级感知': ['physical', 'spell'],
    '高级再生': ['physical', 'spell'],
    '高级幸运': ['physical', 'spell'],
    '高级神迹': ['physical', 'spell'],
    '高级永恒': ['physical', 'spell'],
    '高级敏捷': ['physical', 'spell'],
    '高级防御': ['physical', 'spell'],
    '高级鬼魂术': ['physical', 'spell'],
    '高级神佑复生': ['physical', 'spell'],
    '移花接木': ['physical', 'spell'],
    '高级独行': ['physical', 'spell'],
    '高级遗志': ['physical', 'spell'],
    '高级驱鬼': ['physical', 'spell'],
  };

  root.GAME_BOOK_CATEGORIES = {
    attackTypes: BOOK_ATTACK_TYPES,
    categories: BOOK_CATEGORIES,
    labels: BOOK_CATEGORY_LABELS,
    supportTypeLabels: SUPPORT_TYPE_LABELS,
    high: HIGH_BOOK_CATEGORIES,
    supportTypes: HIGH_BOOK_SUPPORT_TYPES,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      BOOK_ATTACK_TYPES,
      BOOK_CATEGORIES,
      BOOK_CATEGORY_LABELS,
      SUPPORT_TYPE_LABELS,
      HIGH_BOOK_CATEGORIES,
      HIGH_BOOK_SUPPORT_TYPES,
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
