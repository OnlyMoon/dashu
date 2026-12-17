#!/usr/bin/env node
/*
 * 从 vendor/cbg 的图标表与技能配置生成：
 *  - generated/cbg-skills.js  技能名、档位、说明、图标（data URI）
 *  - config/skill-order.js     本作 170 项技能顺序表
 *
 * 技能图标与文字来自 cbg 目录；技能顺序是本作为玩法整理的配置，
 * 不是官方内部数据。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const vendorDir = path.join(root, 'vendor', 'cbg');

function loadCbg() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(vendorDir, 'skill-icons.js'), 'utf8'), sandbox, { filename: 'vendor/cbg/skill-icons.js' });
  vm.runInContext(fs.readFileSync(path.join(vendorDir, 'pet-skills.js'), 'utf8'), sandbox, { filename: 'vendor/cbg/pet-skills.js' });
  return {
    icons: sandbox.CBG_SKILL_ICONS,
    skills: sandbox.CBGConfig && sandbox.CBGConfig.petSkills,
  };
}

/*
 * 基础顺序：
 * 前 15 项参考玩家社区流传的攻宠出书顺序，其余为法宠 / 前排书补充。
 * 对于“高级X”且存在低级同名对应技能（X）的，把低级版本紧跟在高级之后。
 * 其余技能按照 high → sp → low/weak 的原 cbg 顺序追加兜底。
 */
const COMMUNITY_BASE_ORDER = [
  // 攻宠参考顺序（社区）
  '高级必杀', '高级幸运', '高级敏捷', '高级偷袭', '善恶有报', '高级夜战', '高级强力',
  '高级反震', '高级吸血', '高级连击', '高级隐身', '高级感知', '力劈华山', '高级神佑复生', '高级驱鬼',
  // 法宠参考顺序（社区）
  '高级法术暴击', '高级法术波动', '高级魔之心', '高级法术连击', '高级法术抵抗',
  // 前排 / 特殊技能补充
  '高级招架', '须弥真言', '净台妙谛', '观照万象', '出其不意',
];

function buildOrder(skills) {
  const byName = new Map(skills.map((s) => [s.n, s]));
  const order = [];
  const added = new Set();
  const missingBase = [];

  function add(name) {
    if (!byName.has(name) || added.has(name)) return false;
    order.push(name);
    added.add(name);
    return true;
  }

  for (const baseName of COMMUNITY_BASE_ORDER) {
    const base = byName.get(baseName);
    if (!base) {
      missingBase.push(baseName);
      continue;
    }
    add(baseName);
    if (base.lv === 'high' && baseName.startsWith('高级')) {
      const lowName = baseName.slice(2);
      const low = byName.get(lowName);
      if (low && (low.lv === 'low' || low.lv === 'weak')) add(lowName);
    }
  }

  const fallbackTiers = ['high', 'sp', 'low', 'weak'];
  for (const tier of fallbackTiers) {
    for (const skill of skills) {
      if (skill.lv === tier) add(skill.n);
    }
  }
  // 极端兜底：保证所有技能都能落到顺序表里。
  for (const skill of skills) add(skill.n);

  if (order.length !== skills.length) {
    throw new Error(`skill order incomplete: ${order.length}/${skills.length}`);
  }
  return { order, missingBase };
}

function umdVar(rootName, varName, jsLiteral, comment) {
  return `${comment}\n` +
    `(function (root) {\n` +
    `  'use strict';\n` +
    `  const ${varName} = ${jsLiteral};\n` +
    `  root.${rootName} = ${varName};\n` +
    `  if (typeof module !== 'undefined' && module.exports) module.exports = ${varName};\n` +
    `})(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
}

function main() {
  const { icons, skills: petSkills } = loadCbg();
  if (!icons || !petSkills) throw new Error('cbg files did not expose expected globals');
  if (Object.keys(icons).length !== 170) throw new Error(`expected 170 icons, got ${Object.keys(icons).length}`);
  if (petSkills.length !== 170) throw new Error(`expected 170 skills, got ${petSkills.length}`);

  const missingIcons = petSkills.filter((s) => !icons[s.n]).map((s) => s.n);
  if (missingIcons.length) throw new Error(`missing icons: ${missingIcons.join(', ')}`);

  const skills = petSkills.map((s) => ({
    name: s.n,
    tier: s.lv,
    description: s.d,
    icon: icons[s.n],
  }));

  const { order, missingBase } = buildOrder(petSkills);

  const tierCounts = skills.reduce((acc, s) => {
    acc[s.tier] = (acc[s.tier] || 0) + 1;
    return acc;
  }, {});
  if (tierCounts.high !== 46 || tierCounts.low !== 56 || tierCounts.weak !== 5 || tierCounts.sp !== 63) {
    throw new Error(`unexpected tier counts: ${JSON.stringify(tierCounts)}`);
  }

  const requiredInitial = ['必杀', '连击', '偷袭', '吸血', '高级必杀', '高级连击', '高级偷袭', '高级吸血'];
  for (const name of requiredInitial) {
    if (!petSkills.some((s) => s.n === name)) throw new Error(`missing initial skill: ${name}`);
  }
  for (const name of order) {
    if (!petSkills.some((s) => s.n === name)) throw new Error(`order contains unknown skill: ${name}`);
  }

  const skillsFile = umdVar(
    'CBG_GAME_SKILLS',
    'CBG_GAME_SKILLS',
    JSON.stringify({ source: 'vendor/cbg', tiers: tierCounts, skills }, null, 0),
    '/* 技能名、档位、说明、图标。图标来自 cbg，说明来自 cbg pet-skills。 */',
  );
  fs.writeFileSync(path.join(root, 'generated', 'cbg-skills.js'), skillsFile);

  const orderFile = umdVar(
    'GAME_SKILL_ORDER',
    'GAME_SKILL_ORDER',
    JSON.stringify(order, null, 2),
    '/* 本作技能顺序表：共 170 项；社区参考 + 兜底顺序；非官方内部数据。 */',
  );
  fs.writeFileSync(path.join(root, 'config', 'skill-order.js'), orderFile);

  console.log(`built ${skills.length} skills; order ${order.length}; tiers ${JSON.stringify(tierCounts)}`);
  if (missingBase.length) console.warn('missing base order names:', missingBase.join(', '));
  console.log('first 12 order:', order.slice(0, 12).join(' → '));
  console.log('initial classic ranks:', ['必杀', '连击', '偷袭', '吸血'].map((n) => `${n}:${order.indexOf(n)}`).join(' '));
  console.log('challenge core ranks:', ['高级必杀', '高级连击', '高级偷袭', '高级吸血'].map((n) => `${n}:${order.indexOf(n)}`).join(' '));
}

main();
