# hc-zhou.github.io

HC-ZHOU 的个人站。目录组织参考 [Kubai 的 Astro 项目](https://github.com/kubai087/kubai087.github.io/tree/5a8b227ff3cfe89f4f2fc42f2ad43b6c508129e7)。
Git 管理源码、公开资源、配置和依赖锁文件。Astro 生成的静态站点位于 `dist/`，可随时重新生成。

## 本地开发

建议使用 Node.js 24 和 npm。首次运行或锁文件变化后执行 `npm ci`。

```sh
npm run dev
```

在浏览器打开终端显示的本地地址。首页入口是 [src/pages/index.astro](src/pages/index.astro)，内容组件是 [Home.astro](src/components/Home.astro)。

## 首页、粒子头像与姓名

中文首页位于 `/`，英文版位于 `/en/`。两页共用 [项目与简介](src/lib/content.ts) 和 [GitHub 地址](src/lib/links.ts)。

头像素材为[透明 PNG](src/assets/portrait.png)。Astro 为网页生成 WebP，静态图和粒子共用这份资源。
[particles.ts](src/scripts/particles.ts) 将头像画到离屏画布，在不透明区域采样颜色和坐标，用 Three.js 绘制圆点。
指针经过会拨开圆点，点击或用键盘激活头像可让它们散开再聚拢。滚动离开首屏时动画暂停。
[home.ts](src/scripts/home.ts) 在开启减少动态效果、WebGL 2 不可用或上下文丢失时显示静态图。

主标题、页眉和浏览器标题共用 [content.ts](src/lib/content.ts) 的 `siteName`。主标题改编自 [Kubai087 的 PRO Threads](https://github.com/kubai087/pro-threads/tree/1f1e885e7b79c16914bd219e9ef790c65d47d543)，以全大写显示 `HC-ZHOU`。
[字形数据](src/lib/wordmark.ts) 同时用于生成[静态 SVG](src/components/ThreadName.astro) 和[光丝动画](src/scripts/threads/wordmark.ts)。新增字符时，在字形表里补上对应笔画。缺少字形时，标题自动显示纯文字。
动画和头像共用一个画布。指针划过时光丝局部亮起，按下时暖色高光扫过姓名。动画关闭时显示静态 SVG。

头像交互参考 [Kubai 的粒子头像](https://github.com/kubai087/kubai087.github.io/blob/5a8b227ff3cfe89f4f2fc42f2ad43b6c508129e7/src/scripts/hero-particles.ts)。
许可见 [Three.js](public/licenses/three.txt) 和 [PRO Threads](public/licenses/pro-threads.txt)。

## 背景与液态玻璃切换器

[底部切换器](src/components/BackgroundSwitch.astro) 支持点击、左右拖动和方向键选择蓝色层浪、极光、晚霞或简洁背景。暂停键只控制背景。最后一个按钮可在原位调整玻璃染色，按 Esc 收起。中英文页面共用本地偏好，深浅主题各自保存染色强度。

[背景绘制](src/scripts/landscapes.ts) 用 Canvas 2D 生成动态场景，每秒最多绘制 30 帧。页面隐藏或背景离开视口时停止绘制。开启减少动态效果后可以切换静态场景。[交互脚本](src/scripts/background.ts) 负责切换与采样，[玻璃样式](src/styles/glass.css) 负责材质和布局。

折射、亮度采样和层浪设计参考 [Kubai087 的 Glasswork](https://github.com/kubai087/glasswork/tree/4f0b6744b898b3a9b98fbd913ab24fdb83c53162)。[lens.js](src/scripts/glasswork/lens.js) 和 [adapt.js](src/scripts/glasswork/adapt.js) 随项目维护并保留 [MIT 许可](public/licenses/glasswork.txt)。支持 SVG 背景滤镜的 Chromium 使用三色折射，其他浏览器显示 CSS 毛玻璃。开启减少透明度后，切换条使用实色并停用染色。

## 项目图标

项目图标与粒子头像分开维护。替换 [方形透明原稿](src/assets/project-icon.png) 后执行 `npm run icons`，将原稿和导出文件一起提交。原稿边长至少 512 像素。

- 页眉使用 [96 像素 PNG](public/icons/icon-96.png)。[512 像素 PNG](public/icons/icon-512.png) 可用作项目头像。
- 浏览器使用 16、32、48 和 192 像素 PNG。[favicon.ico](public/favicon.ico) 包含 16、32 和 48 像素三个尺寸。
- 主屏幕快捷方式使用 [180 像素 PNG](public/apple-touch-icon.png)。

## 文件放在哪里

| 路径 | 用途 |
| --- | --- |
| `src/pages/` | 首页、404 页及其他路由 |
| `src/layouts/`、`src/components/` | 共用 HTML 结构和页面组件 |
| `src/lib/` | 站点文案、链接与姓名字形 |
| `src/styles/`、`src/scripts/` | 样式与浏览器端脚本 |
| `src/assets/` | 由源码引用、需要 Astro 处理的原始素材 |
| `public/` | 直接复制到站点根目录的公开文件，例如 `favicon.ico` |
| `scripts/` | 开发辅助脚本 |
| `dist/` | 静态输出，Git 忽略，请勿手动修改 |

公开仓库中的源码对所有人可见。密钥、私有素材和本地配置不要提交，也不要放入 `public/`。

## 检查与预览

```sh
npm run check
npm run build
npm run preview
```

预览前先重新生成 `dist/`。检查首页、图标和不存在的路径，确认 404 页可以返回首页。

## GitHub Pages

首次将这套源码合入 `main` 前，先将仓库 **Settings → Pages → Build and deployment → Source** 切换为 **GitHub Actions**。
[发布工作流](.github/workflows/deploy.yml) 只上传 `dist/`。仓库根目录包含工程文件，不能用作静态站点目录。
