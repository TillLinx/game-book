# Game book · 产出契约

本文件是 Game book 的设计记录（只当产出记录）。通用准则在 Personal-System `knowledge/ai/design-system.md`。

- 产出类型：信息界面（非常驻的看板页），版式语法借鉴小红书（封面优先的瀑布流笔记）
- 首要目标：可读、扫读、状态清楚
- 字形与语气：默认即选择（系统无衬线；数字 tabular-nums）
- 品牌：书签＋播放三角的几何标记（evenodd 镂空）；`logo.svg`（墨色）／`favicon.svg`（墨底白标）／顶栏 inline；与 wordmark「Game book」（22px 700，-0.02em）锁定，间距 8px。
- 版式：页顶 4px 墨线；顶栏（品牌・搜索・随机）；分类胶囊行；JS 瀑布流（最短列分配）。

## 色彩职责

| 令牌 | 值 | 用途 |
|---|---|---|
| `--bg` | `#ffffff` | 页面底、卡片文字区 |
| `--surface` / `--surface2` | `#f7f8fa` / `#eef0f3` | 搜索框底；封面占位底、文字封面底、头像底 |
| `--line` / `--line2` | `#e3e6ea` / `#d3d7dd` | 发丝分隔线；搜索/按钮描边、悬停描边 |
| `--ink` / `--ink2` | `#1a1d21` / `#3d434b` | 标题、选中胶囊底、logo；正文、描述、未选中胶囊文字 |
| `--mut` | `#666d78` | 元信息（作者、分数、占位符、文字封面元信息） |
| `--dim` | `#9aa1a9` | 仅非文字的次要图形（本页未承载文案） |

- 强调色：无。选中态用墨色填底 + 白字（中性反色）；无新增语义色。
- 对比度实测（WCAG）：mut/bg 5.22，mut/surface 4.91，mut/surface2 4.57，ink2/bg 9.99，ink2/surface 9.40，ink2/surface2 8.75，ink/bg 16.91；胶囊选中（bg/ink）16.91。

## 排印

- 字号六档：22（wordmark、文字封面名）、18（手机文字封面名）、15（卡片标题、空状态句）、13（描述、胶囊、按钮、搜索框）、12（作者、分数）、11（头像字母、文字封面分类与说明）。
- 行高：标题 1.3；正文 1.6；元信息 1.5。
- 断行与齐行：卡片标题与文字封面名用 `text-wrap: balance`；描述左对齐（卡片窄列 justify 会把字距拉大，2026-12-29 用户截图纠正：不用 justify、不用 text-wrap: pretty）。
- 字距：wordmark -0.02em；文字封面名 -0.01em；11–12px 小标签 0.02em。
- 间距：4/8/12/16/24/32/48/72 px；顶栏高 60px；瀑布流列距 16（手机 12）；整页底部留白 48。
- 圆角：封面 6px；胶囊 6px；搜索/按钮 6px；头像 50%（16px 圆）。

## 布局与瀑布流

- 列数（按容器宽）：≥1080 → 4 列；≥640 → 3 列；否则 2 列（手机 390 = 2 列）。列宽 = (容器宽 − 列距 × (列数 − 1)) / 列数。
- 分配：按 GAMES 顺序，每张卡放到当前最矮的一列（最短列瀑布流）；卡片绝对定位、transform 定位。
- 卡片结构（无边框、无投影）：封面 4:3（圆角 6）→ 标题（15/600，两行截断）→ 描述（13/ink2，两行截断）→ 底行（头像字母 16px 圆 + 作者 12px `--mut` 左；▲ 分数 12px `--mut` 右，链接到 HN 原帖）。
- 封面 640×400 显示在 4:3 容器里（object-fit: cover，左右各裁约 8%）。
- 缺图兜底：`.cover-text`（分类 11 + 游戏名 22/18 + 说明 11）常驻封面层下方，`<img>` 绝对定位叠在上面，`error` 时移除 `<img>`；说明「自动收录 · 暂无截图」/「暂无截图」。图片 `load` 成功后 `.cover-text` 设 `aria-hidden="true"`（防读屏重复名字与误报「暂无截图」）；error 时保持可读。
- 响应式：≥760 顶栏 sticky；<760 顶栏折两行（品牌＋随机 / 搜索整行）。

## PWA（2026-12-29）

- `manifest.webmanifest`：name／short_name「Game book」、`display: standalone`、`theme_color`／`background_color` `#ffffff`、`start_url`／`scope` `./`；icons：`icon-192.png`、`icon-512.png`（any，墨底 `#1a1d21` 白标满铺）、`icon-maskable-512.png`（maskable，标缩 88% 保安全区）。
- `apple-touch-icon.png` 180×180（墨底白标满铺）；`apple-mobile-web-app-capable` ＋ `mobile-web-app-capable` yes；`apple-mobile-web-app-status-bar-style` 用 `default`（不用 `black-translucent`，防 iOS 26 Liquid Glass 模糊带）；`apple-mobile-web-app-title` Game book。
- `sw.js` network-first：在线永远取网络（不破坏「刷新即加载新游戏」），离线回落缓存；只拦同源 GET，只缓存 `res.ok` 响应。
- 安全区（`viewport-fit=cover`，2026-12-29 三修，照 preddit 12-22 修法）：viewport 加 `viewport-fit=cover`；`.topbar` 用 `padding-top: env(safe-area-inset-top)`，页顶 4px 墨线改由 `.topbar::before` 实色块画（位于安全区之下）；`.wrap` 左右 padding 取 `max(24px／12px, env(safe-area-inset-left／right))`；页底留白 `calc(48px + env(safe-area-inset-bottom))`；`@media (display-mode: standalone) { html { min-height: calc(100% + env(safe-area-inset-top)); } }` 兼容旧图标（新安装 inset-top=0 空转）。
- iOS 27 顶部模糊带（2026-12-29 四修）：iOS 27 主屏对紧贴状态栏的内容叠 scroll-edge 模糊；白底页面上紧贴状态栏的 4px 墨线被糊成灰带（preddit 深底看不出来）。修：`@media (display-mode: standalone)` 下 `.topbar { padding-top: calc(env(safe-area-inset-top) + 20px) }`——墨线上方让 20px 白区，模糊只采到白色。

## 动效与状态（登记）

- 曲线 `cubic-bezier(.32,.72,0,1)`；只动合成器属性（transform / translate / scale / opacity）；例外：胶囊片 `width` 过渡（保 6px 圆角，登记）；无常驻 rAF 循环。
- 分类胶囊（十三模块 2 标签切换）：`.tab-pill` 容器内两片实色片（`width: var(--pw)`、6px 圆角；lead 无延迟、trail 延迟 `--pill-delay` 80ms，均以 `translate`＋`width` 过渡 `--pill-dur` 240ms 到同一目标）＝前缘先走、后缘跟进，途中两片并出伸展形；两片同高 `scaleY(.85)` 压扁 15% 后回 1；选中文字变白（color .18s ease .05s）；选中态 `aria-pressed`。
- 瀑布流重排 FLIP：以当前帧位置为起点（重渲先取消旧动画，中途接管）→ 新坐标 translate 320ms，stagger 24ms（前 10 项）；新卡 opacity 0→1 180ms（不做 translateY 入场）；离场 opacity→0 140ms 后移除；带 delay 的动画 `fill: "backwards"`。跨列移动按最短列直移，不做跨行弧线（登记）。
- 时长分端：桌面为基准；手机（<760）JS 时长 ×1.5（480／270／210／36ms），胶囊 `--pill-dur` .36s、延迟 .12s。
- 悬停：封面 img scale 1.04（350ms）；标题下划线；无抬升、无投影。
- 按压：随机按钮 active scale .97（120ms）；搜索/按钮描边 140ms。
- `prefers-reduced-motion: reduce`：JS 跳过 WAAPI；CSS 关过渡、hover 缩放与按压缩放。
- 无未登记渐变、投影、毛玻璃、无限循环、发光。

## 去 AI 味（2026-12-28 改版删掉的）

- 删报头导语段（解释性文字）。
- 删版权页脚「关于本册」整块与数据/版本行（2026-12-29，页面到卡片墙为止）。
- 删每卡「开玩 →」CTA 与箭头。
- 删每卡「HN 原帖 ↗」独立链接与长 meta 链（作者 · 分 · 日期）；分数（▲ N）即原帖链接。
- 删每卡分类 chip（分类只在胶囊栏）。
- 卡片去框：无描边、无投影；无徽章堆叠；无 emoji；无渐变。
- 无入场位移淡入（AI 动效 tell）；数字 tabular。

## 验收记录（2026-12-28 改版）

- 1440：4 列（列 x 137/429/721/1013）；1024：3 列；390：2 列（x 12/201），无横向滚动（scrollWidth = clientWidth）。
- ego 实点（Chromium，模拟 no-preference）：切「益智」→ 10 条在飞 30 个动画、胶囊移到位；全部下搜 LLM → 2 条（Uncracked City、Hacker News Simulator）；搜 zzzz → 空状态＋清除可用；清除 → 28 条；hover 封面 computed transform = scale 1.04。
- reduce（模拟 reduce）：点分类后 `document.getAnimations().length === 0`。
- 文字封面：把首卡 img 指向缺失文件 → error 1 次、img 移除、`.cover-text` 可见。
- 动态验收（ego，no-preference）：点「益智」后在 50/150/350/560ms 采样位置——Laser Grid 从旧位 (584,324) 单调滑到新位 (292,0)，带 delay 的卡先停在旧位（fill: backwards，无先跳后滑），560ms 后 `document.getAnimations().length === 0`。快速连点 5 次分类、快速输入 L→LL→LLM：结束 0 动画、无滞留卡（28 条／2 条）。
- 28 张封面加载（640×400）。
- 未验：真机触摸、Safari/Firefox（只在 Chromium 窗口模拟验收）。

## 验收记录（2026-12-29 修订：无障碍、排印、胶囊动效）

- brand 链接改 `index.html`（file:// 下不再解析到目录）；wordmark 改 `<h1>`，全页唯一 h1。
- 封面 load 成功后 `.cover-text` 设 `aria-hidden="true"`（28/28），error 时保持可读。
- `.title` 行高 1.3 + `text-wrap: balance`；`.desc` 加 `text-wrap: pretty`；`.tab` 改 inline-flex 居中（不再用 px 行高，computed 20.8px）；`.grid` 底部留白 48px；删死 token `--mono`。
- 胶囊双片（lead / trail，各一实色片，同一目标）：点「益智」采样——约 30ms 时 lead [239.9, 289.9]、trail 仍在旧位 [147.4, 197.4]，union 宽 142.4（静止 50）→ 70/110/150ms 收拢 → 260ms 归位同落 [252, 302]；`scaleY` 0.85 压缩后回 1；快速连点（益智 → 60ms 后街机）：结束两片同落 [414, 464] 与活动标签一致、0 动画；reduce（模拟）：点击后 `getAnimations().length === 0`、两片瞬移到活动标签位。
- 顾问复核后修 4 处：胶囊片由 width:1px＋scaleX 改为 `width: var(--pw)` 过渡（scaleX 会把 6px 圆角拉成直角）；brand 链接去 `aria-label`（h1 文字已是链接名）；描述补两端对齐（blurb 实测 27/28 含中文，原「多为英文」不成立）；img 首屏已 settled 时补 `else if (img.complete) img.remove()` 失败兜底。
- 390：无横向滚动（scrollWidth = clientWidth）；`--pill-dur` .36s；1440/390 截图核对层级与留白。
- 未验：真机触摸、Safari/Firefox。

## 验收记录（2026-12-29 二轮：iPhone 反馈修正 + PWA）

- 用户 iPhone 截图指出两处：① 描述 justify 在窄列把字距拉大（英文词间、中文字间都出现大空隙，还改变了断行）→ `.desc` 改回左对齐，去掉 `text-align: justify`／`text-justify`／`text-wrap: pretty`；② 没有 PWA → 补 manifest、四张 PNG 图标（sharp 从品牌标生成）、apple meta、network-first `sw.js`，`app.js` 在 https/localhost 注册。
- 验证：本地 390 截图描述恢复正常断行；manifest JSON 可解析、图标尺寸 192/512/512/180 正确；线上 manifest/sw.js/图标 200 且 SW 激活。
- 未验：真机 iOS 添加到主屏后的 standalone 表现（需用户在 iPhone 上「添加到主屏幕」新加一次看）。

## 验收记录（2026-12-29 三修：iOS 27 主屏顶部强制玻璃）

- 用户 iPhone 为 iOS 27；主屏新加的图标顶部仍有毛玻璃。站点 CSS 无 blur；线上 head 已是 default + theme-color；Apple 论坛有「iOS 27 and the forced status bar blur in PWAs」帖（无回复）。
- 对照 preddit 12-22 的修法（同一台手机验证过有效）：差别在 Game-book 缺 `viewport-fit=cover` 与 safe-area 处理 → 已补（见 PWA 节）。
- 用户 23:53 截图放大核实：模糊带是 iOS 27 顶部 scroll-edge 模糊糊掉紧贴状态栏的 4px 墨线（白底成灰带；preddit 深底所以看不见）→ 四修：standalone 下墨线上方加 20px 白区（`.topbar` padding-top `env + 20px`）。待用户重开 PWA 确认（CSS 变了，不用重加图标）。
