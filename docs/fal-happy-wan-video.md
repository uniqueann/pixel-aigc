# 自由画布 fal.ai HappyWan 视频接入

## 范围与报价

模型厂商为 Alibaba，接入渠道为 fal.ai Queue REST。目录标识 `happy-wan` 与渠道无关，实际调用端点为 `alibaba/happy-wan/text-to-video` 与 `alibaba/happy-wan/image-to-video`，首期使用 Standard 版本。支持文生视频与单图首帧图生视频，每次一条，时长为 5／10 秒；文生比例沿用 1:1、4:3、3:4、16:9、9:16，图生保持原图比例。声音为可选开关（`audioMode: 'optional'`，对应 fal OpenAPI 的 `audio: boolean`，默认关闭）。新草稿仍优先 `minimax-h3`，`happy-wan` 仅作为新增可选模型，不改写既有草稿与历史任务。

| 分辨率 | fal 目录价 | 5 秒 | 10 秒 |
| --- | --- | ---: | ---: |
| 720p（默认） | $0.10 / s | 60 积分 | 120 积分 |
| 1080p | $0.20 / s | 120 积分 | 240 积分 |

价格版本为 `happy-wan-video-v1`。目录估价不等于已核实账单或最终利润；开启生产开关前必须完成受控真实验收并核对 fal 控制台实际计费账单。若上线前需要调整积分档位，仅修改目录报价及对应价格版本测试即可。

视频任务复用 `aigc.image_jobs`、`aigc.image_job_items`、`provider_params.operation`、预扣／结算／退款账本及分钟维护调度 `maintainVideoJobs()`。

## 服务端配置与上线顺序

| 配置 | 作用 |
| --- | --- |
| `VIDEO_GENERATION_ENABLED` | 视频生成总开关，默认关闭 |
| `FAL_VIDEO_ENABLED` | fal 通道开关，默认关闭 |
| `FAL_IMAGE_TO_VIDEO_ENABLED` | fal 图生独立开关，默认关闭；必须同时满足视频总开关和 fal 通道开关 |
| `VIDEO_REPLICATION_ENABLED` | 视频复刻总开关，默认关闭 |
| `FAL_VIDEO_REPLICATION_ENABLED` | HappyWan 复刻开关，默认关闭 |
| `FAL_VIDEO_REPLICATION_PRICING` | HappyWan 复刻报价，JSON 格式的版本和 3×3 积分矩阵 |
| `FAL_KEY` | fal API Key，请求头格式为 `Authorization: Key <FAL_KEY>` |
| `FAL_QUEUE_BASE_URL` | 可选，默认 `https://queue.fal.run`；仅接受无凭证、无查询串的 HTTPS 地址 |
| `VIDEO_CRON_SECRET` | 复用现有分钟维护接口鉴权 |

fal 通道还要求现有数据库与 R2 配置就绪（`AIGC_DATABASE_URL`、`R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET`）。文生需启用视频生成总开关与 fal 通道开关。图生还需启用 fal 图生开关。HappyWan 复刻需同时启用视频生成总开关、fal 通道开关、复刻总开关与 HappyWan 复刻开关，并配置独立报价。关闭生成开关后，存量任务继续查询与转存。

上线顺序：先部署关闭开关的代码，再在受控环境验证参数、存储、恢复与费用；通过验收后才具备生产开放条件。本轮没有数据库结构迁移、新业务表或新任务状态，也不需要新增一套维护调度。

预览验收沿用现有 [视频维护配置](seedance-video-integration.md)，将调度指向预览部署的 `POST /api/internal/video-jobs-maintenance`，使用与该部署一致的独立 `VIDEO_CRON_SECRET` 和 `AIGC_RUNTIME_SCOPE=preview`。在首笔付费生成前核对调度和部署的运行日志。HTTP `202` 表示维护请求已受理，后台推进完成以任务状态和账本记录为准。生产开闸前核对视频维护按分钟触发，给队列结果留出重试时间。

## 视频复刻

- 复刻模型 ID 为 `happy-wan-video-replication`。服务端向 `alibaba/happy-wan/reference-to-video` 提交一张商品参考图和一段参考视频，指定 `audio: false`、`resolution: "720p"` 和用户选择的画幅及时长。生成前校验参考片为 2–15 秒、50 MB 以内的 H.264 MP4，且帧率为 24–60 fps。[fal 复刻 API](https://fal.ai/models/alibaba/happy-wan/reference-to-video/api)
- Preview 报价可配置为 `{"version":"happy-wan-replication-preview-v1","credits":[[120,180,240],[180,240,300],[240,300,360]]}`。行是参考片时长档位，列是成片时长档位。每轴档位为 ≤5 秒、≤10 秒和 ≤15 秒。核对 fal 实际账单后设置生产报价。[fal 复刻定价](https://fal.ai/models/alibaba/happy-wan/reference-to-video)
- 按[复刻验收标准](freecanvas-video-replication-plan.md#验收与开放)使用同一批 12 组素材分别运行 Seedance 和 HappyWan。覆盖 4 秒和 15 秒成片、三种画幅及无音轨输出。记录 fal 请求 ID、实际费用及积分流水，确认至少 9 组通过商品外观与镜头节奏检查，再开放 HappyWan 生产选项。

## 接口合同

`GET /api/video-models` 返回 Seedance、MiniMax H3 与 HappyWan 的能力和报价。生成关闭时仍返回报价；每项的 `available` 与 `unavailableReason` 表示聚合可用性，`availableModes` 表示当前实际开放的方式。前端不能仅使用聚合 `available` 判断图生入口。HappyWan 的 `vendor` 为 `alibaba`，营销与计费文案通过 `VIDEO_VENDOR_LABELS` 展示为 `Alibaba`，不暴露渠道名 `fal`。

`POST /api/tasks` 示例：

```json
{
  "capability": "text_to_video",
  "requestId": "11111111-1111-4111-8111-111111111111",
  "modelProfileId": "happy-wan",
  "priceVersion": "happy-wan-video-v1",
  "params": {
    "mode": "text_to_video",
    "prompt": "白色陶瓷杯置于木桌，镜头缓慢推进，柔和自然光",
    "size": { "width": 1280, "height": 720 },
    "ratio": "16:9",
    "resolution": "720p",
    "durationSeconds": 5,
    "generateAudio": false,
    "count": 1
  }
}
```

`size` 用于既有画布放置与恢复合同，实际模型档位由 `resolution` 指定。服务端重新计算报价并校验模型、生成方式、分辨率与时长；不接受 `768p`、`2k` 或客户端自定义积分。旧价格返回 `VIDEO_PRICE_CHANGED`，不预扣、不请求供应商。原任务仍使用创建时的报价快照，修改目录不改变结算或退款金额。

图生沿用相同任务接口，将 `params.mode` 设为 `image_to_video`、`ratio` 设为 `adaptive`，增加属于当前用户的 `sourceImageKey`。服务端不信任客户端的外部图片 URL；从 R2 读取真实内容，预扣前校验静态 JPEG／PNG／WebP、20 MiB 上限、每边 256–5760 像素、宽高比 0.4–2.5，按 EXIF 方向记录有效宽高。Seedance 继续使用原 300–6000 像素限制。

## fal Queue REST 映射

| 环节 | 请求 | 说明 |
| --- | --- | --- |
| 文生提交 | `POST {FAL_QUEUE_BASE_URL}/alibaba/happy-wan/text-to-video` | 请求体含 `prompt`、`resolution`、`aspect_ratio`、`duration`、`audio`、`enable_safety_checker` |
| 图生提交 | `POST {FAL_QUEUE_BASE_URL}/alibaba/happy-wan/image-to-video` | 首帧字段为 `start_image_url`；`aspect_ratio` 固定 `adaptive` |
| 状态查询 | `GET status_url` | `IN_QUEUE` → `queued`；`IN_PROGRESS` → `processing`；`COMPLETED` 再取结果 |
| 结果查询 | `GET response_url` | 读取 `data.video.url`，并从响应头采集 `x-fal-billable-units` 与 `x-fal-request-id` |

提交响应中的 `request_id`、`status_url`、`response_url`、`cancel_url` 必须通过同源校验（与 `FAL_QUEUE_BASE_URL` 同 origin、HTTPS、无凭证）后才保存到 `provider_params.operation`：

```json
{
  "endpointId": "alibaba/happy-wan/text-to-video",
  "modelId": "alibaba/happy-wan",
  "statusUrl": "https://queue.fal.run/alibaba/happy-wan/requests/{request_id}/status",
  "responseUrl": "https://queue.fal.run/alibaba/happy-wan/requests/{request_id}",
  "cancelUrl": "https://queue.fal.run/alibaba/happy-wan/requests/{request_id}/cancel"
}
```

operation 缺失或非法时，按 fal 规范重建 `.../alibaba/happy-wan/requests/{request_id}/status` 与 `.../requests/{request_id}`。提交超时为 20 秒，请求禁用重定向，并发送 `X-Fal-No-Retry: 1` 禁用 fal 的平台重试。新建请求先落盘提交意图，进程中断后也不会再次创建上游任务。

## 故障与账本行为

| 场景 | 错误码 | `retryable` | `ambiguous` | 账本行为 |
| --- | --- | :---: | :---: | --- |
| `401` / `403`（提交或查询） | `INVALID_KEY` | 否 | 否 | 明确失败，退回预扣 |
| `402` 或余额／额度提示 | `PROVIDER_BALANCE` | 否 | 否 | 明确失败，退回预扣 |
| `429`（提交） | `RATE_LIMIT` | 否 | 否 | 明确未受理，退回预扣 |
| `429`（查询） | `RATE_LIMIT` | 是 | 否 | 保留任务与预扣，稍后继续轮询 |
| `400` / `422` 内容安全（提交或结果） | `CONTENT_REJECTED` | 否 | 否 | 明确失败，退回预扣 |
| `400` / `422` 其他（提交或结果） | `GENERATION_FAILED` | 否 | 否 | 明确失败，退回预扣 |
| `5xx` / 网络超时 / 损坏响应（提交） | `UPSTREAM_UNAVAILABLE` / `BAD_RESPONSE` | 是 | 是 | 保持提交确认中，绝不重发 POST，截止后退款 |
| `5xx` / 网络超时（查询） | `UPSTREAM_UNAVAILABLE` | 是 | 否 | 保留任务与预扣，继续只读查询 |
| `404`（status_url 或 response_url） | `TASK_TIMEOUT` | 否 | 否 | fal 队列记录已过期或不存在，任务失败退款 |

fal 的临时队列结果通常保留 1 小时，结果响应达到 10 KB 时保留 6 分钟。启用请求输入输出存储时，结果按该存储策略保留。维护任务每分钟尝试拉取并转存至私有 R2。查询返回 `404` 时，任务以 `TASK_TIMEOUT` 终止并退款。[fal 结果保留规则](https://fal.ai/docs/api-reference/inference-api/queue/result)

## 结果校验

结果最大 100 MiB，必须为完整 MP4、H.264，存在音轨时为 AAC。沿用既有音轨校验：`measured.hasAudio === (params.generateAudio === true)`。若 HappyWan 在 `audio: false` 时返回静音 AAC 音轨，验收会立即拦截暴露，首期不静默放宽校验。

HappyWan 按总像素面积分配各比例尺寸，因此 `validHappyWanVideoShape` 使用「比例容差 + 档位互斥像素区间」：

- `720p`：长边 900–1408，短边 688–1088。长短边比不超过 1.05 的近方形允许长边低于 900，覆盖 720×720；
- `1080p`：长边 1408–2048，短边 1048–1536。长边正好 1408 且短边达到 1048 时归入这一档；
- 文生按目标比例校验，相对误差不超过 4%；
- 图生按实测原图比例校验，相对误差不超过 5%；
- 时长误差不超过 0.5 秒。

结果 URL 仅允许 HTTPS、无凭证、无重定向；实际建连时拒绝私网 DNS 结果。视频仍保存于私有 R2，签名与保留期沿用原能力。

## 画布与草稿

文生与图生视频面板由 `GET /api/video-models` 数据驱动：模型列表、分辨率单选、5s/10s 报价、可选声音开关、Seedance 人脸提示隐藏与默认优先 `minimax-h3` 均无需硬改组件。用户选中 `happy-wan` 后不会静默切换供应商。

视频档位保存为普通和派生草稿的 `videoResolution`，避免影响图片 `resolution` 偏好；本地快照、项目 JSON、任务恢复与云端草稿校验均保留该字段及声音设置。`VIDEO_RESOLUTIONS` 已扩展为 `720p`、`768p`、`1080p`、`2k`，服务端与前端共用同一枚举，后续扩展不再多处硬编码。

## 受控真实验收

生产开闸前必做，4 次硬预算上限，目录估价合计 **$3.50**。失败或状态不确定的调用也占预算，不自动追加。

| 组合 | 规格 | 估价 | 重点核实 |
| --- | --- | ---: | --- |
| 1 | 文生 · 720p · 5s · 16:9 · `audio=true` | $0.50 | `x-fal-billable-units`、H.264/AAC、尺寸、音轨、R2 落盘与积分结算 |
| 2 | 文生 · 1080p · 5s · 1:1 · `audio=false` | $1.00 | **1:1 实际像素尺寸**（是否为 1440×1440）及 **`audio=false` 是否真正无音轨** |
| 3 | 图生 · 720p · 10s · `adaptive`（竖图）· `audio=true` | $1.00 | R2 签名 URL 拉取、首帧一致性、自适应宽高比误差 ≤5%、10s 时长误差 ≤0.5s |
| 4 | 图生 · 1080p · 5s · `adaptive`（横图）· `audio=false` | $1.00 | 1080p 图生尺寸、无声、fal CDN 下载无 302 重定向拦断 |

### 2026-12-11 预检

- 现有下载器成功读取 4 段 fal 官方样片。1080p 图生样片实测为 1920×1080、10.042 秒、H.264/AAC，通过该档位的尺寸和时长校验。480p 图生样片实测为 854×480，在 720p 与 1080p 两个档位均被拒绝。[图生样片](https://fal.ai/models/alibaba/happy-wan/image-to-video/examples)
- 720p 文生样片实测为 1280×720、45.042 秒、H.264/AAC。现有 MP4 校验按产品时长限制拒绝了该文件。[文生样片](https://fal.ai/models/alibaba/happy-wan/text-to-video/examples)
- 已只读确认共享数据库具备视频任务、结果项、积分账本及维护函数。数据库内匹配的视频调度为 `aigc-video-maintenance-production`，频率为 `*/5 * * * *`。预览调度与生产开闸所需的分钟频率均待确认。
- 四组付费验收仍待执行。公开样片仅覆盖下载、编码、尺寸和时长预检，方形 1080p、无声、自适应首帧、R2 写入和账单留待真实任务核验。

验收记录模板：

| 检查 | 结果与证据边界 |
| --- | --- |
| 任务编号与环境 | 记录 `requestId`、`request_id`、环境与开关状态 |
| 请求映射 | 记录实际端点、`resolution`、`aspect_ratio`、`duration`、`audio`、`start_image_url` 是否存在 |
| 计费单位 | 记录 `x-fal-billable-units`、`x-fal-request-id` 与 fal 控制台账单 |
| 结果文件 | 记录宽高、时长、编码、音轨、文件大小与首帧一致性 |
| R2 与账本 | 记录对象键、保留期、预扣／结算／退款流水 |
| 结论 | 通过 / 失败 / 待补测；任何一项失败都保持入口关闭 |

### 触发重新规划的条件

- `scripts/verify-p0-build.ts` 对视频模型数量或营销文案存在未覆盖的硬编码断言；
- 全量测试出现既有用例对 `VIDEO_MODELS` 长度、`VIDEO_RESOLUTIONS` 枚举或默认模型排序的隐含假设冲突，且涉及产品语义取舍；
- 真实验收发现 HappyWan 在 `audio: false` 下仍附带静音音轨、返回非 H.264/AAC 编码、CDN 下载存在 302 重定向，或实测像素尺寸超出预期区间。

## 参考链接

- HappyWan Text-to-Video：<https://fal.ai/models/alibaba/happy-wan/text-to-video>
- HappyWan Image-to-Video：<https://fal.ai/models/alibaba/happy-wan/image-to-video>
- HappyWan OpenAPI Queue Schema：<https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=alibaba/happy-wan/text-to-video>
- fal.ai Queue REST API 文档：<https://docs.fal.ai/model-apis/model-endpoints/queue>
