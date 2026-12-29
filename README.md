# Game book

私人精选的网页小游戏册：卡片墙按收录顺序排列，点开卡片直接跳去作者自己的页面玩（本册不托管游戏）。
最早 27 个是手工精选；之后每天由 GitHub Actions 从 Hacker News「Show HN」自动收录新游戏。

## 打开

双击 `index.html`（纯静态，无构建、无外部请求）。

## 文件

- `index.html` / `style.css` / `app.js` — 页面
- `games.js` — 数据，`GAMES` 数组，按数组顺序展示；自动收录的条目带 `auto: true`
- `covers/<id>.jpg` — 封面，640×400 JPEG（16:10）
- `manifest.webmanifest` / `icon-192.png` / `icon-512.png` / `icon-maskable-512.png` / `apple-touch-icon.png` / `sw.js` — PWA：可加到主屏（standalone）、network-first 离线兜底
- `scripts/fetch_games.mjs` — 自动收录脚本
- `scripts/rejected.json` — 人工剔除清单（`hn` id 或归一化 url），防止被自动回加
- `.github/workflows/update-games.yml` — 每日定时任务
- `logo.svg` — 书签＋播放三角标记；`favicon.svg` 为墨底版（顶栏另有一份 inline）
- `DESIGN.md` — 产出契约（版式、动效、去 AI 味记录）

## 自动收录

每天定时（GitHub Actions，cron `17 1 * * *` UTC）：

1. 拉 HN Algolia：近 30 天、points > 60 的 Show HN 帖子；
2. 过滤：标题含游戏词（game / puzzle / arcade …）、不含工具词（harness / engine / tutorial …）、host 不是 github / youtube 等；
3. 去掉已在 `games.js` 或在 `rejected.json` 里的条目，按分数取前 4 个；
4. 用 Playwright（1280×800）打开游戏页、等 2.5 秒、截图，sharp 缩成 640×400 `covers/<id>.jpg`；同时读 og:title / description；
   截图失败 → 试 og:image → 再不行不写封面（前端显示文字封面兜底）；
5. 新条目插到 `GAMES` 顶部（id=`hn-<objectID>`，`auto: true`），写回 `games.js`；没有新游戏就不动文件。

本机跑一次：`npm ci` → `npx playwright install chromium` → `node scripts/fetch_games.mjs`
（`GAMEBOOK_DRY=1` 只打印不写；`GAMEBOOK_MIN_POINTS` / `GAMEBOOK_WINDOW_DAYS` / `GAMEBOOK_MAX` 可调）。

不想让某条自动进来的留着：从 `games.js` 删掉、删 `covers/<id>.jpg`，再把它的 HN id 或归一化 url 写进 `scripts/rejected.json`。

## 部署（2026-12-29 已完成）

- 仓库：https://github.com/TillLinx/game-book （Actions 权限 Read and write）。
- 线上：https://game-book-pied.vercel.app —— Vercel 项目 `game-book`，已连接 GitHub 仓库，`main` 有新提交即自动重部署。
- 定时任务在 Actions 页可手动 `Run workflow` 测一次。
- 注意：仓库连续 60 天没有任何提交时，GitHub 会自动暂停 scheduled workflow，点一下重新启用即可。
- 不想用自动收录：删掉 `.github/workflows/update-games.yml` 即可；页面不受影响。

## 手工加游戏

1. 在 `games.js` 的 `GAMES` 里加一条：`id`、`name`、`blurb`、`cat`、`url`、`hn`、`points`、`comments`、`date`、`author`。
2. 截一张游戏页（1280×800 视口），缩成 640×400 JPEG，存 `covers/<id>.jpg`（没有也行，卡片会显示文字封面）。
3. 打开页面确认：卡片出现、封面显示、链接可开。

现有分类：编程 / 益智 / 文字 / 模拟 / 街机 / AI 实验 / 多人；自动收录映射不到时用「其它」；新分类自动出现在标签栏。

## 口径

- 第 1 卷 27 个手工条目：链接与封面验证于 2026-12-28。
- 自动收录：日期、分数、评论数为 HN 抓取当日的数据；blurb 为页面自带的英文 description。
- 版权归各游戏作者所有；本册只提供通向作者原页的链接。
