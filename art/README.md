# AI 生图产物目录（即梦 / Seedream）

本目录用于存放 AI 生成的图片。生图管线已抓取到本机工作目录之外的
`/home/ubuntu/workspace/jimeng-image-pipeline`。

> 管线特意不放在 `dashu` 里，避免被本项目的静态服务器意外对外提供访问；
> `art/` 里的图片会被同源公开，请只放适合公开的生成图。

整体视觉方向（色板、材质、图标与提示词规范）见
[`../docs/STYLE.md`](../docs/STYLE.md)，可视预览见
[`../docs/style-preview.html`](../docs/style-preview.html)。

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
./art/jimeng gen --desc "国风 Q 版打书神兽，金色光环，纯色背景" --size 2K

# 参考图 + 描述生图（--image 最多 10 张，路径相对你执行命令时所在目录）
./art/jimeng gen --image /home/ubuntu/dashu/art/refs/role.jpg \
  --desc "保持角色外貌与服装，背景换成黄昏海边，电影感逆光" --n 2 --seed 42

# 组图（一次请求生成一组相关图）
./art/jimeng gen --desc "同一角色的四季穿搭组图，统一画风" --group 4

# 批量清单（JSONL，格式见管线 README / examples/tasks.jsonl）
./art/jimeng batch --tasks /home/ubuntu/dashu/art/tasks.jsonl --concurrency 2

# 查看某次 run 的状态 / 断点续跑
./art/jimeng status --run-id <run_id>
./art/jimeng batch --run-id <run_id>
```

## 管线要点

- 模型：`doubao-seedream-5-0-flash-260915`（火山方舟 Seedream 5.0 flash，即梦同源模型）
- 接口：`POST https://ark.cn-beijing.volces.com/api/v3/images/generations`
- 支持：图 + 文生图、纯文生图、组图（`group`）、固定种子、多参考图（≤10 张、单张 ≤10MB）、
  指令改图（`--model seededit`，该模型当前账号未开通，直接用默认 Seedream + 描述即可）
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
