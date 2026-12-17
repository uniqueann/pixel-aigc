# AIGC 工作台 · PixelsAI

官方网站：[https://aigc.pixelsai.app](https://aigc.pixelsai.app)

面向电商与内容创作者的一站式 AIGC 创作工作台，包含**图片工作站**、**电商套图工作台**、**自由画布与视频复刻**、**批量工具箱**与**外贸邮件助手**五大核心模块，以及静态预渲染的双语公开官网、透明计费页（`/pricing` / `/en/pricing`）与公开帮助中心（`/help` / `/en/help`）。
架构设计背景见 [`docs/architecture.md`](./docs/architecture.md)，视觉与设计规范见 [`DESIGN.md`](./DESIGN.md)，图片工作站画布方案见
[`docs/canvas-interaction-plan.md`](./docs/canvas-interaction-plan.md)，统一编辑器领域架构见
[`docs/pixel-editor-architecture-v1.md`](./docs/pixel-editor-architecture-v1.md)，Stage 3 实施边界见
[`docs/stage3-editor-architecture-plan.md`](./docs/stage3-editor-architecture-plan.md)。

## 启动

```bash
npm install
npm run dev
```

当前依赖已锁定在 `package-lock.json`，请使用 Node.js 24。

## 目录结构

```
DESIGN.md             # 公开站与工作台统一色彩、排版、字体与隔离设计规范
src/
├── marketing/        # 公开静态站（首页 / 定价页 / 帮助中心 / 404 / 本地恢复页）零重型依赖渲染器与交互脚本
├── editor/           # 编辑器领域模型、Store、Command、Asset/Generation 服务与适配器
├── features/         # 跨页面业务能力，包含图片工作站 Controller 与 FreeCanvas Fabric 渲染器
├── layouts/          # 主布局（可折叠侧边导航 + 面包屑 + 内容区）
├── router/           # 工作台路由配置（含嵌套路由）+ meta.ts（面包屑/标题用的路径-标签映射）
├── components/       # 通用组件：空状态、错误边界、生成任务状态
├── pages/
│   ├── Dashboard/         # 工作台首页（/dashboard）
│   ├── EmailAssistant/    # 邮件助手（/email）
│   ├── EcommerceSuite/    # 电商套图工作台（/ecommerce）
│   ├── ImageWorkstation/  # 图片工作站（三栏布局，子工具为独立路由 /image-workstation/:tool）
│   ├── Toolbox/           # 工具箱（子工具为独立路由 /toolbox/:tool，抠图/水印/转比例/流水线）
│   ├── FreeCanvas/        # 自由画布（子模式为独立路由 /canvas/:mode，文生图/文生视频/视频复刻）
│   ├── Assets/            # 我的资产（/assets）
│   └── Help/              # 工作台内帮助阅读器（/help）
├── store/            # zustand：任务状态、用户/积分状态
├── services/
│   ├── api/          # 与后端交互的接口封装（axios）
│   └── providers/    # 与后端 Provider 抽象层对齐的类型
├── hooks/            # useTaskPolling（含任务完成/失败的全局通知）等业务 hook
├── types/            # 全局类型（Capability 枚举等）
├── constants/        # 电商平台尺寸字典等配置数据
└── styles/           # 全局样式与设计 token（暗色/浅色主题）
```

## 已完成 / 待补充

当前已完成：

- 公开静态官网（`/`、`/en`）、透明计费与积分试算页（`/pricing`、`/en/pricing`）与全量 22 页双语静态预渲染帮助中心（`/help`、`/en/help` 及各文章页），支持 1200×630 双语 OG 分享图、JSON-LD 与规范 `sitemap.xml`。
- 页面框架、嵌套路由、可折叠导航和账号设置弹层。
- 个性化支持工作台默认入口、资产布局、图片默认数量与分辨率、工具参数记忆、邮件默认选项；登录后按账号和环境同步，离线修改可重试，未登录保存在本机。详见[个性化说明](docs/personalization.md)。
- 图片工作站的蒙版涂抹、橡皮擦、局部撤销/重做、智能选区、重绘描述、扩图边界和平台预设。
- `PixelProject / PixelDocument / Scene / Asset / EditorNode / GenerationJob` 领域契约。
- Editor Store、节点 Command History、Generation Lineage selectors 及核心单元测试。
- `GenerationTask → GenerationJob → Asset` 适配链路，以及图片工作站 Controller、工具注册表和请求构建器。
- 智能编辑支持上传图片、编辑提示词、1–4 个候选结果及基于候选继续生成。
- 邮件助手支持总结、回复、润色、语法检查，提供 DeepSeek Flash（1 积分）、DeepSeek V4 Pro（3 积分）与 Gemini 3.8 Flash（3 积分），支持 8 语种与 CSV 批量处理，保留最近 7 天任务。
- FreeCanvas 空间画布、ImageNode/VideoNode 编辑、7 款图像模型文生图、多图参考裂变，以及 **Seedance 2.0 fast**（720p 5s 50 / 10s 100 积分）与 **MiniMax H3**（768p 50/100 积分，2K 80/160 积分）文生视频与图生视频；视频成品在「我的资产」保留 30 天。
- 自由画布「视频复刻」首版已实现（#302，2026-11-19；#303，2026-11-25）：支持上传或从画布选择参考视频（2–15 秒 MP4，保留 7 天）与商品图，通过 Seedance 2.0 Fast 双素材参考生成 4–15 秒 720p 视频，按 3×3 时长档位报价，成片回填当前画布。详见 [自由画布视频复刻首版方案](./docs/freecanvas-video-replication-plan.md)。
- 电商套图工作台（`/ecommerce`）已上线 7 槽位结构化出图、规格标注图层、Amazon 美国站合规预检与 0 积分 ZIP 打包导出。
- 当前项目通过 IndexedDB 自动保存，支持刷新恢复、版本化 Project JSON 导入导出、生成任务续接和多标签页编辑保护。
- 工具箱加水印（纯本地 0 积分）、转比例（留白、智能裁剪、本机模板）、**「转比例 → 加水印」流水线（0 积分）**和智能抠图（每月前 20 张上海时间重置免费，超出 1 积分/张；本地换底免费）已可用。四项腾讯云配置齐全时，抠图走数据万象 GoodsMatting，智能裁剪走图像主体检测。
- 图片工作站的智能编辑、裂变、精修、融合和重新打光走 `image_jobs`；按所选模型与实际分辨率预扣积分，并按截止前成功张数结算。消除（5 积分）、重绘（5 积分）、扩图（5–10 积分）、抠图、智能选区和主体检测走独立接口，使用服务端限流。
- 登录账号按运行环境独立维护积分余额与流水，首次进入赠送 30 分；头部显示余额，点击可查看积分明细。管理员可用 `npm run aigc:credits` 补发或调整余额。
- 「我的资产」本地图片历史按登录账号分别保存；旧版没有账号标识的本地记录保留在原 IndexedDB 中，不会显示给任一账号。当前账号已完成的云端图片任务会自动补记。匿名 Mock 模式使用独立分区。
- 支持中英文双语 `zh-CN` / `en-US`（#304，2026-11-25）：支持浏览器语言自动检测与顶栏/设置手动切换，持久化至 `localStorage['pixel:locale']`；帮助中心已提供全量 10 篇双语文档，公开页与工作台全面接入中英文，错误码中英对称并接入 `npm run check:i18n` 护栏。详见 [中英国际化开发计划](./docs/i18n-development-plan.md)。

当前待补充：

- 云端项目仅保存图片、布局与表单草稿，完整生成历史和血缘通过本地存档及 JSON 保留；跨账号协作与团队共享钱包尚未实现。

## 积分与同步接口限流

所有模型与同步工具积分单价以 `shared/image-models.ts`、`shared/video-models.ts`、`shared/video-replication.ts`、`shared/email-models.ts` 与 `shared/billing.ts` 为单一数据源：

- **图像模型（1K / 2K / 4K 单张积分）**：GPT Image 2（`4 / 6 / 14`）、GPT Image 2.6（`10 / 18 / 32`）、Qwen Image 3.0（`3 / 3 / —`）、Qwen Image 3.0 Pro（`4 / 8 / —`）、Qwen Image 2.1 Pro（`4 / 4 / —`）、Nano Banana 2.1（`4 / 6 / 14`）、Nano Banana 3（`4 / 6 / 14`）。
- **同步工具**：智能抠图每月前 20 张免费（上海时间重置），超出 `1` 积分/张；消除 `5` 积分/次；重绘 `5` 积分/次；扩图 `5–10` 积分/次。纯本地水印、留白/裁剪转比例、流水线与电商套图排版导出均为 `0` 积分。
- **结算与退款**：提交时预扣全部请求数量，成功后只按实际成功输出结算；失败和超时自动全额退回积分。积分账户按 `local`、`preview`、`production` 分开。登录后点击头部「积分 {n}」可查看本人流水。

管理补发、把余额设为 0（测 402）以及恢复示例：

```bash
AIGC_ADMIN_OPERATOR=管理员 npm run aigc:credits -- 用户UUID production 100 补发单号 补发原因
AIGC_ADMIN_OPERATOR=管理员 npm run aigc:credits -- --set 0 用户UUID production set-zero-1 测试余额不足
AIGC_ADMIN_OPERATOR=管理员 npm run aigc:credits -- --set 100 用户UUID production restore-100-1 恢复测试余额
AIGC_ADMIN_OPERATOR=管理员 npm run aigc:credits -- --amount -20 用户UUID production deduct-20-1 压低余额
```

`--set` / `--amount` 走 `aigc.adjust_credits`，写入 `adjust` 流水，余额不会低于 0；同一幂等键重复执行不会再改余额。查看用法：`npm run aigc:credits -- --help`。

消除、重绘和扩图共用每人每小时 20 次、同时 2 次的服务端额度；抠图、智能选区和主体检测共用每人每小时 60 次、同时 3 次的额度。超额返回 429。

提交前运行：

```bash
npm test
npm run build
npm run lint
```

GitHub Actions 在拉取请求和 `main` 推送时用 Node 24 执行同一套检查；lint 不允许警告。

## 后端与云同步

认证、`aigc` schema、R2 和 Vercel 配置见 [后端基础设施说明](docs/backend-foundation.md)。默认保留本地模式；外部配置完成后启用 `VITE_CLOUD_MODE=enabled`。

Google 授权页的应用名称、Logo、公开政策与后续自定义 Auth 域名方案见 [Auth 域名与 Google 品牌配置](docs/auth-domain-branding.md)。
