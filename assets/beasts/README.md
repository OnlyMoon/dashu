# 书灵兽素材（即梦产物转游戏用）

本目录由 `art/prepare-game-assets.py` 从 `art/` 下已生成的原图裁切、抠底得到，没有再次调用生图接口。

| 文件 | 来源 | 用途 |
| --- | --- | --- |
| `shuling-awakened.webp` / `.png` | `art/20261217-172116-fd09bf/images/shuling-awakened-01.jpg` | 胜利 / 神兽升级界面的神兽形态，透明背景 |
| `shuling-base.webp` / `.png` | `art/shuling-anchor-v1/images/img-01.jpg` | 书灵兽基础形态全身，透明背景 |
| `shuling-portrait.webp` / `.png` | 上面基础形态的头部方形裁切 | 对局打书台左侧的灵宠头像（游戏实际引用） |

- `.webp` 是页面实际引用的版本；`.png` 是兼容回退 / 二次加工用。
- 运行时 WebP 已按展示尺寸缩小并重压（quality 80）：神兽形态 550×721、基础形态 520×554、方形头像 320×320；PNG 回退保持相同尺寸。
- 页面用 `<picture>` 优先请求 `.webp`，`.png` 作为回退；`tools/serve.js` 已补 `image/webp` MIME。
- 神兽形态由纯文生图生成（只用文字描述，没有传 `--image`）；基础形态复用早期锚点产物，本次没有重新生成。
- 两张原图的背景分别是深青色与米白纸色，脚本按颜色距离 + 连通域抠除，并补了边缘溢色。
- 当前账号未开通 Seedream 5.5 原生透明文生图，所以透明通道仍是本地处理的。

![书灵兽神兽形态](shuling-awakened.png)
