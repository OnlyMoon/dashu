# cbg 技能资源

本目录从 `/home/ubuntu/workspace/cbg` 复制而来：

- `skill-icons.js` ← `/home/ubuntu/workspace/cbg/assets/skill-icons.js`
  - 全局 `CBG_SKILL_ICONS`：170 个技能名 → 40×40 JPEG data URI。
  - 文件头来源注释：图标来自 yzz.cn 召唤兽技能查询器，经重压缩后内嵌。
- `pet-skills.js` ← `/home/ubuntu/workspace/cbg/config/pet-skills.js`
  - 全局 `CBGConfig.petSkills` / `module.exports`：170 条技能（n / lv / v / w / d）。

`tools/build-icon-atlas.py` 读取本目录的 `skill-icons.js`，生成：

- `assets/icons/skill-atlas.webp`：170 个 40×40 图标的单张 WebP 图集。
- `generated/icon-atlas.json`：图集布局与技能名 → 下标映射。

`tools/build-data.js` 再读取本目录两份文件与图集映射，生成：

- `generated/cbg-skills.js`：技能名、档位、说明、图集下标。
- `config/skill-order.js`：本作技能顺序表（社区参考 + 兜底）。

不要直接修改本目录的两个源文件；如需更新图标，从 cbg 源目录重新复制并执行
`npm run build:data`（先重建图集再重建数据）。

注意：2026-12-18 曾短暂在打包图集时用 `art/skill-icons-v2-high-final-v13b/crops/`
的即梦重绘版覆盖 7 个高级技能图标（高级必杀、高级偷袭、高级连击、高级强力、
高级吸血、高级夜战、高级防御）；按用户要求已还原，当前 170 个技能图标全部使用
本目录的源文件。
