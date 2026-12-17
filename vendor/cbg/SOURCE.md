# cbg 技能资源

本目录从 `/home/ubuntu/workspace/cbg` 复制而来：

- `skill-icons.js` ← `/home/ubuntu/workspace/cbg/assets/skill-icons.js`
  - 全局 `CBG_SKILL_ICONS`：170 个技能名 → 40×40 JPEG data URI。
  - 文件头来源注释：图标来自 yzz.cn 召唤兽技能查询器，经重压缩后内嵌。
- `pet-skills.js` ← `/home/ubuntu/workspace/cbg/config/pet-skills.js`
  - 全局 `CBGConfig.petSkills` / `module.exports`：170 条技能（n / lv / v / w / d）。

`tools/build-data.js` 会读取本目录两份文件，生成：

- `generated/cbg-skills.js`：技能名、档位、说明、图标。
- `config/skill-order.js`：本作技能顺序表（社区参考 + 兜底）。

不要直接修改本目录的两个源文件；如需更新图标，从 cbg 源目录重新复制并执行构建脚本。
