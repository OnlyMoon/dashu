# 高清技能图集

原图 `skill-sheet.png` 为用户提供的《奇幻技能徽章高清重制图集》，1635×962，17 列 × 10 行。沿用 `vendor/cbg/skill-icons.js` 的技能名顺序。

- `tools/build-icon-atlas.py` 按原图实际分隔线，从每格中央取 90×90 像素，四周各复制 2 像素边缘，避免缩放时串色。
- 游戏使用 `skill-atlas.webp`（1598×940，质量 94）。170 个技能、书卡和动画共用一张图集。
- 更换原图时先核对行列分界数组 X 和 Y，再运行 `npm run build:data` 重建图集、映射和技能数据。
