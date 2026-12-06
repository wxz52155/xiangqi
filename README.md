<p align="center">
  <img src="docs/screenshots/tv-icon.png" width="120" alt="南坡象棋图标" />
</p>

<h1 align="center">南坡象棋</h1>

<p align="center"><b>专注中国象棋的 Android TV / 平板 / 手机应用</b><br/>
人机对弈 · 双人同屏 · 杀法残局开局训练 · 棋谱回放 · 无账号、无广告</p>

<p align="center"><img src="docs/screenshots/tv-banner.png" width="560" alt="南坡象棋电视横幅" /></p>

---

## 下载安装

到本仓库 **[Releases](https://github.com/wxz52155/xiangqi/releases/latest)** 下载最新的 `NanpoXiangqi-v*.apk`（国内可在下载链接前加 `https://gh-proxy.org/` 加速）：

1. 用 U 盘、局域网传输或「当贝助手」等工具把 APK 装到电视 / 盒子 / 平板上；
2. 安装后在电视桌面（Android TV / Google TV 的应用行）或平板桌面找到「南坡象棋」；
3. 以后有新版本时应用会自动弹出更新内容，点“下载并安装”即可（也可以在 设置 → 版本 → 检查更新）；棋谱和训练进度会保留。

> 2.0.3 及更早的版本用的是临时签名，需要先卸载一次再安装新版本；2.0.4、2.0.5 的在线更新地址指向了一个没有启用的仓库，请手动安装一次 2.0.6 或更新的版本。之后都可以在应用内直接升级。

每次推送到 `main`，GitHub Actions 会自动跑测试、构建签名 APK 并发布，发布说明与应用内弹窗都会附带这次的更新记录。

## 看一眼

![首页](docs/screenshots/tv-home.png)

| 人机对弈 | 开局设置 |
| --- | --- |
| ![对局](docs/screenshots/tv-game.png) | ![开局设置](docs/screenshots/tv-setup.png) |

| 一步杀法题库 | 做题 |
| --- | --- |
| ![题库](docs/screenshots/tv-trainingList.png) | ![做题](docs/screenshots/tv-trainingPlay.png) |

| 平板面对面 | |
| --- | --- |
| ![面对面](docs/screenshots/tablet-faceToFace.png) | 平板横放在两人中间：棋盘几乎全屏，红方坐左、黑方坐右，两侧控制条和棋子上的字都朝向各自的棋手。 |

| 残棋定式跟练 | 训练营 |
| --- | --- |
| ![残局](docs/screenshots/tv-lessonPlay.png) | ![训练营](docs/screenshots/tv-trainingHub.png) |

## 能做什么

**对弈**

- **人机对弈**：执红或执黑，入门 / 进阶 / 挑战三档难度
- **双人同屏**：两个人用同一个遥控器或同一台平板轮流走子
- **面对面（平板）**：平板横放，两人对坐，各自点击走子；认输 / 新局 / 退出在自己一侧，点两次确认
- 悔棋、提示（棋盘上用箭头标出推荐着法）、换边、认输、新局
- 将军提示、将死与困毙判定、三次重复与六十回合不吃子判和
- 每一步自动保存，退出后首页「继续对局」接着下

**音效与语音**

- 木质落子声，加上真人感的语音播报：「将军！」「将！看你往哪儿跑！」「绝杀！」「困毙！」「吃掉你的车！」「出车！」「跳马！」「当头炮！」「飞象！」「过河！」「老将出马！」……
- 红方男声、黑方女声，双人对弈一听就知道谁走的；开局、悔棋、提示、胜负、训练做对做错也都有台词
- 设置里可分别开关「落子音效」和「语音播报」

**AI**

- 联网时使用在线 AI（Pikafish + NNUE），实时显示思考深度
- 断网、超时或在设置里关闭在线 AI 时，自动改用本机 AI（迭代加深 alpha-beta 搜索），离线也能下

**训练营**

| 训练 | 内容 |
| --- | ---: |
| 一步杀法 | **861** 道题 |
| 残棋定式 | **737** 节，古谱与原创多步杀法 |
| 开局 | **209** 套主线 |

- 题目卡片带棋盘缩略图，可按 入门 / 进阶 / 挑战 / 未完成 / 收藏 筛选，也可随机一道
- 杀法题：找到将死或困毙即算完成，可看提示、看答案
- 残局与开局：你走一方，对方按古谱主线自动应手，每一步有讲解；支持“演示”自动播完主线
- 完成记录、收藏、上次练到哪里都保存在本机

**棋谱**

- 自动保存每一盘，统计胜负和
- 回放时逐步前进 / 后退、自动播放，可从任意一步接着下

## 操作

| | 遥控器 | 平板触屏 |
| --- | --- | --- |
| 选择 | 方向键移动焦点，OK 确认 | 直接点 |
| 走子 | 方向键移动棋盘上的金色光标，OK 选子，再 OK 落子；光标走到边缘再按一次即移到旁边的按钮 | 点棋子，再点落点 |
| 返回 | 返回键（有选中的棋子时先取消选择）；首页连按两次退出 | 系统返回手势 / 返回键 |
| 更新 | 启动时自动检测，发现新版本弹出更新内容；设置 → 检查更新 | 同左 |
| 导航 | 在页面最左侧按左键展开导航抽屉 | 点左侧图标 |

## 技术说明

- 原生 Android 应用：Kotlin + Jetpack Compose for TV（`androidx.tv:tv-material`），Android 5.0（API 21）及以上
- 象棋规则核从网页版 TypeScript 移植到 Kotlin，用 perft 走法计数（44 / 1920 / 79666）校验与原实现一致
- 训练题库由网页版内容包导出，随 APK 打包，离线可用
- 内置裁剪过的思源宋体（Noto Serif CJK）用于标题与棋子
- 音效用「棋类搞笑音效合集」（NumPy 原创拟音 + Qwen3-TTS 中文喊话，Apache-2.0），和网页版同一套，事件表见 `android/qilian/src/main/java/com/qilian/tv/game/SfxBank.kt`

```text
android/
  app/                          启动 Activity、图标、电视横幅
  qilian/src/main/java/com/qilian/tv/
    xiangqi/                    规则核 Xiangqi.kt、本地 AI Engine.kt
    data/                       题库加载、本机存储、在线 AI 客户端
    game/                       对局与训练流程、音效
    ui/                         主题、组件、棋盘绘制、各页面
  qilian/src/test/              规则单元测试、界面截图测试（Paparazzi）
packages/xiangqi, packages/content   规则与训练内容（上游网页版）
apps/web                        上游网页版源码
tools/export-tv-content.ts      导出训练题库给 Android
tools/subset-tv-font.py         裁剪内置字体
```

### 本地构建

```bash
pnpm install
pnpm export:tv-content            # 导出题库到 android/app/src/main/assets/content/
cd android
./gradlew :app:assembleRelease    # 需要 JDK 17 与 Android SDK 35
```

### 自动发布、在线更新与签名

`.github/workflows/android-tv.yml`：推送 `main` → 单元测试 → 构建签名 APK → 发布 Release（版本号 `2.0.<运行编号>`）。

- **发布位置**：安装包发布到本仓库的 Releases。
- **在线更新**：每个 Release 附带 `update.json`（版本号、更新内容、安装包地址、SHA-256）。应用通过 `https://gh-proxy.org/https://github.com/wxz52155/xiangqi/releases/latest/download/update.json` 检测新版本，下载同样走 gh-proxy 加速，失败时回落直连，校验通过后调起系统安装。
- **签名**：证书在 `android/keystore/`，所有版本签名一致、可直接覆盖安装。仓库是公开的，证书也随之公开（已知并接受此风险）；如需更换，可配置 Secrets `ANDROID_KEYSTORE_BASE64` 等 4 项，配置后优先使用。

更多细节见 [docs/ANDROID-TV.md](docs/ANDROID-TV.md)。

## 内容来源与许可

南坡象棋基于开源项目 **[棋练 chuccp/chess-train](https://github.com/chuccp/chess-train)**：规则核、训练题库与在线 AI 接口来自该项目，电视与平板界面为本仓库重新编写。

残棋与杀法主要整理自《适情雅趣》《橘中秘》《梅花谱》《自出洞来无敌手》《竹香斋》《百局象棋谱》等古谱。古谱原文属于公有领域，讲解由原项目重新整理，原创题目以 CC0 发布。

- 代码以 [GPL-3.0](LICENSE) 发布，第三方声明见 [SOURCE-OFFER.md](SOURCE-OFFER.md) 与 [licenses/](licenses/)
- Pikafish 代码 GPL-3.0，NNUE 权重遵循 Pikafish NNUE-License（免费、非商业）
- 本应用免费、非商业，不含广告、付费或赞助

## 网页版联机对战（`web-online` 分支）

网页版新增 **联机** 页面（`/online`），两个人各用一台设备就能对弈：

1. 一方点「创建房间」，拿到 6 位联机码（也可以复制邀请链接直接发给对方）。
2. 另一方输入联机码（或打开邀请链接）加入，连上后即可开始下棋。

- 不需要自建服务器：公共 MQTT（EMQX / HiveMQ / Mosquitto）只在开局时帮双方交换连接信息，并用联机码加密；
  连上之后棋步通过 WebRTC 点对点直传。
- 支持悔棋 / 求和 / 再来一局（需对方同意，再来一局交换红黑）、认输、快捷表情；刷新或短暂断网后会自动重连并同步棋局。
- 局限：没有中转服务器（TURN），双方都在严格 NAT（部分手机流量、公司/校园网）下时可能打洞失败，页面会提示换网络或开热点。
- 每次推送 `web-online` 分支，Actions 会用两个真实浏览器联机对下几步做测试，并发布到 GitHub Pages：
  <https://wxz52155.github.io/xiangqi/online>（需在仓库 Settings → Pages 把 Source 设为 **GitHub Actions**）。

## 国际象棋（`web-online` 分支网页版）

网页版新增 **国际象棋**（`/chess`）：

- 人机对战：开源引擎 [Stockfish 19](https://github.com/nmrugg/stockfish.js)（lite 单线程 WASM，约 1.8 MB，GPL-3.0），在浏览器本地运行，四档难度（入门 / 业余 / 进阶 / 大师）。
- 双人同屏、平板面对面（黑方棋子和操作区朝向对面）。
- 联机对战：联机页创建房间时可选「国际象棋」，复用联机码直连。
- 棋谱：对局结束自动保存在本机，`/chess/history` 查看，逐步复盘、复制 PGN。
- 规则由 [chess.js](https://github.com/jhlywa/chess.js)（BSD-2-Clause）处理：王车易位、吃过路兵、升变、将死/逼和/三次重复/五十回合/子力不足；
  棋盘组件 [react-chessboard](https://github.com/Clariity/react-chessboard)（MIT），支持点击和拖拽走子。

## 网页版音效与语音

和电视版共用同一套声音（`apps/web/public/sounds/`）：木质落子、吃子、将军、终局音，加语音播报（先手方男声、后手方女声）。

- 音效包：「棋类搞笑音效合集」——喜剧拟音配中文喊话（NumPy 原创合成 + Qwen3-TTS，Apache-2.0，见 `apps/web/public/sounds/ATTRIBUTION.txt`）。
- 中国象棋 36 个事件、国际象棋 25 个事件（各子走子、吃子、兑子、将军 / 双将 / 应将、绝杀、困毙、卒过河、架炮 / 开炮、蹩马腿、王车易位、升变、吃过路兵、悔棋、认输、开局、胜负和等）。每个事件有主音效和 1~2 条备选，随机挑一条，同一事件不连续重复；AI / 联机对方的普通走子有时改喊“对方走了”。
- 设置页可分别开关「音效」和「语音」：关掉语音时只播同一事件的纯拟音。
- 事件表由 `tools/sfx/build_bank.py` 从 `tools/sfx/events.json` 生成（网页 `src/lib/sfxBank.ts` 与 TV 版 `SfxBank.kt` 共用）。音效不进 Service Worker 预缓存，第一次播放时下载并缓存。
