# WD World

[English](README.en.md) | 简体中文

[![CI](https://github.com/actrox/wdWorld/actions/workflows/ci.yml/badge.svg)](https://github.com/actrox/wdWorld/actions/workflows/ci.yml)

本地优先的世界观与 AI 创作桌面工具，支持小说、OC、TRPG、酒馆和自由模式。手动创作可离线使用，连接自己的模型接口后可辅助写作、检查矛盾、推演世界变更和主持局域网互动。

1.8.0 更新了纸白与鼠尾草绿工作台，加入可修订的 OC 档案、世界设定阅读页、图谱关系详情、比例时间轴与事件连线。小说写作区、酒馆对话和 TRPG 主持台也采用了新的布局。

## 下载与开始

从 [1.8.0 发布页](https://github.com/actrox/wdWorld/releases/tag/v1.8.0) 下载 **WDWorld-Desktop-1.8.0-win-x64.zip**，完整解压后运行 `WD World.exe`。保留整个目录，不能只复制 EXE。Windows 桌面包未签名，目前没有自动更新。可用同页的 `SHA256SUMS.txt` 校验下载。

启动时选择模式，再从项目书架新建或打开世界。专用模式决定默认入口；进入后通过左侧导航切换创作总览、OC、世界观、图谱、时间线和创作扩展。菜单「文件 → 切换创作模式」或 `Ctrl+Shift+M` 返回模式选择。界面和原生菜单支持简体中文、English。

- [快速入门](QUICKSTART.md)
- [完整使用说明](docs/NOVEL-STUDIO.md)
- [发布说明](CHANGELOG.md)
- [架构说明](docs/ARCHITECTURE.md)

## 功能

| 模式              | 主要功能                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| 世界观 / 自由模式 | 八类条目、富文本、百科、关系图、地图、分轨与比例时间轴、事件连线、模板、静态 Wiki 和 JSON 备份     |
| 小说 AI 辅助      | 故事想法 → 人物与规则 → 大纲 → 章节 → 写作 → 矛盾检查 → 作者确认设定；阶段上下文、摘要和正文版本   |
| OC 创作者         | 角色画廊、档案阅读与编辑、修订历史、AI 候选预览、关联酒馆卡                                        |
| TRPG 主持人       | 随机世界、副本库、文件导入、秘密资料隔离、玩家背景、团务记录、主持台掷骰与先攻、场景封面预览和发布 |
| 酒馆制作          | 整套世界、角色卡与世界书、角色场景卡、收藏与导入导出、三栏对话、会话历史与 AI 回复                 |

OC 的 AI 结果先预览，采纳后进入草稿，保存后成为正式角色档案。其他支持自动入库的生成设定显示在世界观中，先标记「AI 待确认」，采纳后成为正式设定。世界变更支持逐条确认、拒绝和撤销，过期候选不能覆盖后续人工修改。创作草稿每 10 秒自动保存，也可手动保存。

TRPG 内置三套原创、无系统短篇：奇幻探索《雾钟遗迹》、悬疑调查《无声旅馆》、科幻求生《最后一班信标》。支持本软件副本 JSON、世界观导出 JSON、TXT、Markdown。酒馆支持 V2 / 旧版角色卡 JSON、世界书 JSON 和本软件场景卡 JSON。暂不解析 PNG 角色卡、PDF 或 Word。

## AI 与局域网

桌面版「AI 设置」支持 DeepSeek、MiMo、OpenAI / Codex、Gemini、自定义及本机服务，适配 Chat Completions、Responses、Gemini 原生协议。填写自己的接口与密钥，获取模型后选择并测试。软件不附带 API 密钥或额度。

创作生成发送所选上下文到配置的服务，长资料会分段整理。开启局域网自动回复后，玩家的角色发言会触发模型调用。房主可暂停、接管、修改引导或编辑预览后发布；TRPG 未发布的秘密不自动进入公开叙事上下文。

房主在桌面端开房，玩家用浏览器、局域网地址和房间码加入。支持最多 16 名玩家、角色认领、OOC、聊天、掷骰、场景和资料；TRPG 另有先攻和团务记录。房间使用 HTTP，仅适用于可信局域网，不自动配置防火墙或公网映射。

## 数据与备份

桌面项目、恢复备份、最近项目列表、API 配置和房间档案加密保存在本机。加密依赖系统账号与应用环境；跨电脑或系统账号迁移前请导出完整项目 JSON。导出是明文，不包含 API 密钥，需自行保管。

[浏览器演示](https://actrox.github.io/wdWorld/)支持手动创作，数据保存在当前浏览器。桌面 AI、房主功能和桌面加密不在网页版启用。

## 从源码运行

需要 Node.js 22.12+ 和 npm。Windows PowerShell 可使用 `npm.cmd`。

```sh
npm ci
npm run desktop        # 构建并启动桌面版
npm run dev            # 浏览器开发，通常为 localhost:5173
npm run package        # Windows 可移动桌面目录
npm run electron:build # Windows NSIS 安装包
```

`start-desktop.cmd` 默认构建并启动当前源码，缺少依赖时执行 `npm ci`，不会自动打开旧桌面包。`--check` 只检查源码运行条件；`--package` 显式打开与 `package.json` 版本匹配的 `release/v<版本>/WDWorld-Desktop-<版本>/WD World.exe`，此方式不需要 Node.js。首次源码启动若未安装 Electron 二进制，需要联网下载。`package` 拒绝覆盖同版本输出目录。二进制通过 GitHub Release 分发，不提交到源码仓库。

## 开发检查

```sh
npm run format:check
npm run lint
npm run test:coverage
npm run build
```

桌面端到端测试在 Windows 隔离目录中运行，使用本机模拟模型服务：

```sh
npm run test:desktop    # 小说、分段上下文、保存恢复
npm run test:studio     # 创作模式和世界推演
npm run test:world      # 整套世界、待确认设定和模式入口
npm run test:lan        # 双玩家联机、资料隔离和界面语言
npm run test:automation # 自动回复、场景卡、副本和主持人控制
npm run test:characters # 角色修订、AI 预览、关联卡同步和保存恢复
npm run test:layout     # 各工作台、房间、场景发布与宽窄窗口布局
```

常规测试不调用真实模型。`scripts/test-live-ai.js` 需显式设置 `WDWORLD_LIVE_AI=1`，才使用本机配置进行真实模型测试，可能产生 API 用量。

## 项目结构

```text
electron/       桌面、模型接口、加密存储、局域网服务和玩家网页
src/app/        页面编排、创作总览与角色能力组装
src/modules/characters/  角色领域、应用接口与 UI
src/infrastructure/persistence/  分域仓储与项目文件保存
src/store/slices/  状态切片
src/styles/     主题与工作台布局
src/features/   小说、创作模式和房主界面
src/components/ 世界观编辑与资料视图
src/lib/        数据库立面、保存队列、国际化和公共逻辑
src/assets/     内置示例与占位素材
tests/          单元与集成测试
scripts/        启动、打包及桌面回归脚本
docs/           使用说明
```

技术栈：Electron、React 18、TypeScript、Vite、Tailwind CSS、Zustand、TipTap、sql.js、Vitest、Playwright。内置素材保留，SQLite WASM 直接从依赖构建。

[CI](.github/workflows/ci.yml) 检查格式、Lint、覆盖率和构建；[Pages](.github/workflows/deploy-pages.yml) 部署 main 的浏览器版本。构建、报告、测试截图、日志和本地配置均不进入源码仓库。

## 界面与测试产物

工作台采用纸白与鼠尾草绿主题。小说步骤位于顶部；酒馆与 TRPG 提供分区切换；世界观可在阅读与编辑之间切换；地图、图谱与时间线分开呈现内容与辅助信息。窄窗口将辅助面板移到下方。

桌面回归会重新生成 `test-results/`（截图、导出样本和失败记录）及系统临时目录中的 `wdworld-*` 隔离测试配置。退出测试进程后可清理这些产物；保留 `tests/` 和 `scripts/test-*.js` 测试源码。测试运行时可通过 `WDWORLD_TEST_ELECTRON` 指向已有 Electron 可执行文件，不依赖 `test-results/` 内的临时二进制。

手动清理可运行 `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/clean-test-artifacts.ps1 -IncludeTestProfiles`。添加 `-WhatIf` 只预览路径。脚本校验目标范围、拒绝正在使用的目录与目录链接，不清理真实项目或全局 Electron 下载缓存。
