# 第三方声明

标签铺自己的代码按 [MIT](LICENSE) 授权。下面这些内容属于各自的作者，按它们自己的许可证使用。

## 代码

### QR Code generator library

`app/core.js` 里的二维码编码部分，算法结构参照了 Project Nayuki 的实现。

> Copyright (c) Project Nayuki. (MIT License)
> https://www.nayuki.io/page/qr-code-generator-library
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of
> this software and associated documentation files (the "Software"), to deal in
> the Software without restriction, including without limitation the rights to
> use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
> the Software, and to permit persons to whom the Software is furnished to do so,
> subject to the following conditions:
> - The above copyright notice and this permission notice shall be included in
>   all copies or substantial portions of the Software.
> - The Software is provided "as is", without warranty of any kind, express or
>   implied, including but not limited to the warranties of merchantability,
>   fitness for a particular purpose and noninfringement. In no event shall the
>   authors or copyright holders be liable for any claim, damages or other
>   liability, whether in an action of contract, tort or otherwise, arising from,
>   out of or in connection with the Software or the use or other dealings in the
>   Software.

### 打印协议

协议的字段、指令和校验方式参考了下列公开资料，代码按这些资料重新编写：

- [jasiek/xiaomi-mjbqdyj1-wc-reveng](https://github.com/jasiek/xiaomi-mjbqdyj1-wc-reveng)：协议的主要来源
- [ArtrixTech/mijia-label-printer](https://github.com/ArtrixTech/mijia-label-printer)、[LUMEN-Commune/MijiaLabelStudio](https://github.com/LUMEN-Commune/MijiaLabelStudio)、[qq974859652-maker/mijia-label-studio](https://github.com/qq974859652-maker/mijia-label-studio)、[bzbk/xiaomi-label-print](https://github.com/bzbk/xiaomi-label-print)：用于交叉核对状态含义、点阵方向和发送节奏

## 随程序分发的素材和运行环境

这些内容不在仓库里，安装依赖后由 `scripts/assets.mjs` 整理。许可证原文在 `app/fonts/licenses/`，打包后在程序目录的 `resources/licenses/`。

| 内容 | 作者 | 许可证 |
|---|---|---|
| [Phosphor Icons](https://github.com/phosphor-icons/core) | Phosphor Icons | MIT |
| [得意黑](https://github.com/atelier-anchor/smiley-sans) | atelierAnchor | OFL 1.1 |
| [寒蝉全圆体](https://github.com/Warren2060/ChillRound) | ChillType | OFL 1.1 |
| [霞鹜文楷](https://github.com/lxgw/LxgwWenKai) | LXGW、The Klee Project Authors | OFL 1.1 |
| [站酷快乐体](https://github.com/googlefonts/zcool-kuaile) | The ZCOOL KuaiLe Project Authors | OFL 1.1 |
| [站酷庆科黄油体](https://github.com/googlefonts/zcool-qingke-huangyou) | The ZCOOL QingKe HuangYou Project Authors | OFL 1.1 |
| [站酷小薇](https://github.com/googlefonts/zcool-xiaowei) | The ZCOOL XiaoWei Project Authors | OFL 1.1 |
| [马善政楷书](https://github.com/googlefonts/mashanzheng) | The Ma Shan Zheng Project Authors | OFL 1.1 |
| 志莽行书 | The Zhi Mang Xing Project Authors | OFL 1.1 |
| [缝合像素](https://github.com/TakWolf/fusion-pixel-font) | TakWolf | OFL 1.1 |
| Bebas Neue | Dharma Type | OFL 1.1 |
| [Pacifico](https://github.com/googlefonts/Pacifico) | The Pacifico Project Authors | OFL 1.1 |
| [Fredoka](https://github.com/hafontia/Fredoka-One) | The Fredoka Project Authors | OFL 1.1 |
| Press Start 2P | The Press Start 2P Project Authors | OFL 1.1 |
| [Caveat](https://github.com/googlefonts/caveat) | The Caveat Project Authors | OFL 1.1 |
| [Electron](https://github.com/electron/electron) | OpenJS Foundation and Electron contributors | MIT，包含的 Chromium 组件见程序目录的 `LICENSES.chromium.html` |

## 商标

本项目与小米没有关系。“小米”“米家”是小米的商标，这里只用来说明适用的打印机型号。
