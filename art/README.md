# AI 生图产物目录（即梦 / Seedream）

本目录用于存放 AI 生成的图片。生图管线已抓取到本机工作目录之外的
`/home/ubuntu/workspace/jimeng-image-pipeline`。

> 管线特意不放在 `dashu` 里，避免被本项目的静态服务器意外对外提供访问；
> `art/` 里的图片会被同源公开，请只放适合公开的生成图。

整体视觉方向（色板、材质、图标与提示词规范）见
[`../docs/STYLE.md`](../docs/STYLE.md)，可视预览见
[`../docs/style-preview.html`](../docs/style-preview.html)。

端游风格提炼版 v2（明亮三界 / 神兽 / 书灵兽）见
[`../docs/STYLE-MHXY.md`](../docs/STYLE-MHXY.md)，可视预览见
[`../docs/style-preview-mhxy.html`](../docs/style-preview-mhxy.html)。

> **当前项目约定：只用文生图（文字描述）。**
> 不要使用 `--image`、图生图或参考图；需要统一角色时，把关键特征写进描述
> （可参考 `prompts/` 里的文本）。只有用户明确要求时才例外。

## 硬性规则：小图标必须合批输出

- 技能图标、按钮、徽章等**小图标不得逐个生成**：一次只出一张包含多枚图标的图标集
  （如 4×4 / 6×6 网格，统一画风、统一背景、每格居中留白、图标完整），再本地按格裁切。
- 逐张生成按张计费，太贵；合批就是为了省钱。
- 注意：`--group` 是“一次请求返回多张独立图片”，仍然按张计费，**不能替代合批图标集**。

图标集合批的提示词示例：

```text
一张 4×4 网格的国风游戏图标集合，共 16 个图标，每格居中一个独立图标，
格子之间留白均匀，统一 Q 版手绘风格，纯色背景，无文字、无水印，
每个图标完整不裁切、互不重叠。
```

## 快速使用

本目录下的 `jimeng` 是包装脚本，会自动把产物写入 `art/<run_id>/`：

```bash
cd /home/ubuntu/dashu

# 先 dry-run 看请求体（不调用 API、不花钱）
./art/jimeng gen --desc "一只坐在窗台上的橘猫，暖色阳光，电影感" --dry-run

# 纯文生图
./art/jimeng gen --desc "国风 Q 版魔兽，金色光环，纯色背景" --size 2K

# 用描述文件生图（当前项目推荐；不传 --image）
./art/jimeng gen --desc-file art/prompts/shuling-beast-base.txt --size 2K

# 组图（一次请求生成一组相关图）
./art/jimeng gen --desc "同一角色的四季穿搭组图，统一画风" --group 4

# 批量清单（JSONL，格式见管线 README / examples/tasks.jsonl）
./art/jimeng batch --tasks /home/ubuntu/dashu/art/tasks.jsonl --concurrency 2

# 查看某次 run 的状态 / 断点续跑
./art/jimeng status --run-id <run_id>
./art/jimeng batch --run-id <run_id>

# 从 art/ 原图重新生成游戏用裁切 / 透明素材（不调用 API）
python3 art/prepare-game-assets.py
```

## 管线要点

- 模型：`doubao-seedream-5-0-flash-260915`（火山方舟 Seedream 5.0 flash，即梦同源模型）
- 接口：`POST https://ark.cn-beijing.volces.com/api/v3/images/generations`
- 支持：图 + 文生图、纯文生图、组图（`group`）、固定种子、多参考图（≤10 张、单张 ≤10MB）、
  指令改图（`--model seededit`，该模型当前账号未开通，直接用默认 Seedream + 描述即可）
- 管线能力支持图 + 文生图，但**当前项目按用户约定只用纯文生图**，不传 `--image`
- 特性：并发、断点续跑、dry-run、失败重跑；零第三方 Python 依赖（Python ≥ 3.10）
- 按张计费（约 0.2~0.3 元/张量级），批量前先 `--dry-run` 或小 `--n` 试跑
- API Key 由管线目录的 `.env` 管理（600 权限），不要复制到本目录

产物结构：

```
art/<run_id>/
├── state.json        # 任务状态 / 用量（续跑依据）
├── requests.jsonl    # 实际请求体（图片字段已截断）
└── images/
    ├── img-01-01.jpg
    └── ...
```

## 已生成

- 2026-12-17 · **纯文生图**批次 `20261217-172116-fd09bf/`：
  - `images/sanjie-bookshop-01.jpg` — 2.5D 三界书斋场景（2048×1152，seed 20261219，提示词 `prompts/sanjie-bookshop.txt`）
  - `images/shuling-awakened-01.jpg` — 书灵兽神兽形态（1664×2496，seed 20261218，提示词 `prompts/shuling-awakened.txt`）
- 2026-12-17 · **纯文生图**：`moshou-yaojue-tiers-v1/images/img-01.jpg` — 三档魔兽要诀书册
  （蓝/普通、红/高级、紫/超级，2048×1152，seed 20261220，提示词 `prompts/moshou-yaojue-tiers.txt`）。
- 2026-12-17 · **纯文生图**：`ui-kit-chroma-v1/images/img-01.jpg` — 16 件 UI 元件表（纯品红底，供本地抠透明）
  （2048×2048，seed 20261221，提示词 `prompts/ui-kit-chroma-v1.txt`）。切割成品在 `../assets/ui/v2/`：透明主图、16 件独立 PNG 源图 + 同名 WebP 运行时版、`manifest.json`、`README.md`。
- 2026-12-17 · **落地到游戏**：`prepare-game-assets.py` 从已生成原图裁切 / 抠透明，输出
  `assets/bg/sanjie-bookshop.webp`（1600×900 场景底图）、
  `assets/beasts/shuling-awakened.{webp,png}`（胜利神兽，WebP 550×721、PNG 回退）、
  `assets/beasts/shuling-base.{webp,png}`（基础形态全身）、
  `assets/beasts/shuling-portrait.{webp,png}`（灵宠头像方形裁切，WebP 320×320）。
  16 件 UI 元件已在 `assets/ui/v2/` 接入主页、选关、对局、弹层与胜利界面；脚本还把 `window-panel.png` 的四边中点纹样擦掉、派生 `window-panel-9slice.png` / `.webp` 给窗口 / 弹层做 CSS 九宫格。该脚本只做本地处理，不调用生图接口；依赖 Pillow / numpy / scipy（与 `ui-kit-chroma-v1/process.py` 相同）。
- 2026-12-17 · **Web 资源优化**：页面运行时图片统一改为 WebP；170 个技能图标由 `tools/build-icon-atlas.py` 合为单张 698×411 WebP 图集（17×10，40px 格，1px 间隔与留白），技能数据只存图集下标；`tools/serve.js` 增加 gzip 与 ETag。首屏总传输量约从 4.4 MB 降到 1.1 MB。
- 2026-12-17 · **旧方法 / 已停用**：`shuling-anchor-v1/images/img-01.jpg` — 书灵兽基础锚点
  （2048×2048，seed 20261217；当时用了 `--image docs/assets/shuling-beast.png` 做参考图生图）。
  按用户要求，后续不再用图生图；这次只复用了它的产物做灵宠头像（`assets/beasts/shuling-portrait.*`）与基础形态参考，没有重新用图生图。

## 术语口径

- 三档技能书统一为：**魔兽要诀**（蓝 / 普通）、**高级魔兽要诀**（红）、**超级魔兽要诀**（紫）。
- 素材、提示词、风格文档统一使用这三档；不把行为名当素材名。
- 旧的图生图提示词已移到 `prompts/deprecated/shuling-beast-anchor-img2img.txt`，不再作为当前提示词。

## 透明通道

- 管线现已支持 `--background` 与 `--output-format`；文生图原生透明（RGBA）需要 Seedream 5.5（`--model doubao-seedream-5-5-261028 --background transparent --output-format png`），当前账号尚未开通该模型。
- 当前 UI 元件素材的替代流程：5.0 flash 生成纯品红底图，再本地抠像、补 alpha、切割。成品拆件在 `assets/ui/v2/`，是真正的 RGBA PNG；原始品红底图保留在 `art/ui-kit-chroma-v1/`。
- 书灵兽原图（深青底 / 米白纸底）也由 `art/prepare-game-assets.py` 抠成透明，输出 WebP + PNG 回退；`tools/serve.js` 已补充 `image/webp` MIME。
- 技能图标图集由 `tools/build-icon-atlas.py` 打包：170 张均来自 `vendor/cbg/skill-icons.js` 的 40×40 JPEG，不重新调用生图接口。2026-12-17 至 12-18 曾试产多版 7 个高级技能（高级必杀、高级偷袭、高级连击、高级强力、高级吸血、高级夜战、高级防御）的即梦重绘图标并短暂接入图集；按用户 2026-12-18 的要求已全部还原为 cbg 原图，`art/skill-icons-v2-high-*` 各版本目录仅留档，不再接入游戏。
