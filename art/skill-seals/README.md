# Leafer 技能印记

以 483fdb2 的 40 像素金底技能格为风格参考。四张 6×6 生图合批结果按绿色通道阈值 130 提取成黑白印模，按行优先排列。mapping.json 中 null 表示未使用。同名高级技能默认使用普通版印模，只有墨色不同。特殊技能使用红墨，保留游戏的「特」标记。

在仓库根目录运行 `node tools/build-skill-seals.mjs` 重建 assets/icons/skill-seals.png，再运行 `npm run build:leafer` 生成三端 WebP。图集沿用 generated/cbg-skills.js 的技能编号与两像素出血。原版 HTML 继续使用独立的 skill-atlas.webp。
