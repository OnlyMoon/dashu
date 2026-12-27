# OpenAI Image 游戏美术管线 v0.2（订阅优先）
默认 subscription：不调用 API、不需要 API Key、不读取 ChatGPT 登录凭证。通过 ChatGPT 对话内生图或当前 Codex 环境明确支持的内置生图工具生成原图，再导入。CLI 不会自动调用 ChatGPT 订阅生图；若没有内置工具，人工传递 PNG。订阅额度以实际账户为准。API 模式仅显式选择时使用。
## 安装
Python 3.10+，订阅模式只需 Pillow：python -m pip install Pillow
## 订阅工作流（仓库根目录）
```sh
python art/openai-image/pipeline.py generate --out art/openai-image/runs/test --only ui_frames --execute
```
输出 ui_frames/task.json 与 prompt.txt；把提示词交给内置生图工具，一次生成整张合批图。保留原始 PNG，不能用截图替代。遵循 AGENTS.md 默认文生图，参考图仅用户明确授权后使用。
```sh
python art/openai-image/pipeline.py import --out art/openai-image/runs/test --only ui_frames --source /path/to/original.png --execute
python art/openai-image/pipeline.py approve --run art/openai-image/runs/test/ui_frames --out art/purple-fantasy/production --execute
python art/openai-image/pipeline.py atlas --run art/purple-fantasy/production/ui_frames --out art/purple-fantasy/production/atlases/ui_frames --execute
```
导入校验 PNG、透明通道、非空格，固定网格裁切、等比缩放透明补边、SHA256 清单。人工检查风格、网格、边缘、透明度、帧连续性后才 approve。若原图无透明通道，先人工修整或重新生成；无自动抠图。禁止用概念 SVG 替代正式素材。每次返工使用新 run 目录。runs 默认 gitignore；仅审核后的 production 素材入库。默认不执行写入，需 --execute。--dry-run 预演。
## Codex
先检查环境是否有官方内置生图工具；有则使用，不得假定存在。没有则输出 prompt.txt 并等待用户提供原图。不要模拟网页、提取 cookie/token 或调用未经授权的接口。不要自动切换到 API。任务包含背景、UI框、兽诀框、VFX纹理、蓝红破碎帧。先单批审核再扩展。保持灵宠位置、4×4、三卡及引擎规则。按实际截图验收。
## API 备用（仅用户明确选择）
安装 requirements.txt，配置 OPENAI_API_KEY，使用 --mode api --execute；模型与参数需按官方文档及账号权限核对。默认最多一次请求，更多需显式 --max-calls。订阅不抵扣 API 费用。
## 状态
v0.2 初版尚未端到端验证。没有发起生图请求，没有生成正式素材。原始聊天图片仍需单独归档。