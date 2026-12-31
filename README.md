# 图夹工具（Tujia Tool）

> 将多个文件藏进一张图片的本地加密与解包工具。所有打包、解包过程均在你的设备本地完成，文件不会上传到任何服务器。

- **当前版本**：v3.0.0
- **支持平台**：Windows 桌面端（EXE）、全平台浏览器网页版（HTML）、Android 移动端（APK）
- ⬇️ **下载发布版本请前往：** 👉 [⬇ 下载最新版 图夹工具 v3.0.0](https://github.com/MadLife77/Tujia-Tool/releases/tag/v3.0.0)
- **永久域名**：https://tj.qdqqd.com
- **使用指南 / 视频教学**：https://tj.qdqqd.com/help
- **作者**：Github 作者 **MadLife77** 整合生成

---

## 目录

1. [实机演示](#实机演示)
2. [核心功能](#核心功能)
3. [下载与安装](#下载与安装)
4. [v3.0.0 更新内容](#v300-更新内容)
5. [技术架构与项目结构](#技术架构与项目结构)
6. [安装与升级提示](#安装与升级提示)
7. [免责声明](#免责声明)

---

## 实机演示

以下截图均来自 HTML 端真实运行界面（完整走通真实打包与真实解包流程，非静态效果图）。

### 1. 制作图夹工作台与高对比水印实时预览
左侧配置表图、算法、密码与水印，右侧实时预览区域同步展示水印烧录效果、输出格式与最终文件命名。

![制作图夹工作台与高对比水印实时预览](./docs/images/01-pack-workspace.png)

### 2. 真实打包结果
打包完成后直接生成可下载的真实图夹文件，自动带出文件名（含密码、水印标识段）、体积与封装参数，支持一键下载或全屏预览。

![真实打包结果](./docs/images/02-pack-result.png)

### 3. 图片解包与多选批量保存
导入图夹图片后自动解析还原隐藏文件，右侧实时预览选中图片内容；支持全选、反选、单卡点选与批量下载已选文件。

![图片解包与多选批量保存](./docs/images/03-unpack-result.png)

### 4. 系统公告
首次打开自动展示当前版本公告（永久域名、使用建议、教学入口与表图说明），支持一键复制域名与「不再提醒」记忆。

![系统公告](./docs/images/04-announcement.png)

---

## 核心功能

- **图片解包**：导入本地图夹图片即可解密还原内部隐藏的文件，支持带密码的图夹 PRO 文件（弹窗会显示当前文件名以便核对）；非图夹图片会立即提示解密失败原因。
- **图夹打包**：
  - **表图来源**：支持随机表图（PNG / GIF）与自定义表图上传；PNG 输出即为 PNG，GIF 表图输出保留原动图。
  - **隐藏文件**：可加入任意图片或文件，支持本地浏览器拖放添加（桌面端）；文件较多时提供滚动轨道并在闲置时自动收起。
  - **双算法**：普通算法与「图夹 PRO（防查）」算法，适合社交平台传播；PRO 模式下自定义 JPG / JPEG / WebP 表图自动转为 PNG。
  - **密码保护**：图夹 PRO 支持设置解压密码；密码输入框明文显示，无需切换眼睛图标。
- **高对比自适应水印**：水印文字烧录在左上角且不添加底色块——浅底自动用黑字黑框、深底用白字白框、红底用蓝字蓝框，保证醒目可读。
- **智能命名**：按封装参数自动生成规范文件名，例如 `【图夹PRO】_密码123_水印111_202701010421.png`。
- **自定义表图「最近选择」与偏好记忆**：自动保存最近 5 张真实上传的表图（显示真实后缀）及选中状态；表图来源（GIF / PNG / 自定义）与主界面页签（图片解包 / 制作图夹）重启后保留记忆。
- **多选与全屏预览**：解包结果支持多选、全选、反选与批量下载；全屏灯箱固定显示上一张 / 下一张切换按钮，鼠标移到图片上时自动隐藏避免遮挡。
- **纯本地处理**：核心运算基于 Web Worker 在本地执行，无需联网上传；界面采用统一的 Apple Split 极简双栏布局，动画轻量平滑，无多余装饰模块。

---

## 下载与安装

前往 [GitHub Releases v3.0.0](https://github.com/MadLife77/Tujia-Tool/releases/tag/v3.0.0) 下载对应平台的附件：

| 平台 | Release 附件 | 直接下载 | 使用说明 |
| --- | --- | --- | --- |
| Windows 桌面端 | `tujiagongju.exe` | [下载 EXE](https://github.com/MadLife77/Tujia-Tool/releases/download/v3.0.0/tujiagongju.exe) | 双击即用，独立窗口运行（默认屏幕居中打开，自动记忆上次关闭位置与尺寸） |
| 网页版（全平台浏览器） | `tujiagongju.html` | [下载 HTML](https://github.com/MadLife77/Tujia-Tool/releases/download/v3.0.0/tujiagongju.html) | 下载后用 Chrome / Edge 等现代浏览器直接打开即可使用 |
| Android 移动端 | `tujiagongju.apk` | [下载 APK](https://github.com/MadLife77/Tujia-Tool/releases/download/v3.0.0/tujiagongju.apk) | 安卓安装包，需在系统设置中允许“安装未知来源应用” |

> **提示**：超大文件建议使用电脑打包，或分批打包。

---

## v3.0.0 更新内容

- **统一 Apple Split 工作台界面**：三端（HTML / EXE / APK）统一采用全新双栏工作台布局；移除不再使用的「图片混淆」「表情包」模块与预览控制台。
- **真实前后端引擎打通**：界面直接驱动项目原生加密/解密引擎与 Web Worker，所有预览与结果均来自真实处理。
- **水印与命名升级**：引入高对比自适应水印方案；打包文件名加入 `密码`、`水印` 标识段。
- **持久化体验补全**：表图来源、自定义最近 5 张表图、主界面页签偏好与「不再提醒」公告设置均可跨启动保存（APK 端公告设置通过原生 SharedPreferences 持久化）。
- **Windows 桌面端升级**：窗口默认屏幕居中打开并记忆上次关闭位置与尺寸、单实例聚焦、品牌图标全面统一（修复桌面旧图标缓存与任务栏图标白边）。
- **Android 端升级与修复**：直接内置资源加载 `file:///android_asset/index.html`（安全上下文可用 `crypto.subtle`，避免本地 HTTP 端口加载触发域名锁跳转白屏）；接入原生流式分块保存桥（1MB 切片队列写入系统下载目录，批量下载不丢单、避免 ANR）。

---

## 技术架构与项目结构

### 技术架构
- **核心逻辑与网页版**：原生 HTML + CSS + JavaScript + Web Worker 并行处理；`split_app/ui/` 提供 Split 工作台界面，`split_app/bridge.js` 连接界面与底层加密引擎。
- **Windows 桌面端**：PyInstaller 封装启动器（`split_app/launcher.py` + `split_app/build_exe.py`），以 Chromium `--app` 独立应用窗口加载内嵌的单文件页面，无控制台黑窗，内嵌原生文件系统能力。
- **Android 端**：原生 Java `WebView` + 本地迷你壳（`apk_src/MainActivity.java`），直接加载内置资源 `file:///android_asset/index.html`，通过 `onShowFileChooser` 调用系统文件选择器，通过 `TujiaNative` 原生桥完成大文件流式落盘与 SharedPreferences 持久化。
- **三端构建链**：统一由 `split_app/` 下的脚本构建（Python + PyInstaller + 官方 Android build-tools）。

### 仓库结构

```
Tujia-Tool/
├── README.md                 # 项目说明文档
├── docs/
│   └── images/               # README 实机演示截图
├── split_app/                # Split 界面与三端统一构建脚本
│   ├── ui/                   # Split 前端模板、样式、交互与真实操作逻辑
│   ├── bridge.js             # 前端 UI 与底层引擎桥接（含水印覆写）
│   ├── build.py              # 生成 site 前后端集成版与单文件 HTML
│   ├── build_exe.py          # 打包 Windows Split EXE
│   ├── build_apk.py          # 编译、对齐、签名打包 Android APK
│   └── launcher.py           # Windows EXE 启动器（窗口居中、位置记忆、单实例）
├── apk_src/                  # Android 原生端源码
│   ├── MainActivity.java     # WebView、文件选择、TujiaNative 保存桥
│   ├── AndroidManifest.xml   # 清单配置（versionName 3.0.0 / versionCode 10）
│   └── res/                  # 应用名称与启动图标资源
├── site/                     # 网页版集成源码与核心加密引擎
│   ├── index.html            # 前后端打通的网页入口（加载 bridge.js / split-app.js）
│   ├── index.js / covers.js / worker-manager.js / worker-shim.js / decryptWorker.js
│   ├── compat.js / ui-patch.js / naming-patch.js   # 兼容层与命名、三端补丁
│   └── 12.css                # 原引擎样式
├── dist/                     # 本地构建产物目录（.gitignore 忽略，仅作为 Release 附件来源）
└── exe_src/                  # 早期 C + WebView2 桌面壳参考源码（当前发布以 split_app 构建的 Split 版 EXE 为准）
```

---

## 安装与升级提示

- **APK 覆盖安装**：自 v2.4.2 起 APK 统一使用同一签名密钥（证书 SHA-256 前缀 `736ba960cbcf`）。v2.4.2 / v2.4.3 / v2.4.4 / v2.4.5 用户可直接覆盖安装 v3.0.0 并保留数据；若从 v2.4.2 之前的更早旧签名版本升级，请**先卸载旧版，再安装新版**，避免提示「应用未安装」。
- **Windows**：直接运行下载的 `tujiagongju.exe`，或直接用浏览器打开 `tujiagongju.html`，按需选择一种使用方式即可。

---

## ⚠️ 免责声明

- 本工具仅供技术研究使用，完全免费开源，不涉及商业行为，使用者做出的行为及后果本站概不负责。
- 打包 / 解包由浏览器本地处理，速度快慢由设备性能决定。
- 软件由 **Github 作者 MadLife77** 整合生成。

---

© 2026 图夹工具 · 永久免费
