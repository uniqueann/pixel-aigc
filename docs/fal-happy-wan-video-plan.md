# 自由画布 fal.ai HappyWan 视频接入实施计划

状态：待实施（范围与架构已确认，实施前可按需微调积分报价）。

## 1. 目标与架构对比

参照现有 Vercel AI Gateway（MiniMax H3）视频异步链路（参见 [MiniMax H3 视频说明](ai-gateway-minimax-h3-video.md) 与 `server/video-providers/ai-gateway/index.ts`），在服务端新增 `fal` 视频供应商适配器，对接 fal.ai 托管的 **Alibaba HappyWan（Standard）** 模型，在自由画布开放 **文生视频（`text_to_video`）** 与 **单图首帧图生视频（`image_to_video`）** 两种能力。

已确认的首期范围：
- **模型版本**：Standard（`alibaba/happy-wan/text-to-video` 与 `alibaba/happy-wan/image-to-video`）；本期不含 Prime 加速版、尾帧控制、多参考及视频复刻（`reference-to-video`）。
- **规格与音频**：分辨率开放 **`720p`（默认）/ `1080p`**，时长沿用 **`5` 秒 / `10` 秒**，声音设为 **可选开关**（`audioMode: 'optional'`，对应 fal.ai OpenAPI 的 `audio: boolean`）。
- **画布默认策略**：保持 `minimax-h3` 为新草稿默认首选模型，`happy-wan` 作为新增可选模型接入，不改写既有草稿与历史任务。
- **零数据库迁移**：完整复用现有 `aigc.image_jobs`、`aigc.image_job_items`、`provider_params.operation`、预扣/结算/退款账本以及分钟维护调度 `maintainVideoJobs()`，不新增表、新状态或 webhook。

```mermaid
flowchart LR
  subgraph Client["FreeCanvas / Task Center"]
    UI["POST /api/tasks | GET /api/video-models"]
  end

  subgraph Core["共享视频任务核心 (server/video-jobs/service.ts)"]
    Schema["createVideoTaskSchema + prepareVideoSource (R2 签名 2h)"]
    Reserve["事务预扣积分 + 落盘 job (provider='fal', phase='submitting')"]
    Cron["分钟维护 maintainVideoJobs -> collectVideoOutcome (75m 截止 / 15m 转存)"]
    Verify["downloadVideoResult (SSRF/100MiB) + probeVideo (MP4/H.264/AAC) + 尺寸时长校验"]
    R2["写入私有 R2 (30天) + settle / release"]
  end

  subgraph AIGW["既有通道: ai-gateway (MiniMax H3)"]
    GWStart["startVideo (ai SDK) -> gatewayJobId + operation"]
    GWStatus["getVideoStatus(operation) -> 状态与结果"]
  end

  subgraph FAL["新增通道: fal (HappyWan Standard)"]
    FalSubmit["POST queue.fal.run/alibaba/happy-wan/{text|image}-to-video (Authorization: Key FAL_KEY) -> request_id + status_url + response_url"]
    FalPoll["GET status_url (IN_QUEUE / IN_PROGRESS / COMPLETED) -> GET response_url 取 video.url + x-fal-billable-units"]
  end

  UI --> Schema --> Reserve
  Reserve -->|"provider='ai-gateway'"| GWStart
  Reserve -->|"provider='fal'"| FalSubmit
  Cron --> GWStatus --> Verify
  Cron --> FalPoll --> Verify
  Verify --> R2
```

---

## 2. 关键设计决策与风险防线

### 2.1 首期积分报价（`happy-wan-video-v1`）

参照现有 MiniMax H3 报价比例（768p `$0.08/s` → `50 / 100` 积分；2K `$0.13/s` → `80 / 160` 积分，折算约 `123–125 积分/$`），按 HappyWan Standard fal.ai 目录价（720p `$0.10/s`、1080p `$0.20/s`）拟定首期积分如下：

| 分辨率 | fal.ai 目录价 | 5 秒积分 | 10 秒积分 |
| --- | --- | ---: | ---: |
| `720p`（默认） | `$0.10 / s` | **60 积分** | **120 积分** |
| `1080p` | `$0.20 / s` | **120 积分** | **240 积分** |

> 说明：目录估价不等于已核实账单或最终利润；开启生产开关前必须完成受控真实验收并核对 fal 控制台实际计费账单。若上线前需要调整积分档位，仅修改目录报价及对应价格版本测试即可。

### 2.2 协议选型：直连 fal.ai Queue REST API（不新增 `@fal-ai/client` 或 `@ai-sdk/fal`）

实测 fal.ai 公开 OpenAPI Schema（`https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=...`）确认：
- HappyWan 文生与图生分属不同端点路径：`alibaba/happy-wan/text-to-video` 与 `alibaba/happy-wan/image-to-video`。
- 图生首帧字段为 **`start_image_url`**，声音控制字段为 **`audio`**（boolean，默认 `true`），而非 `generate_audio`；分辨率默认 `1080p`（因此调用必须显式传入 `resolution`）。
- 队列追踪 URL（`status_url` / `response_url` / `cancel_url`）在 fal 服务端会自动剥离端点子路径（规范化为 `https://queue.fal.run/alibaba/happy-wan/requests/{request_id}/...`）。

参考 `server/video-providers/seedance/` 与 `server/image-providers/ai-gateway/` 的架构实践，决定基于 `ctx.fetch` 直接对接 `https://queue.fal.run`：
1. **零新增 npm 依赖**，完全复用项目现有的 `ctx.fetch` 测试替身与 `AbortSignal` 超时控制。
2. **精确贴合 HappyWan OpenAPI 字段**（`audio`、`start_image_url`、`aspect_ratio`、`resolution`、`duration`、`enable_safety_checker`），规避通用 `@ai-sdk/fal` 封装可能带来的字段名错配或参数忽略警告。
3. **绝对掌控幂等与容错语义**：显式关闭提交自动重试，对官方返回的 `status_url` / `response_url` 做同源校验并持久化到服务端 `provider_params.operation`，同时直接从 `response_url` 响应头采集 `x-fal-billable-units` 与 `x-fal-request-id`。

### 2.3 营销页与帮助文档同步边界

`src/marketing/catalog.ts`、`src/marketing/landing.test.ts`、`src/marketing/pricing.test.ts` 与 `src/marketing/features.test.ts` 会遍历 `VIDEO_MODELS` 自动生成静态营销页面与交互式积分试算器，并断言目录中的全部模型名称与单价露出。因此新增 `HAPPY_WAN_VIDEO_MODEL` 时需同步：
- 在 `src/marketing/catalog.ts` 的 `VIDEO_VENDOR_LABELS` 增加 `alibaba: 'Alibaba'`，避免回退露出渠道名 `'fal'`。
- 同步更新中英文营销文案及 `docs/help/{zh-CN,en-US}/` 帮助文档中的视频模型清单，确保英文页面不混入中文字符且 `npm run build`（含 `scripts/verify-p0-build.ts` 预渲染校验）全绿。
- 服务端三层开关（`FAL_VIDEO_ENABLED`、`FAL_IMAGE_TO_VIDEO_ENABLED`）默认保持关闭，直到真实验收通过后再开启。

### 2.4 真实验收必须重点核实的 3 项上游行为

1. **`audio: false` 是否真正无音轨**：现有 `server/video-jobs/service.ts` 强校验 `measured.hasAudio === (job.params.generateAudio === true)`。如果 HappyWan 在 `audio: false` 时返回“含静音 AAC 音轨”而非“无音轨”，真实验收会立刻拦截暴露，首期**不**静默放宽校验。
2. **各比例真实像素尺寸**：公开资料显示 HappyWan 1080p `1:1` 约 `1440×1440`（按总像素面积分配，而非短边固定 1080）。首期 `validHappyWanVideoShape` 采用“比例容差 + `720p`/`1080p` 互斥像素范围”，既防止误杀 `1:1`/`4:3` 合法成片，又可严格拦截 `480p`/`720p`/`1080p` 错档。
3. **fal 队列结果 1 小时 TTL**：fal Queue 结果约保留 1 小时，短于系统 75 分钟任务截止时间。正常分钟维护会在完成后 1 分钟内拉取转存至私有 R2；若极端情况查询 `status_url` / `response_url` 返回 HTTP `404`，适配器明确归类为终态失败（`TASK_TIMEOUT`）并退款，不空转重试。

---

## 3. 分模块改造清单

按依赖顺序分为 5 个模块推进。

### 模块 A：共享视频目录与草稿分辨率契约

#### [MODIFY] `shared/video-models.ts`
- 扩展类型与常量：
  - `VIDEO_RESOLUTIONS`: `['720p', '768p', '1080p', '2k'] as const`
  - `VideoProviderId`: `'seedance' | 'ai-gateway' | 'fal'`
  - `VideoModelProfile['vendor']`: `'bytedance' | 'minimax' | 'alibaba'`
- 新增渠道无关模型定义 `HAPPY_WAN_VIDEO_MODEL`：

```ts
export const HAPPY_WAN_VIDEO_MODEL: VideoModelProfile = {
  id: 'happy-wan',
  label: 'HappyWan',
  provider: 'fal',
  vendor: 'alibaba',
  model: 'alibaba/happy-wan',
  resolution: '720p',
  resolutions: ['720p', '1080p'],
  modes: ['text_to_video', 'image_to_video'],
  durations: [5, 10],
  ratios: VIDEO_RATIOS,
  supportsAudio: true,
  audioMode: 'optional',
  pricing: {
    version: 'happy-wan-video-v1',
    creditsPerVideo: { 5: 60, 10: 120 },
    creditsByResolution: {
      '720p': { 5: 60, 10: 120 },
      '1080p': { 5: 120, 10: 240 },
    },
  },
}
```

- 在 `VIDEO_MODELS` 末尾追加，保持原有下标 0=Seedance、1=MiniMax H3 不变：

```ts
export const VIDEO_MODELS = [SEEDANCE_VIDEO_MODEL, MINIMAX_H3_VIDEO_MODEL, HAPPY_WAN_VIDEO_MODEL] as const
```

#### [MODIFY] `shared/cloud.ts`
- 引入 `VIDEO_RESOLUTIONS`（来自 `./video-models.js`），将 `videoDraft` 与 `derived` 中的 `videoResolution: z.enum(['720p', '768p', '2k']).optional()` 替换为 `z.enum(VIDEO_RESOLUTIONS).optional()`，避免后续扩展分辨率时多处硬编码遗漏。

#### [MODIFY] `shared/cloud.test.ts` 与 `shared/model-display.test.ts`
- 补充 `happy-wan` + `1080p` 云端草稿校验往返用例。
- 补充 `modelDisplayName('happy-wan') === 'HappyWan'` 断言，确保任务中心仅展示目录名而不暴露渠道前缀。

---

### 模块 B：fal.ai 视频供应商适配器（新增目录 `server/video-providers/fal/`）

#### [NEW] `server/video-providers/fal/config.ts`
封装环境变量解析、URL 校验与三层开关判断，对标 `server/video-providers/seedance/config.ts`：
- 读取环境变量：
  - `FAL_KEY`（trim 后非空）
  - `FAL_QUEUE_BASE_URL`（可选，默认 `https://queue.fal.run`，校验 `protocol === 'https:'`、无 username/password、去掉尾部斜杠）
  - `FAL_VIDEO_ENABLED`（通道开关，默认关闭）
  - `FAL_IMAGE_TO_VIDEO_ENABLED`（图生独立开关，默认关闭）
- 导出 `falConfig(env = process.env)` 与 `falVideoAvailable(mode: VideoMode, env = process.env)`：
  - 须同时满足 `VIDEO_GENERATION_ENABLED === 'true'` 与 `FAL_VIDEO_ENABLED === 'true'`；
  - `image_to_video` 须额外满足 `FAL_IMAGE_TO_VIDEO_ENABLED === 'true'`；
  - 仅接受 `text_to_video` / `image_to_video`（如 `video_replication` 返回 `false`）；
  - 须具备 `falConfig(env)` 及公共视频基础设施环境变量（`AIGC_DATABASE_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `VIDEO_CRON_SECRET`）；不依赖 `AI_GATEWAY_API_KEY`、`ARK_API_KEY` 或 `SEEDANCE_CALLBACK_SECRET`。

#### [NEW] `server/video-providers/fal/validation.ts`
导出 `validHappyWanVideoShape(measured, params, sourceDimensions)`，对标 `server/video-providers/ai-gateway/validation.ts`：
- 基础与时长校验：`width`、`height`、`durationSeconds` 与目标时长为有限正数，且 `Math.abs(measured.durationSeconds - Number(params.durationSeconds)) <= 0.5`。
- 档位互斥像素区间（仅允许 `720p` / `1080p`，设 `long = Math.max(width, height)`、`short = Math.min(width, height)`）：
  - `720p`：`long >= 900 && long <= 1408 && short >= 688 && short <= 1088`（覆盖 `1280×720`、`960×960`、`720×720`、`1104×832` 等，与 `480p`、`1080p` 互斥）；
  - `1080p`：`long >= 1408 && long <= 2048 && short >= 1048 && short <= 1536`（覆盖 `1920×1080`、`1440×1440`、`1664×1248` 等）。
- 比例校验：
  - 文生模式：对照 `1:1` / `4:3` / `3:4` / `16:9` / `9:16` 目标比例，相对误差 `<= 0.04`；
  - 图生模式：校验 `sourceDimensions` 为正有限数且实测宽高比相对原图误差 `<= 0.05`。

#### [NEW] `server/video-providers/fal/index.ts`
实现 `falVideoProvider: VideoProvider`（`id: 'fal'`）：
1. **入参校验与端点路由（`submit`）**：
   - 仅接受 `input.model === 'alibaba/happy-wan'`、`resolution ∈ ['720p', '1080p']`、`durationSeconds ∈ [5, 10]`、禁止 `referenceMedia`；图生须 `ratio === 'adaptive'` 且校验 `sourceImageUrl` 为无凭证 HTTPS URL，文生须 `ratio !== 'adaptive'`。
   - 文生（`alibaba/happy-wan/text-to-video`）请求体：
     ```json
     {
       "prompt": "...",
       "resolution": "720p",
       "aspect_ratio": "16:9",
       "duration": 5,
       "audio": true,
       "enable_safety_checker": true
     }
     ```
   - 图生（`alibaba/happy-wan/image-to-video`）请求体：
     ```json
     {
       "prompt": "...",
       "start_image_url": "https://...",
       "resolution": "720p",
       "aspect_ratio": "adaptive",
       "duration": 5,
       "audio": true,
       "enable_safety_checker": true
     }
     ```
   - 发起单次 `POST ${config.queueBaseUrl}/${endpointId}`，请求头 `Authorization: Key ${config.apiKey}`、`Content-Type: application/json`，超时 `20_000ms`，**不自动重试**。
   - 校验返回的 `request_id` 格式（`^[a-zA-Z0-9_-]{8,128}$`），并对 `status_url` / `response_url` / `cancel_url` 做严格同源校验（仅接受与 `config.queueBaseUrl` 同 origin、无凭证的 URL），持久化保存至服务端 `operation`：
     ```ts
     {
       endpointId,
       modelId: HAPPY_WAN_VIDEO_MODEL.model,
       statusUrl,
       responseUrl,
       ...(cancelUrl ? { cancelUrl } : {}),
     }
     ```
2. **两段式状态与结果拉取（`getStatus`）**：
   - 校验任务 `id` 格式；优先读取 `operation.statusUrl` 与 `operation.responseUrl`（经同源校验），缺失时按 fal 规范重建 `.../alibaba/happy-wan/requests/${encodeURIComponent(id)}/status` 与 `.../requests/${encodeURIComponent(id)}`。
   - **Step 1：`GET statusUrl`**（带 `Authorization: Key ...` 与 `ctx.signal`）：
     - `IN_QUEUE` → `{ state: 'queued', model: HAPPY_WAN_VIDEO_MODEL.model }`
     - `IN_PROGRESS` → `{ state: 'processing', model: HAPPY_WAN_VIDEO_MODEL.model }`
     - `COMPLETED`：若状态响应已带 `error` / `error_type`，直接映射 `{ state: 'failed', model, code, message }`；否则进入 Step 2。
   - **Step 2：`GET responseUrl`**：
     - 从响应头提取 `x-fal-billable-units`（有限非负数记为 `usage: { billableUnits }`）与 `x-fal-request-id`（记为 `generationId`）。
     - `200 OK`：校验 `data.video?.url` 为非空字符串，返回 `{ state: 'succeeded', model: HAPPY_WAN_VIDEO_MODEL.model, videoUrl: data.video.url, ...trace }`。
     - `400` / `422`：解析 `detail`（FastAPI 数组 `[{ loc, msg, type }]` 或字符串），内容策略拦截（`content_policy_violation` / `safety` / `nsfw`）映射 `CONTENT_REJECTED`，其余映射 `GENERATION_FAILED`，返回终态 `failed`。
     - `404`：fal 队列记录已过期或不存在，返回终态 `{ state: 'failed', model, code: 'TASK_TIMEOUT', message: '视频任务已过期或不存在，积分将退回' }`。
3. **统一错误语义矩阵**：
   | 场景 | 错误码 | `retryable` | `ambiguous` | 账本行为 |
   | --- | --- | :---: | :---: | --- |
   | `401` / `403`（`submit` / `getStatus`） | `INVALID_KEY` | `false` | `false` | 明确失败，退回预扣 |
   | `402` 或余额/额度提示 | `PROVIDER_BALANCE` | `false` | `false` | 明确失败，退回预扣 |
   | `429`（`submit`） | `RATE_LIMIT` | `false` | `false` | 明确未受理，退回预扣 |
   | `429`（`getStatus`） | `RATE_LIMIT` | `true` | `false` | 保留任务与预扣，稍后继续轮询 |
   | `400` / `422` 内容安全（`submit` / `response_url`） | `CONTENT_REJECTED` | `false` | `false` | 明确失败，退回预扣 |
   | `400` / `422` 其他（`submit` / `response_url`） | `GENERATION_FAILED` | `false` | `false` | 明确失败，退回预扣 |
   | `5xx` / 网络超时 / 损坏响应（`submit`） | `UPSTREAM_UNAVAILABLE` / `BAD_RESPONSE` | `true` | `true` | 保持提交确认中，绝不重发 POST，截止后退款 |
   | `5xx` / 网络超时（`getStatus`） | `UPSTREAM_UNAVAILABLE` | `true` | `false` | 保留任务与预扣，继续只读查询 |
4. **视频下载（`fetchResult`）**：
   - 直接复用 `downloadVideoResult`（`server/video-providers/download.ts`），继承 HTTPS、禁重定向、DNS 建连私网拦截、100 MiB 上限与 100s 超时防线。

#### [NEW] 适配器单元测试
- `server/video-providers/fal/config.test.ts`：覆盖三层开关独立性、非法/非 HTTPS `FAL_QUEUE_BASE_URL` 拒绝、无 Gateway/Ark 凭据独立可用。
- `server/video-providers/fal/validation.test.ts`：覆盖 `720p` / `1080p` 各比例、图生自适应比例、错档（如 1080p 返回 480p/720p）与时长超差拒绝。
- `server/video-providers/fal/index.test.ts`：覆盖文生/图生端点切换、`audio` 与 `start_image_url` 字段、显式 `resolution` / `aspect_ratio` / `enable_safety_checker`、`operation` 持久化及跨 origin URL 拒绝、两段式队列轮询、`x-fal-billable-units` 采集、全量错误与 `ambiguous`/`retryable` 契约、单次 POST 绝不重试。

---

### 模块 C：注册表与视频任务服务接入

#### [MODIFY] `server/video-providers/registry.ts`
- `videoProviderById(id)` 注册 `falVideoProvider`：`[seedanceProvider, aiGatewayVideoProvider, falVideoProvider]`。
- `videoModelAvailable(id, mode, env)` 增加 `if (profile.provider === 'fal') return falVideoAvailable(mode, env)`。
- `publicVideoModels(env)` 自动返回含 `happy-wan` 的三项模型目录，各自独立聚合 `availableModes` 与 `available`。

#### [MODIFY] `server/video-jobs/service.ts`
1. `prepareVideoSource`：按供应商明确首帧限制——`seedance` 保持 `300–6000px`，`ai-gateway` 与 `fal` 图生均校验静态 JPEG/PNG/WebP、20 MiB 上限、`256–5760px`、宽高比 `0.4–2.5`，按 EXIF 方向记录 `sourceDimensions`。
2. `createVideoJobInStore`：`(profile.provider === 'ai-gateway' || profile.provider === 'fal') && parsed.params.mode === 'image_to_video' && !source` 强制拒绝未校验首帧。
3. `collectVideoOutcome`：为 `job.provider === 'fal'` 接入 `validHappyWanVideoShape(measured, job.params, providerParams.sourceDimensions)`，形状或时长不符时抛出 `VIDEO_RESULT_INVALID` 并触发退款。继续仅对 `seedance` 注入 `callbackUrl`，`fal` 保持纯轮询推进，且关闭开关不影响存量任务继续完成。

#### [MODIFY] 既有服务端测试
- `server/video-providers/registry.test.ts`：更新目录长度为 3，覆盖 `FAL_VIDEO_ENABLED` + `FAL_IMAGE_TO_VIDEO_ENABLED` 三层开关独立性。
- `server/video-jobs/service.test.ts`：补充 HappyWan `720p`/`1080p` × `5s`/`10s` 预扣报价、有声/无声提交、拒绝 `768p`/`2k`、首帧校验、成片错档/音轨不符退款用例；保留 Seedance 拒绝 `1080p` 断言并补充非法分辨率 `'4k'` 拒绝用例。
- `server/video-jobs/database.test.ts`：补充 PGlite 真实事务测试，覆盖 HappyWan 提交 → `operation` 持久化 → `maintainVideoJobs` 轮询推进（不误路由到 Seedance / AI Gateway）→ R2 写入与一次结算 / 失败退款。
- `server/handler.test.ts`：更新 `GET /api/video-models` 断言包含 `happy-wan` 且默认 `available: false`。

---

### 模块 D：前端持久化、计费文案与营销/帮助目录同步

> 自由画布视频面板（`VideoGenerationSettings.tsx`、`GenerationPanel.tsx`、`DerivedGenerationPanel.tsx`、`FreeCanvas/index.tsx`、`videoParameters.ts`）已由 `GET /api/video-models` 数据驱动：模型列表、分辨率单选、5s/10s 报价、`audioMode: 'optional'` 声音开关、Seedance 人脸提示隐藏与默认优先 `minimax-h3` 均无需硬改组件。前端仅需同步持久化白名单与静态文案：

#### [MODIFY] `src/editor/persistence/snapshot.ts` 与 `src/editor/persistence/restoreDrafts.ts`
- `snapshot.ts` 导入 `VIDEO_RESOLUTIONS`（来自 `@shared/video-models`），将硬编码的 `['720p', '768p', '2k']` 校验替换为 `(VIDEO_RESOLUTIONS as readonly string[]).includes(...)`，确保选中 `happy-wan` + `1080p` 的草稿与恢复任务正常持久化与回放。
- `restoreDrafts.ts` 将视频分辨率类型注解统一为 `VideoResolution`（兼容 `'1080p'`）。

#### [MODIFY] 营销页、计费文案与中英文帮助文档
- `src/marketing/catalog.ts`：`VIDEO_VENDOR_LABELS` 增加 `alibaba: 'Alibaba'`。
- `src/marketing/copy.ts`、`src/marketing/featuresData.ts`、`src/marketing/pricingRender.ts`：同步更新视频模型清单与描述（确保英文页不含中文字符）。
- `docs/help/zh-CN/{canvas,credits,faq,quickstart}.md` 与 `docs/help/en-US/{canvas,credits,faq,quickstart}.md`：同步补充 HappyWan 720p / 1080p 能力与积分说明。

#### [MODIFY] 前端与营销测试
- `src/editor/persistence/snapshot.test.ts`：补充 `happy-wan` + `1080p` 草稿与恢复任务快照往返测试。
- `src/features/credits/billingCopy.test.ts`：验证计费说明包含 `HappyWan` 及 `720P` / `1080P` 报价。
- `src/features/free-canvas/generation/videoParameters.test.ts`：验证三模型共存时新草稿仍优先选 `minimax-h3`，选中 `happy-wan` 后不静默切换供应商。
- `src/marketing/pricing.test.ts`：补充 `happy-wan` 在定价试算器中的 `720p` / `1080p` 计算断言。

---

### 模块 E：接入与运维文档

#### [NEW] `docs/fal-happy-wan-video.md`
参照 [MiniMax H3 视频说明](ai-gateway-minimax-h3-video.md) 编写上线与运维文档：
- 范围、目录标识与报价版本（`happy-wan-video-v1`）
- 环境变量清单（`VIDEO_GENERATION_ENABLED`、`FAL_VIDEO_ENABLED`、`FAL_IMAGE_TO_VIDEO_ENABLED`、`FAL_KEY`、`FAL_QUEUE_BASE_URL`、`VIDEO_CRON_SECRET`）与先关闸部署的上线顺序
- fal.ai Queue REST 接口映射与故障/账本行为矩阵
- 受控真实验收 4 组合预算与验收记录模板

---

## 4. 验证计划

### 自动化验证
```bash
# 1. 新增与关联视频服务端、数据库、注册表、路由测试
npx vitest run server/video-providers server/video-jobs server/handler.test.ts shared/cloud.test.ts shared/model-display.test.ts

# 2. 画布、持久化、计费文案与营销页测试
npx vitest run src/features/free-canvas/generation src/pages/FreeCanvas src/editor/persistence src/features/credits/billingCopy.test.ts src/marketing

# 3. 全量单元测试 + i18n 校验 + 完整构建（含服务端 typecheck、前端 build、P0 预渲染校验）+ ESLint
npm test -- --silent
npm run check:i18n
npm run build
npm run lint
git diff --check
```

### 手工与受控真实验收
1. **本地 Mock 验证**：自由画布文生/图生视频默认仍选 `MiniMax H3`；切至 `HappyWan` 后 `720P`/`1080P` 与 `5s`/`10s` 报价联动（`60 / 120 / 120 / 240`）、声音开关可切换、不显示 Seedance 人脸提示、刷新保留 `HappyWan` + `1080p` 草稿且控制台无报错。
2. **受控非生产真实验收（生产开闸前必做，4 次硬预算上限，目录估价合计 `$3.50`）**：
   - **文生 · 720p · 5s · 16:9 · `audio=true`**（估价 `$0.50`）：核对 `x-fal-billable-units`、H.264/AAC 编码、尺寸、音轨、R2 落盘与积分结算。
   - **文生 · 1080p · 5s · 1:1 · `audio=false`**（估价 `$1.00`）：重点核实 **`1:1` 实际像素尺寸**（验证是否为 `1440×1440`）及 **`audio=false` 是否真正无音轨**。
   - **图生 · 720p · 10s · `adaptive`（竖图）· `audio=true`**（估价 `$1.00`）：核实 R2 签名 URL 拉取、首帧一致性、自适应宽高比误差 `<= 5%`、10s 时长误差 `<= 0.5s`。
   - **图生 · 1080p · 5s · `adaptive`（横图）· `audio=false`**（估价 `$1.00`）：核实 1080p 图生尺寸、无声与 fal CDN 下载无 302 重定向拦断。

---

## 5. 触发重新规划条件

执行阶段若出现以下任一情况，立即停止并重新评估方案：
- `scripts/verify-p0-build.ts` 对视频模型数量或营销文案存在未覆盖的硬编码断言。
- 本地全量 `npm test` 出现既有测试对 `VIDEO_MODELS` 长度、`VIDEO_RESOLUTIONS` 枚举或默认模型排序的隐含假设冲突，且涉及产品语义取舍。
- 真实验收发现 HappyWan 在 `audio: false` 下仍附带静音音轨、返回非 H.264/AAC 编码、CDN 下载存在 302 重定向，或实测像素尺寸超出预期区间。

---

## 参考链接

- HappyWan Text-to-Video：<https://fal.ai/models/alibaba/happy-wan/text-to-video>
- HappyWan Image-to-Video：<https://fal.ai/models/alibaba/happy-wan/image-to-video>
- HappyWan OpenAPI Queue Schema：<https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=alibaba/happy-wan/text-to-video>
- fal.ai Queue REST API 文档：<https://docs.fal.ai/model-apis/model-endpoints/queue>
