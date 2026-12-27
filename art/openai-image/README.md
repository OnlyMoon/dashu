# OpenAI Image 游戏美术管线 v0.1
独立于即梦，不修改游戏。官方 Image API： https://developers.openai.com/api/docs/guides/image-generation 。默认 gpt-image-2.6-flare 快速迭代，正式可选 gpt-image-2.6-sunburst。API 与 ChatGPT 订阅独立计费，不保证与聊天生图完全相同。遵循 AGENTS.md 合批；默认文生图，只有用户明确授权才使用 --reference。不要将 API key 写入文件或日志。
## 安装
从仓库根目录执行：
```sh
python -m venv art/openai-image/.venv
source art/openai-image/.venv/bin/activate
python -m pip install -r art/openai-image/requirements.txt
```
Windows PowerShell 激活路径为 art/openai-image/.venv/Scripts/Activate.ps1。通过本机安全环境变量配置 OPENAI_API_KEY；可设置 OPENAI_IMAGE_MODEL。
## 预览与执行
```sh
python art/openai-image/pipeline.py generate --out art/openai-image/runs/test --only ui_frames --dry-run
python art/openai-image/pipeline.py generate --out art/openai-image/runs/test --only ui_frames --execute
python art/openai-image/pipeline.py generate --out art/openai-image/runs/final --only vfx_textures --model gpt-image-2.6-sunburst --quality high --execute
```
默认不请求API，必须 --execute；默认最多一次请求，整批六项需显式 --max-calls 6。每项一张图，禁止逐个小图调用。不同运行使用新目录，避免覆盖。失败不自动重试付费请求。请求记录、原图、裁切PNG及SHA256清单保留在 runs 中。可使用 --jobs 自定义JSON，--only 可重复。
## 审核与发布
人工检查原图网格是否准确、图标有无裁切、透明通道、材质、风格、文字污染、帧连续性。AI 不保证严格网格或连续帧；错误必须重生成或手工修整。透明检测仅检查是否存在非不透明像素，不代表完整抠图合格。当前仅固定网格裁切、等比缩放、透明补边，不包含自动抠图或九宫格检测。
```sh
python art/openai-image/pipeline.py approve --run art/openai-image/runs/test/ui_frames --out art/purple-fantasy/production --execute
python art/openai-image/pipeline.py atlas --run art/purple-fantasy/production/ui_frames --out art/purple-fantasy/production/atlases/ui_frames --execute
```
approve 是人工确认动作，不是自动视觉审核。图集采用简单横排与透明间距，输出 atlas.json 坐标。正式游戏资源仅在审核后提交。不得将原型SVG当成最终素材。参考图须另行放入 reference/；本管线未附原始聊天图片。
## Codex 工作流
先读取 art/purple-fantasy 两份设计文档。先生成一个 UI 合批测试，截图对照目标，再生成背景、卡框、VFX纹理、蓝红破碎帧。按需要扩展 jobs（技能图标、灵宠分层、通关金龙、循环序列帧）。保留左宠物右4×4及三卡布局，真实技能结算以 engine.js 为准。生成素材不是自动完成界面接入；需程序实现粒子路径、混合模式、动画调度和真机验收。
## 状态
初版代码，未在真实API账号执行验证；需要有效API key、模型权限、网络和最新版SDK。未产生付费调用或正式图片。