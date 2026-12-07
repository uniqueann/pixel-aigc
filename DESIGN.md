# PixelsAI 设计系统规范 (`DESIGN.md`)

本文件沉淀 **AIGC 工作台 · PixelsAI**（官方规范域名 `https://aigc.pixelsai.app`）在公开官网（`/`、`/en`）、垂直场景专题矩阵（`/features`、`/en/features` 及 12 篇中英文场景页）、免登录纯本地试玩台（`/try`、`/en/try`）、透明计费页（`/pricing`、`/en/pricing`）、公开帮助中心（`/help`、`/en/help` 及全量文章页）、产品/隐私页（`/about`、`/privacy`）与内部创作工作台（`/dashboard`、`/image-workstation`、`/ecommerce`、`/toolbox`、`/canvas`、`/email`、`/assets`）之间统一的设计 token、视觉语言、字体边界与工程隔离红线。

---

## 1. 品牌与域名口径

- **唯一规范域名**：`https://aigc.pixelsai.app`
- **中文品牌主称呼**：`AIGC 工作台 · PixelsAI`（或 `PixelsAI AIGC 工作台`）
- **英文品牌主称呼**：`PixelsAI`
- **品牌标识**：48×48 圆角像素 `P` 标志（渐变 `#3CE8BA` → `#12A67F`，像素块 `#0E1A16`，右下角生成高光像素 `#FFFFFF`）配 `Pixels` + 品牌绿 `AI` 字标。
- **社交分享卡片（OG Image）**：
  - 中文公开页统一使用 `https://aigc.pixelsai.app/brand/og-zh.png`（`1200×630` PNG）
  - 英文公开页统一使用 `https://aigc.pixelsai.app/brand/og-en.png`（`1200×630` PNG）
  - 全部公开页强制声明 `twitter:card="summary_large_image"`、`og:image:width="1200"`、`og:image:height="630"`。

---

## 2. 色彩 Token 体系（明暗双主题一致）

公开页（`src/marketing/styles.css`、`public/brand/pages.css`）与工作台（`src/styles/global.css`）共用同一套中性冷灰深色默认基底与纯净浅色模式语义。

### 2.1 深色主题（默认 `html[data-theme="dark"]`）

| 语义角色 | 公开页 CSS 变量 | 工作台 CSS 变量 | 色值 | 用途说明 |
|---|---|---|---|---|
| 页面主背景 | `--bg` / `--pa-bg` | `--color-bg` | `#17171a` | 全站主画布与内容底色，保证暗室修图与阅读低眩光 |
| 交替区块底 | `--bg-alt` | — | `#1b1b1f` | 公开页相邻板块与页脚的柔和分区底色 |
| 卡片 / 面板表面 | `--surface` / `--pa-surface` | `--color-surface` | `#1f1f23` | 表格、卡片、侧栏、计算器、帮助文档容器 |
| 悬浮 / 表头 / 控件底 | `--surface-2` / `--pa-surface-2` | `--color-surface-2` | `#29292e` | 表头、次级按钮悬停、代码块与徽章底色 |
| 画布专用中性灰 | `--canvas` | `--color-canvas` | `#3a3a3e` | 自由画布及画布预览背景，避免干扰商品色彩判断 |
| 常规边框 | `--border` / `--pa-border` | `--color-border` | `#38383e` | 1px 分隔线、卡片轮廓、表格分割线 |
| 强化边框 | `--border-strong` | `--color-border-strong` | `#4a4a52` | 悬停描边、交互控件聚焦外框 |
| 主文本 | `--text` / `--pa-text` | `--color-text-primary` | `#ededec` | 标题与核心正文（对比度 > 14:1） |
| 次级文本 | `--text-secondary` / `--pa-text-secondary` | `--color-text-secondary` | `#9c9a9f` | 摘要、表格次栏、辅助说明（≥ 4.5:1 AA） |
| 强次级文本 | `--text-strong-sub` | `--color-text-secondary-strong` | `#c6c4ca` / `#b8b6bc` | 导航链接、列表项、表单标签 |
| 弱文本 / 脚注 | `--text-muted` / `--pa-text-muted` | `--color-text-muted` | `#7d7b82` / `#6c6a70` | 页脚版权、次要元信息 |
| 品牌强调主色 | `--accent` / `--pa-accent` | `--color-accent` | `#21cfa0` | 主 CTA 填充、选中滑块、激活指示器 |
| 强调文字色 | `--accent-text` / `--pa-accent-text` | `--color-accent-text` | `#21cfa0` | 价格数字、正文高亮链接、标签强调 |
| 强调柔和背景 | `--accent-soft` | `--color-accent-soft` | `#163a32` | 选中态胶囊、徽章、提示块背景 |
| 实心品牌色上文字 | `--on-accent` / `--pa-on-accent` | `--color-on-accent` | `#07130f` | `#21cfa0` / `#12a67f` 主按钮上的深色文字（> 9:1） |
| 品牌字标主色 | `--pa-logo-text` | `--pa-logo-text` | `#F3F4F6` | 横版 SVG Logo 中 `Pixel` 文字填充 |

### 2.2 浅色主题（`html[data-theme="light"]`）

| 语义角色 | 公开页 CSS 变量 | 工作台 CSS 变量 | 色值 | 用途说明 |
|---|---|---|---|---|
| 页面主背景 | `--bg` / `--pa-bg` | `--color-bg` | `#f5f6f8` | 中性冷白浅灰基底 |
| 交替区块底 | `--bg-alt` | — | `#eef0f4` | 区块与页脚层次分隔 |
| 卡片 / 面板表面 | `--surface` / `--pa-surface` | `--color-surface` | `#ffffff` | 纯白卡片与表格表面 |
| 次级表面 | `--surface-2` / `--pa-surface-2` | `--color-surface-2` | `#f0f2f5` | 表头与次级表面 |
| 画布背景 | `--canvas` | `--color-canvas` | `#e5e7eb` | 画布区域中性浅灰 |
| 边框 | `--border` / `--pa-border` | `--color-border` | `#e2e8f0` | 1px 浅灰分割线 |
| 主文本 | `--text` / `--pa-text` | `--color-text-primary` | `#111827` | 高对比深炭灰标题与正文 |
| 次级文本 | `--text-secondary` / `--pa-text-secondary` | `--color-text-secondary` | `#475569` / `#64748b` | 说明与辅助文案 |
| 品牌强调主色 | `--accent` / `--pa-accent` | `--color-accent` | `#12a67f` | 浅色模式主 CTA 填充 |
| 强调文字色 | `--accent-text` / `--pa-accent-text` | `--color-accent-text` | `#0a6b52` | 关键规则：`#12a67f` 在白底上对比度仅 3.09:1，正文/链接改用 `#0a6b52` 满足 ≥ 4.5:1 AA |
| 强调柔和背景 | `--accent-soft` | `--color-accent-soft` | `#ecfdf5` | 浅色模式选中徽章底色 |
| 品牌字标主色 | `--pa-logo-text` | `--pa-logo-text` | `#111827` | 浅色背景下的 Logo 主文字 |

### 2.3 画板纸面不变性

- 电商套图画板与白底商品预览（`.suite-artboard-paper` / `--color-artboard: #f7f7f5`）在深色与浅色主题下均保持纸面浅灰/纯白，不随主题反转，确保电商主图白底检视与尺寸标注视觉真实。

---

## 3. 排版与字体规则

- **无衬线系统字体栈**：
  ```css
  --font-sans: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  ```
- **等宽数据字体**：`ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`，用于路由标签、比例/像素数据、积分单价与代码块。
- **数值对齐**：所有积分数字、价格表格、倒计时与滑块百分比必须启用 `font-variant-numeric: tabular-nums`（`.tabular-num`）。
- **字号层级（公开站）**：
  - 首页 / 定价 Hero `<h1>`：`clamp(2rem, 3.6vw, 3.05rem)`，行高 `1.16`，字距 `-0.03em`
  - 板块标题 `<h2>`：`clamp(1.5rem, 2.5vw, 2.05rem)`，行高 `1.24`
  - 帮助文章 `<h1>`：`clamp(1.75rem, 3vw, 2.35rem)`，行高 `1.22`
  - 正文阅读：`15px`（帮助正文 `15.5px` / 行高 `1.78`，段落行宽 `68ch`–`74ch`）
- **字体加载禁令（强制）**：
  - **`public/fonts/NotoSansSC.woff2`（7.61 MB）与 `public/fonts/NotoSans.woff2`（714 KB）仅限工作台内部电商套图画布文字渲染与成品合成导出时按需加载。**
  - **严禁**在任何公开页面（`/`、`/en`、`/features*`、`/en/features*`、`/try`、`/en/try`、`/pricing`、`/en/pricing`、`/help*`、`/en/help*`、`/about`、`/privacy`、`/local-export`、`/404`）引用、预加载（`<link rel="preload">`）或 `@font-face` 引入上述大字体文件。

---

## 4. 间距、圆角、阴影与栅格布局

- **容器宽度**：`min(1220px, calc(100% - 48px))`（移动端 `< 768px` 收窄边距为 `calc(100% - 32px)`）。
- **圆角体系**：
  - `--radius-sm: 6px`（标签、分段按钮、小卡片、代码块）
  - `--radius-md: 12px`（能力卡、表格外框、工具磁贴、对比框）
  - `--radius-lg: 16px`（工作台预览外框、Hero 主卡片、Bottom CTA 盒子）
  - `999px`：胶囊徽章、切换芯片、语言按钮
- **阴影与毛玻璃顶栏**：
  - Sticky 顶栏高度 `64px`，`backdrop-filter: blur(12px)`，`border-bottom: 1px solid var(--border)`
  - 工作台与对比容器阴影：`--shadow-studio: 0 24px 60px rgba(0, 0, 0, 0.42)`（浅色 `0 20px 48px rgba(15, 23, 42, 0.08)`）
- **响应式断点**：
  - `≤ 1024px`：Hero 单列堆叠；Bento 转为 2 列；帮助中心隐藏右侧浮动 TOC，保持两栏阅读
  - `≤ 768px`：切换移动端抽屉菜单；全站卡片与表格容器支持局部横向滚动（`.table-scroll`），禁止页面级横向溢出（`document.documentElement.scrollWidth <= window.innerWidth`）

---

## 5. 明暗主题切换、语言持久化与无 FOUC 机制

- **主题持久化**：读取/写入 `localStorage['pixel:theme-mode']`（`'dark' | 'light' | 'system'`），公开页与工作台共用同一存储键；缺省跟随 `prefers-color-scheme: dark`，未设置系统偏好时默认 `dark`。
- **首屏防闪烁内联脚本**：所有静态页面 `<head>` 在渲染样式之前同步执行微型内联脚本（`bootScript`），在首帧绘制前写入 `document.documentElement.dataset.theme` 与 `style.colorScheme`。
- **语言持久化**：公开双语页面通过明确路径路由区分语种（中文 `/`，`/pricing`，`/help/*`；英文 `/en`，`/en/pricing`，`/en/help/*`），并在点击切换链接时写入 `localStorage['pixel:locale']`（`'zh-CN' | 'en-US'`），与工作台保持连续语言体验。
- **登录态自适应 CTA**：公开页仅通过轻量函数 `hasValidStoredSession()` 读取 `localStorage['pixel-aigc-auth']` 判断 token 是否未过期，不引入 `@supabase/supabase-js`；已登录用户自动将「免费开始 / 注册」CTA 切换为直达 `/dashboard` 的「进入工作台」。

---

## 6. 可访问性与交互组件规范

- **对比度**：所有正文、次级文本、表格字号与按钮文本满足 WCAG AA（正常文字 ≥ 4.5:1，大标题 ≥ 3:1）。
- **键盘导航与焦点环**：全局 `:focus-visible` 使用 `2px solid var(--accent-text)` 与 `2px` 偏移；提供 `.skip-link` 直达 `#main-content`。
- **交互式 Before/After 对比滑块**：
  - 滑块手柄使用原生 `<button type="button" role="slider">`，具备 `aria-label`、`aria-valuemin="0"`、`aria-valuemax="100"`、`aria-valuenow`；
  - 同时支持 Pointer 拖拽（`pointerdown` / `pointermove` / `setPointerCapture`）、轨道点击定位、触屏滑动与键盘 `ArrowLeft` / `ArrowRight`（±5%，配合 `Shift` ±15%）、`Home` / `End`；
  - 透明抠图示例区使用纯 CSS `.ba-checkerboard` 棋盘格底纹，保证深浅主题下产品轮廓与半透明边缘清晰可辨。
- **减弱动效**：全局遵守 `@media (prefers-reduced-motion: reduce)`，将过渡与动画时长降至 `0.01ms` 并关闭平滑滚动。
- **媒体性能**：首屏内展示图片明确声明 `width` / `height` 属性防 CLS；首屏外展示图片均使用 `loading="lazy" decoding="async"`，单张 WebP `< 120 KB`。

---

## 7. 架构隔离与内容合规红线

1. **轻量入口红线**：全部 44 个公开静态页（`/`、`/en`、`/features*`、`/en/features*`、`/try`、`/en/try`、`/pricing`、`/en/pricing`、`/help`、`/en/help`、20 篇帮助文章及 `/about`、`/privacy`）统一由 `src/marketing/*` 在 Vite 构建期静态预渲染，共享营销入口 JS（`main` + 共享块）以及 `/try` 独立本地工具脚本各自的 **gzip 体积必须严格 `< 50 KB`**，且非 `/try` 页面不加载 `/try` 工具脚本。
2. **禁止重型依赖污染**：公开页 JS 严禁打包 `antd`、`fabric`、`@supabase/supabase-js`、`papaparse` 或 `zod`。向客户端交互（如 `/pricing` 积分试算器）传递 `shared/*` 目录数据时，仅允许在构建期序列化为静态 `<script id="pricing-calc-data" type="application/json">` 注入 HTML，严禁前端运行时直接引用带 `zod` schema 的服务端共享模块。
3. **单一数据源（Single Source of Truth）**：所有公开模型名、分辨率、参考图上限、视频时长档位与积分单价必须从 `shared/image-models.ts`、`shared/video-models.ts`、`shared/video-replication.ts`、`shared/email-models.ts`、`shared/billing.ts`、`shared/outpaint.ts` 与 `shared/ecommerce-suite.ts` 派生，禁止手写漂移数字。
4. **宣传禁区**：公开页面严禁出现未对外开放的美元充值包标价（`$2.99` / `$6.99` / `$19.99`）或在线充值按钮，严禁编造订阅套餐、团队共享钱包、多人协作或虚假客户数据。
