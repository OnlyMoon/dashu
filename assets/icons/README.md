# 技能图标图集

`skill-atlas.webp`（698×411，WebP quality 85）由 `tools/build-icon-atlas.py` 从
`vendor/cbg/skill-icons.js` 的 170 张 40×40 JPEG 图标本地打包生成，不调用生图接口。
170 张全部使用 cbg 原图：高级必杀、高级偷袭、高级连击、高级强力、高级吸血、
高级夜战、高级防御 这 7 个高级图标此前试产的即梦重绘版已按要求还原。

- 布局：17 列 × 10 行，单格 40×40，格间隔 1px，四周留白 1px。
- 映射：`generated/icon-atlas.json` 保存 `技能名 → 图集下标`，由 `tools/build-data.js` 写入 `generated/cbg-skills.js` 的 `icon` 字段（整数下标）与 `iconAtlas` 元数据。
- 渲染：`app.js` 把下标换算成 CSS `background-position`；`styles.css` 的 `.atlas-icon` 用一张 `background-image` + 百分比 `background-size` 显示单格，技能格（40px）、书卡（40px）与特殊目标图标（15px）共用同一张图集。
- 重建：`npm run build:data`（先运行本图集脚本，再重建技能数据与顺序表）。
- 覆盖：`tools/build-icon-atlas.py` 保留 `OVERRIDES` 覆盖表但当前为空；
  以后如需再次接入自定义图标，按 `技能名 → 源图` 填入后重跑即可。
