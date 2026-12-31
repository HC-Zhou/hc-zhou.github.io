# hc-zhou.github.io

HC-Zhou 的个人站。目录组织参考 [Kubai 的 Astro 项目](https://github.com/kubai087/kubai087.github.io/tree/5a8b227ff3cfe89f4f2fc42f2ad43b6c508129e7)。
Git 管理源码、公开资源、配置和依赖锁文件。Astro 生成的静态站点位于 `dist/`，可随时重新生成。

## 本地开发

建议使用 Node.js 24 和 npm。首次运行或锁文件变化后执行 `npm ci`。

```sh
npm run dev
```

在浏览器打开终端显示的本地地址。首页入口是 [src/pages/index.astro](src/pages/index.astro)，内容组件是 [Home.astro](src/components/Home.astro)。

## 文件放在哪里

| 路径 | 用途 |
| --- | --- |
| `src/pages/` | 首页、404 页及其他路由 |
| `src/layouts/`、`src/components/` | 共用 HTML 结构和页面组件 |
| `src/lib/` | 站点文案与链接 |
| `src/styles/`、`src/scripts/` | 样式与浏览器端脚本 |
| `src/assets/` | 由源码引用、需要 Astro 处理的原始素材 |
| `public/` | 直接复制到站点根目录的公开文件，例如 `favicon.svg` |
| `scripts/` | 开发辅助脚本 |
| `dist/` | 静态输出，Git 忽略，请勿手动修改 |

例如，头像原图放在 `src/assets/` 并从组件导入。需要通过固定路径 `/favicon.svg` 访问的图标放在 `public/favicon.svg`。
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
