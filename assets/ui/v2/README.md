# UI 元素素材 v2 · 第 1 版

当前目录：`/home/ubuntu/dashu/assets/ui/v2/`（站内路径 `/assets/ui/v2/`）。

全部为透明背景 RGBA，共 16 件；来自同一张 4×4 UI 元件大图，已逐件切好。每件同时提供
`.png` 源图和同名 `.webp` 运行时版（quality 85），`styles.css` 只引用 `.webp`。

- 主图：`ui-sheet.png`（2048×2048，RGBA，透明背景）
- 预览：`ui-sheet-preview.png`（棋盘格预览，仅用于查看透明效果，不是素材）
- 切割件：`elements/`（16 件；每件为 `.png` 源图 + `.webp` 运行时版，透明背景，外围留 12px 透明边）
- 清单：`manifest.json`

![预览](ui-sheet-preview.png)

## 元件清单

| 文件 | 行/列 | 尺寸 | 用途 |
|---|---:|---:|---|
| `elements/button-primary-red.png` | 1 / 1 | 528×211 | 朱红金边主按钮（空白） |
| `elements/button-secondary-jade.png` | 1 / 2 | 486×207 | 深青玉金边次按钮（空白） |
| `elements/button-gold.png` | 1 / 3 | 479×204 | 金色确认按钮（空白） |
| `elements/button-dark.png` | 1 / 4 | 481×205 | 墨色金边按钮（空白） |
| `elements/title-tab-red.png` | 2 / 1 | 534×195 | 朱红金边标题签（空白） |
| `elements/window-panel.png` | 2 / 2 | 500×409 | 墨玉金边窗口面板（空） |
| `elements/icon-button-round.png` | 2 / 3 | 358×361 | 圆形图标按钮底（空白） |
| `elements/progress-capsule.png` | 2 / 4 | 503×216 | 墨玉金边进度胶囊（空白） |
| `elements/skill-cell-red.png` | 3 / 1 | 384×389 | 朱红技能格底 |
| `elements/skill-cell-blue.png` | 3 / 2 | 385×389 | 靛青技能格底 |
| `elements/skill-cell-purple.png` | 3 / 3 | 383×389 | 灵紫技能格底 |
| `elements/skill-cell-empty.png` | 3 / 4 | 394×394 | 暗色空技能格底 |
| `elements/book-card-normal.png` | 4 / 1 | 419×563 | 魔兽要诀书卡底（蓝 / 普通） |
| `elements/book-card-high.png` | 4 / 2 | 420×563 | 高级魔兽要诀书卡底（红） |
| `elements/book-card-super.png` | 4 / 3 | 418×563 | 超级魔兽要诀书卡底（紫） |
| `elements/gem-badge-gold.png` | 4 / 4 | 396×515 | 金色宝石徽章底 |

> 九宫格衍生件：`elements/window-panel-9slice.png`（源图）/ `.webp`（运行时），500×409，RGBA。它由 `window-panel.png` 擦掉四边中点的小纹样、保留四角云纹得到，专门给 CSS `border-image` 做九宫格（切片 150）；原图仍保留。

## 游戏内用法

- `window-panel-9slice.webp`（PNG 源图同名）：对局打书台（`.pet-panel`）与弹层外框；用 CSS `border-image` 九宫格（切片 150，打书台 18px 边框、弹层 24px 边框），中心直接使用生成面板底色，不再叠自定义渐变内衬。原图 `window-panel.png` 保留作素材源。
- `button-primary-red.png` / `button-secondary-jade.png` / `button-gold.png` / `button-dark.png`：主页模式按钮、弹层操作按钮。
- `title-tab-red.png`：主页字标牌与弹层标题签。
- `icon-button-round.png`：顶部返回 / 设置、弹层关闭、章节徽章、数值图标。
- `progress-capsule.png`：主页挑战进度、对局数值胶囊、选关进度胶囊。
- `skill-cell-red / blue / purple / empty.png`：4×4 技能格与选关空状态卡片底。
- `book-card-normal / high / super.png`：底部三张手牌底。
- `gem-badge-gold.png`：胜利 / 神兽升级印章。

以上窗口、按钮、标题签、进度胶囊与数值条均以原图 + CSS `border-image` 九宫格缩放，没有再单独切九宫格图。

## 使用说明

- 所有元件内都没有文字、数字、Logo 或图标；按钮、标题签、书卡中心为空，文字和技能图标请用 HTML/CSS 叠层。
- 蓝色书卡对应普通魔兽要诀，红色对应高级魔兽要诀，紫色对应超级魔兽要诀；技能格同理。
- `icon-button-round.png` 可直接叠现有齿轮 / 返回 / 关闭图标；`window-panel.png` 是完整空面板底。
- 切割件外围有 12px 透明留边；如需贴合可自行 trim。
- 本版不含 hover / pressed 态与独立图标；九宫格缩放由游戏样式层直接引用原图完成。

## 生成记录

- 2026-12-17，纯文生图 1 张（没有传参考图、没有用图生图），模型 `doubao-seedream-5-0-flash-260915`，2048×2048，seed `20261221`。
- 因为账号目前没有开通 Seedream 5.5 的原生透明文生图，先用纯品红背景生成整张 UI 元件图，再在本地抠成真正带 alpha 的 PNG；主图和切割件都是 RGBA。
- 原始品红底图：`art/ui-kit-chroma-v1/images/img-01.jpg`；提示词：`art/prompts/ui-kit-chroma-v1.txt`。
- 没有拆成多次请求，整张表只生成 1 张。
- 运行时 WebP 由同一切割脚本一并输出（`elements/<name>.webp`，quality 85）；PNG 保留为源图，不再被页面加载。
