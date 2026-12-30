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
- `npm test` 运行原版测试。`npm run test:leafer` 检查类型、首关连击及存档、原关卡、扩展周期和末章的开局和单次打书恢复。

## 小游戏开发包

构建时 sharp 将原始资源等尺寸压缩为 WebP，透明通道保留。关卡规则、技能数据、代码与图片均在本地首包内，不依赖远程分包。构建会报告各端总字节数，任一端超过 4,000,000 字节即失败。Web 部署需包含 leafer.html、assets/favicon.svg、leafer/dist/web.js 和 leafer/dist/assets/。

执行 `npm run build:leafer` 后，将 `leafer/dist/wx` 或 `leafer/dist/tt` 分别作为小游戏项目根目录导入对应开发者工具，使用自己的 AppID。构建脚本没有写入账号或密钥。

两个目录为开发验证包。Web 版与模拟平台接口已测，仍需在开发者工具和手机上核对安全区、触控坐标、离屏 Canvas、WebP 解码、音效、切后台恢复、帧率和平台实际包体限制。未接入平台广告、登录或云存档。首页、选关、结算及粒子轨迹为重新绘制的版本。

## 长线关卡

Leafer 两种模式各 3000 关。调整 model.ts 的 campaignLength 时使用 10 的倍数。经典保留前 30 关，随后每 5 关轮换 8～10 技能。挑战保留前 100 关，随后循环第 6～10 章配置，每章 10 关。关号、记录与星级独立。旧版网页仍使用原关卡表。

## 灵宠立绘

初始仅月影猫灵。经典第 3、15、40、100、200 关通关后依次开放青丘狐灵、赤羽凤灵、灵鹿仙子、应龙、玉兔灵姬。紫绫由 24 项基础成就解锁，独立里程碑不计入。主页、图鉴和局内头像共用已解锁外观选择。图鉴底部横滑浏览，点击卡片切换立绘。主页、图鉴和结算页按 4800 ms 循环，系统开启减弱动态效果时保留静态姿势。猫灵继续使用 victory-layers.ts，其他角色由 spirits.ts 驱动。模型中的 roles 顺序对应 avatars.webp 的六列，金龙背景与应龙的资源键分别是 dragon 和 dragonParts。

游戏直接使用已提交的图集。如需重新切图，准备含渐隐透明通道的 1024×1536 PNG 原稿，命名为 fox.png、phoenix.png、deer.png、dragon.png 和 rabbit.png。原稿放在单独目录，不会打入小游戏包。使用仓库内的 ascension.webp 裁切猫灵头像。在仓库根目录执行以下命令，最后一个参数换成原稿目录。

```sh
npm install --prefix /tmp/rig @napi-rs/canvas@1.2.1
NODE_PATH=/tmp/rig/node_modules node tools/seated/build.cjs /path/to/png
npm run test:leafer
npm run build:leafer
```

切图脚本按 512×768 坐标描边，补齐活动部件后方的遮挡区域。seated.json 每个数组依次记录图集取样矩形、绘制矩形和旋转轴心。替换立绘时需重新核对各角色的裁切路径、眼睑位置及锚点。
