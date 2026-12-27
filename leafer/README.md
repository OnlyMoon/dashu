# 打书改书布拉斯 · Leafer Game

使用 Node.js 22.12 或更新版本。在仓库根目录执行以下命令。

```sh
npm ci
npm run serve:leafer
```

访问 http://localhost:9876/leafer.html 。原页面仍在 http://localhost:9876/ 。两个入口的存档相互独立，Leafer 版使用 `dashu:leafer:v1`。开发时修改 TypeScript 后用 `npm run build:leafer` 重新打包，刷新浏览器。

## 结构

- `model.ts` 复用仓库的引擎、规则、关卡、技能数据与存档校验。点击后先保存结算结果，再播放动画。
- `main.ts` 管理 Leafer 场景、触摸、面板、时钟与音效。`draw.ts` 和 `effects.ts` 分别绘制界面和动效。打书页以 390×844 逻辑坐标居中等比适配。
- `web.ts` 和 `mini.ts` 负责平台接口。`paths.json` 列出随包资源。原版 DOM 和样式表不参与新版渲染。
- `npm test` 运行原版测试。`npm run test:leafer` 检查类型、首关连击及存档、全部关卡开局和单次打书恢复。

## 小游戏开发包

执行 `npm run build:leafer` 后，将 `leafer/dist/wx` 或 `leafer/dist/tt` 分别作为小游戏项目根目录导入对应开发者工具，使用自己的 AppID。构建脚本没有写入账号或密钥。

两个目录为开发验证包。Web 版与模拟平台接口已测，仍需在开发者工具和手机上核对安全区、触控坐标、离屏 Canvas、WebP 解码、音效、切后台恢复、帧率和平台实际包体限制。未接入平台广告、登录或云存档。首页、选关、结算及粒子轨迹为重新绘制的版本。
