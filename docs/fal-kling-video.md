# 自由画布 fal.ai Kling 4.5 Preview 视频接入

## 范围与报价

模型厂商为 Kling，接入渠道为 fal.ai Queue REST。目录标识 `kling-4-5-preview` 与渠道无关，展示名为 `Kling 4.5 Preview`，底层模型标识 `kling/v4.5-preview`，实际调用端点为 `kling/v4.5-preview/text-to-video` 与 `kling/v4.5-preview/image-to-video`。

一期支持文生视频与单图首帧图生视频，每次一条，时长为 5／10 秒；文生比例沿用 1:1、4:3、3:4、16:9、9:16，图生跟随首帧原图比例（请求体不传 `aspect_ratio`）。音频为全档位原生立体声（`audioMode: 'native'`，请求体严禁传 `audio` / `generate_audio` 字段）。新草稿仍优先 `minimax-h3`，`kling-4-5-preview` 追加至目录末尾，不改写既有草稿与历史任务。

一期明确不接入：视频复刻（Kling 4.5 Preview 无 `reference-to-video` 端点；Kling 视频复刻改由 Kling 4.0 Flash 提供，详见 [fal-kling-video-replication.md](fal-kling-video-replication.md)，与本文开关双向隔离）、`draft-to-video` 草稿转高清、首尾双帧 `end_image_url` 及 15–45 秒长视频。

| 分辨率 | fal 目录价（2026-12-18 限时） | 潜在标准价（2026-12-21 后风险） | 5 秒 | 10 秒 |
| --- | --- | --- | ---: | ---: |
| 480p（默认 · Draft） | $0.049 / s | $0.066 / s | 30 积分 | 60 积分 |
| 1080p | $0.197 / s | $0.246 / s | 120 积分 | 240 积分 |

价格版本为 `kling-4-5-preview-video-v1`。目录估价不等于已核实账单或最终利润；开启生产开关前必须完成受控真实验收并核对 fal 控制台实际计费账单。若 2026-12-21 后 fal 恢复标准价或需要调整积分档位，修改目录报价并升级 `pricing.version`（如 `kling-4-5-preview-video-v2`）即可。

视频任务复用 `aigc.image_jobs`、`aigc.image_job_items`、`provider_params.operation`、预扣／结算／退款账本及分钟维护调度 `maintainVideoJobs()`，零数据库迁移。

## 服务端配置与上线顺序

| 配置 | 作用 |
| --- | --- |
| `VIDEO_GENERATION_ENABLED` | 视频生成总开关，默认关闭 |
| `FAL_VIDEO_ENABLED` | fal 通道开关，默认关闭 |
| `FAL_KLING_VIDEO_ENABLED` | Kling 文生视频独立开关，默认关闭；依赖总开关与 `FAL_VIDEO_ENABLED` |
| `FAL_KLING_IMAGE_TO_VIDEO_ENABLED` | Kling 图生视频独立开关，默认关闭；依赖总开关、`FAL_VIDEO_ENABLED` 与 `FAL_KLING_VIDEO_ENABLED` |
| `FAL_KEY` | fal API Key，请求头格式为 `Authorization: Key <FAL_KEY>` |
| `FAL_QUEUE_BASE_URL` | 可选，默认 `https://queue.fal.run`；仅接受无凭证、无查询串的 HTTPS 地址 |
| `VIDEO_CRON_SECRET` | 复用现有分钟维护接口鉴权 |

fal 通道同时复用现有数据库与 R2 存储配置（`AIGC_DATABASE_URL`、`R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET`），与 HappyWan 的 `FAL_IMAGE_TO_VIDEO_ENABLED` / `FAL_VIDEO_REPLICATION_ENABLED` 双向隔离。关闭开关后，已提交的存量任务仍会继续轮询、转存与结算。

上线顺序：
1. 默认关闸部署（`FAL_KLING_VIDEO_ENABLED=false`、`FAL_KLING_IMAGE_TO_VIDEO_ENABLED=false`），确认 `/api/video-models` 返回 `kling-4-5-preview` 为 `available: false`，不影响 Seedance / MiniMax H3 / HappyWan。
2. 在 Preview 环境无付费联调 UI（默认选中 `MiniMax H3`、切至 `Kling 4.5 Preview` 显示 `声音：原生有声`、`480P`/`1080P` 切换报价、刷新保留草稿与任务恢复），并确认 `POST /api/internal/video-jobs-maintenance` 定时任务频率（生产调度 `aigc-video-maintenance-production` 须核对已调至每分钟一次）。
3. 取得单独授权后执行受控真实 fal 付费冒烟与账单核对。
4. 灰度开闸：先开启 `FAL_KLING_VIDEO_ENABLED=true` 观察文生成功率、耗时、R2 转存与退款率 24 小时；稳定后再开启 `FAL_KLING_IMAGE_TO_VIDEO_ENABLED=true`。

## 接口合同

`GET /api/video-models` 返回 Seedance、MiniMax H3、HappyWan 与 Kling 4.5 Preview 的能力和报价。`kling-4-5-preview` 的 `vendor` 为 `kling`，营销与计费文案通过 `VIDEO_VENDOR_LABELS` 展示为 `Kling`，不暴露渠道名 `fal`。

`POST /api/tasks` 示例（文生视频）：

```json
{
  "capability": "text_to_video",
  "requestId": "11111111-1111-4111-8111-111111111111",
  "modelProfileId": "kling-4-5-preview",
  "priceVersion": "kling-4-5-preview-video-v1",
  "params": {
    "mode": "text_to_video",
    "prompt": "白色陶瓷杯置于木桌，镜头缓慢推进，柔和自然光",
    "size": { "width": 1280, "height": 720 },
    "ratio": "16:9",
    "resolution": "480p",
    "durationSeconds": 5,
    "generateAudio": true,
    "count": 1
  }
}
```

- 仅接受 `480p` 与 `1080p`，其他分辨率（`720p`、`768p`、`2k`）在 Schema 校验拦截；其他模型同样拒绝 `480p`。
- 原生有声模型在 `generateAudio === false` 时会在预扣前返回 `400 VIDEO_PARAMS_INVALID`（提示中包含模型名 `${profile.label}`）。
- 图生视频将 `params.mode` 设为 `image_to_video`、`ratio` 设为 `adaptive` 并传入当前用户拥有的 `sourceImageKey`；预扣前从 R2 读取原图并校验静态 JPEG/PNG/WebP、20 MiB 上限、**每边 300–5760 像素**、宽高比 `0.4–2.5`（Kling OpenAPI 要求首帧每边 ≥ 300px，HappyWan 与 MiniMax H3 继续保持 256–5760px）。

## fal Queue REST 映射

| 环节 | 请求 | 说明 |
| --- | --- | --- |
| 文生提交 | `POST {FAL_QUEUE_BASE_URL}/kling/v4.5-preview/text-to-video` | 请求体含 `prompt`、`aspect_ratio`、`resolution`、`duration`、`enable_safety_checker`；**不传 `audio`** |
| 图生提交 | `POST {FAL_QUEUE_BASE_URL}/kling/v4.5-preview/image-to-video` | 请求体含 `prompt`、`start_image_url`、`resolution`、`duration`、`enable_safety_checker`；**不传 `aspect_ratio` 与 `audio`** |
| 状态查询 | `GET status_url` | `IN_QUEUE` → `queued`；`IN_PROGRESS` → `processing`；`COMPLETED` 再取结果 |
| 结果查询 | `GET response_url` | 读取 `data.video.url`，并从响应头采集 `x-fal-billable-units` 与 `x-fal-request-id` |

提交响应中的 `request_id`、`status_url`、`response_url`、`cancel_url` 必须通过同源校验（与 `FAL_QUEUE_BASE_URL` 同 origin、HTTPS、无凭证）后才保存到 `provider_params.operation`：

```json
{
  "endpointId": "kling/v4.5-preview/text-to-video",
  "modelId": "kling/v4.5-preview",
  "statusUrl": "https://queue.fal.run/kling/v4.5-preview/requests/{request_id}/status",
  "responseUrl": "https://queue.fal.run/kling/v4.5-preview/requests/{request_id}",
  "cancelUrl": "https://queue.fal.run/kling/v4.5-preview/requests/{request_id}/cancel"
}
```

当 `operation.statusUrl` / `operation.responseUrl` 缺失或非法时，按 `operation.modelId` 回退重建 `.../kling/v4.5-preview/requests/{request_id}/status` 与 `.../requests/{request_id}`（与 HappyWan 各自的模型根路径严格隔离）。提交超时 20 秒、禁用重定向、携带 `X-Fal-No-Retry: 1`。故障码与账本行为复用 fal 通道统一映射（`401/403 → INVALID_KEY`、`402 → PROVIDER_BALANCE`、`429/5xx`、`404 → TASK_TIMEOUT`、审核拦截 → `CONTENT_REJECTED`）。

## 结果校验

结果最大 100 MiB，必须为完整 MP4、H.264，且强制要求存在 AAC 音轨（`measured.hasAudio === true`，即 `measured.hasAudio === (params.generateAudio === true)`）。

`validKling45VideoShape` 对 Kling 4.5 Preview 使用「16px 宏块对齐互斥像素区间 + 比例/时长容差」：
- `480p`：长边 `464–960`、短边 `448–672`（覆盖实测 `480×848` 及 `848×480`、`640×480`、`480×480`/`640×640` 等）；
- `1080p`：长边 `1408–2048`、短边 `1040–1536`（覆盖实测 `1888×1072`、`1920×1080`、近方 `1440×1440`、`1664×1248` 等，且与 `480p`/`720p` 互斥）；
- 文生按目标比例相对误差 ≤ 4%；图生按首帧实测比例相对误差 ≤ 5%；时长误差 ≤ 0.5 秒。

## 2026-12-18 官方样片免费预检

使用项目内置 `probeVideo` 对 fal.ai 示例页公开 MP4 运行免费预检（零付费 API 调用）：
- T2V `1080p` `16:9` 5s（`7Zd8FjQHRK2lDth7e0HO8_output.mp4`）：200 直连无重定向，实测 **`1888×1072`**、24fps、`5.042s`、`avc1.4d6032` + `mp4a.40.2`（AAC 44.1kHz 立体声），`hasAudio: true`，通过校验。
- T2V `480p` `9:16` 5s（`k-TSL1JHF2l1vhDsMNACr_output.mp4`）：200 直连无重定向，实测 **`480×848`**、24fps、`5.042s`、`avc1.4d601e` + `mp4a.40.2`（AAC 44.1kHz 立体声），`hasAudio: true`，证实 480p Draft 同样包含原生立体声音轨。
- I2V `1080p` `16:9` 5s（`zVFp7LCC_Af2IU5a42nPO_output.mp4`）：200 直连无重定向，实测 **`1888×1072`**、24fps、`5.042s`、`avc1.4d6032` + `mp4a.40.2`，通过校验。

## 受控真实验收与待验证项

生产开闸前（需单独授权）执行 4 次硬预算上限冒烟（按限时目录价合计 **$2.705**，若恢复标准价合计 **$3.450**）：

| # | 组合 | 估价（限时 / 标准） | 重点核实 |
| --- | --- | ---: | --- |
| 1 | 文生 · `480p` · 5s · `1:1` | $0.245 / $0.330 | `1:1` 480p 真实像素尺寸、原生 AAC 音轨、`x-fal-billable-units`、R2 落盘与预扣/结算账本 |
| 2 | 文生 · `1080p` · 5s · `1:1` | $0.985 / $1.230 | `1:1` 1080p 真实像素尺寸、H.264/AAC、`validKling45VideoShape` 边界、无 302 重定向 |
| 3 | 图生 · `480p` · 10s · `adaptive`（竖图） | $0.490 / $0.660 | R2 签名 URL 拉取（≥ 300px）、不传 `aspect_ratio` 时原图比例保持误差 ≤ 5%、10s 时长误差 ≤ 0.5s |
| 4 | 图生 · `1080p` · 5s · `adaptive`（横图） | $0.985 / $1.230 | 1080p 图生真实像素、首帧一致性、fal 控制台实际扣费与目录价对齐 |

上线前冒烟待核对清单：
1. **2026-12-21 后 fal.ai 价格变动核查**：确认 fal 是否随 Kling 官方首发促销结束从 `$0.049 / $0.197` 调回 `$0.066 / $0.246`；若调价，开闸前同步升级 `pricing` 与 `kling-4-5-preview-video-v2`。
2. **`1:1` / `4:3` / `3:4` 实际输出像素核对**：当前仅公开样片实测了 `16:9`（`1888×1072`）与 `9:16`（`480×848`），其余比例在冒烟后核对是否需进一步收紧 `validKling45VideoShape` 边界。
3. **审核拒单关键词核对**：真实冒烟抓包确认上游审核拦截 `detail` / `error_type` 是否存在 `CONTENT_REJECTED` 正则之外的新关键词（如 `risk`、`prohibited`、`sensitive`）。
4. **Preview → 正式版 endpoint 生命周期**：关注 `kling/v4.5-preview` 后续转正时的 endpoint 变更并映射底层 `model`，保留 `kling-4-5-preview` 目录 ID 兼容历史任务。
5. **维护 Cron 频率与零费用异常验收**：核对 `aigc-video-maintenance-production` 已调整为每分钟触发（防止 fal 1 小时 / 6 分钟大响应结果过期返回 404）；验证 `280×280` 图生输入在预扣前被 `VIDEO_IMAGE_NOT_SUPPORTED` 拦截（0 费用）以及关开关后进行中任务可正常完成结算。

## 参考链接

- Kling 4.5 Preview Text-to-Video：<https://fal.ai/models/kling/v4.5-preview/text-to-video>
- Kling 4.5 Preview Image-to-Video：<https://fal.ai/models/kling/v4.5-preview/image-to-video>
- Kling 4.5 Preview T2V OpenAPI：<https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=kling/v4.5-preview/text-to-video>
- Kling 4.5 Preview I2V OpenAPI：<https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=kling/v4.5-preview/image-to-video>
- fal.ai Queue REST API 文档：<https://fal.ai/docs/api-reference/inference-api/queue/status.md>
