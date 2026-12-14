# 圣诞树二维码 · Tree QR（中文重制版）

把一句祝福或一条链接藏进一棵圣诞树。你从侧面看到的是一棵落满雪的树，树顶有一颗星星；点一下树，镜头升到空中，才发现整片林地其实是一张二维码——手机扫码，就能打开同一棵树，读到藏在树里的那句话。

这是对 [annnguyentt/vibe-coding 的 tree-qr](https://github.com/annnguyentt/vibe-coding/tree/main/tree-qr) 的**非官方中文重制版**，界面、文案与默认祝福均为中文，使用原生 HTML/CSS/JavaScript 与 Three.js 重写，无后端，可直接部署为静态网站。

**在线体验**：<https://mw-max999.github.io/tree-qr-cn/>（首次打开需输入验证码 **0316**）

![侧视图](docs/preview.png)

![俯视二维码](docs/qr-view.png)

## 玩法

0. 打开页面先输入 4 位验证码（默认 **0316**，可在 `js/app.js` 的 `GATE_CODE` 里修改）；同一标签页内刷新不用重复输入。
1. 在右上角的输入框里粘贴链接，或写一句祝福（最多 180 字节，约 60 个汉字）。
2. 树上会立刻长出一张新的二维码：深色格子是深绿的树冠与灌木，浅色格子是雪地。
3. 二维码里放的是这棵树的链接（含文字、配色和挂饰），微信、相机或扫码 App 扫开后都会打开同一棵树。
4. 点击画面升到空中，或再点一下回到树下；手机端也可以拖动旋转看看四周。
5. 点「下载二维码」保存一张俯视二维码图片，或点「复制链接」把这棵树连同祝福一起发给别人。

微信里如果提示「已停止访问该网页」，点右上角「…」选择「在浏览器打开」即可。GitHub Pages 在部分网络下访问较慢，多等几秒。

打开的链接里会带着输入内容、配色、挂饰和深浅模式，对方打开就是你看到的这一棵。

## 功能

- **一棵会变成二维码的树**：3D 圣诞树、雪地、礼物盒与灯串全部由 Three.js 实时渲染，俯视时构成可扫描的二维码；二维码内容是这棵树的链接，扫码直接打开，不是一段只能看的文字。
- **最高档纠错**：二维码使用 H 级纠错、4 格静区，并按版本选择掩码；彩球、拐杖糖、星星只挂在非功能区，不遮挡定位角与定时图案。
- **三种配色**：经典（墨绿配暖黄）、霜夜（蓝绿配冰蓝）、糖果（粉紫配玫红），深色模式下同步换色。
- **四种挂饰**：彩球、星星、拐杖糖、混搭；换一次就重新装点一次。
- **分享链接**：文字与外观编码进 `location.hash`，不需要短链服务，国内网络也能直接打开；中文用 Base64URL、链接原样放入，尽量压低二维码版本。
- **下载与复制**：把当前视角渲染成 PNG，或复制带状态的分享链接；复制失败时自动退回选中复制。
- **响应式与无障碍**：手机竖屏、桌面宽屏分别排版；按钮有 `aria-pressed` 状态，画布提供文字说明，支持键盘操作。

## 本地运行

浏览器对 WebGL 与本地文件有同源限制，请通过 HTTP 打开，不要直接双击 `index.html`。

```bash
# 任选一种静态服务器
npx serve .
python -m http.server 8123
```

本项目还带了一个不需要 Node.js 的小服务器：

```powershell
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
# 然后访问 http://localhost:9283/
```

## 构建

源码是拆开的 ES 模块，页面实际加载的是打包后的 `js/bundle.js`（含 Three.js 与二维码编码器）。改完源码后运行：

```powershell
powershell -ExecutionPolicy Bypass -File tools/build.ps1 -Version 20261214b
```

它会用 esbuild 重新打包 `js/app.js` 及其依赖，并把 `index.html` 里 `?v=` 的缓存标记换成新版本号。脚本会在需要时自动下载 esbuild 到临时目录，本机没有 Node.js 也能用。

## 部署

推送到 `main` 后由 GitHub Pages 发布（仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main` / 根目录）。每次改完前端文件，先跑一次上面的构建命令再提交，避免手机浏览器把新 HTML 和缓存里的旧脚本拼在一起。

## 技术说明

- 纯静态站点，无构建产物之外的依赖；`js/bundle.js` 由 esbuild 打成一个文件，避免手机端并发加载多个模块被某个请求卡住。
- [Three.js](https://threejs.org/) r185（MIT License），已本地打包，不依赖 CDN。
- 二维码编码使用 [node-qrcode](https://github.com/soldair/node-qrcode) 的核心模块（MIT License），已内置到仓库。
- 二维码矩阵会先预留定位、定时、校正与格式信息区域，再按版本生成掩码；装饰物只落在数据区。
- 为了让俯视时每个模块的中心稳定可读，深色格子底下垫一层深绿圆片、浅色格子底下垫一层雪白圆片；从侧面看它们藏在树冠与雪面里。
- 分享状态放进 `location.hash` 的参数里：`m` 是 Base64URL 编码的文本，`u` 是原样放入的链接或英文，`t` / `o` 是配色与挂饰，`mode` 是明暗模式；旧版只有 `u` 的链接仍能打开。不依赖服务器，也不依赖第三方短链。
- 访问验证码在浏览器本地校验（`js/app.js` 的 `GATE_CODE`），通过后记在 `sessionStorage` 里，关掉标签页即失效。它只是拦住随手打开的人，不是真正的安全防护；源码公开，验证码也可以直接看到。
- `tests/` 里是开发时用的解码验证脚本（jsQR）与手机尺寸预览页，不参与页面运行。

## 目录结构

```
.
├── index.html            # 页面结构
├── styles.css            # 布局、主题与响应式样式
├── js/
│   ├── app.js            # UI 状态、输入校验、分享与下载
│   ├── scene.js          # 相机、舞台、俯视动画与截图
│   ├── diorama.js        # 场景搭建：雪地、树、礼物、圆片底板
│   ├── evergreen.js      # 按二维码生成树冠与灌木
│   ├── gifts.js          # 礼物盒
│   ├── ornaments.js      # 彩球、星星、拐杖糖
│   ├── qr.js             # 二维码矩阵、纠错与预留区域
│   └── bundle.js         # 以上源码 + Three.js 的单文件打包（页面实际加载它）
├── assets/
│   ├── favicon.svg
│   └── vendor/           # Three.js 与几何体扩展
├── vendor/qrcode/        # 二维码编码器核心
├── tools/
│   ├── build.ps1         # esbuild 打包
│   └── serve.ps1         # 本地静态服务器
├── tests/                # 解码验证与手机预览（开发用）
└── docs/                 # README 截图与示例二维码
```

## 来源与致谢

- 原版创意、交互与视觉：<https://github.com/annnguyentt/vibe-coding/tree/main/tree-qr>，作者 [Ann Nguyen](https://x.com/ann_nnng)。
- 本项目的 3D 场景结构与配色思路来自原版，界面文案、默认祝福、分享与下载逻辑为中文重制。
- Three.js 采用 MIT License；node-qrcode 采用 MIT License。

本项目与原版作者、站点无隶属关系。原版名称、素材与相关权利归原作者所有；如需商用或再分发素材，请先获得原作者许可。
