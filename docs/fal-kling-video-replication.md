# 自由画布 fal.ai Kling 4.0 Flash 视频复刻接入

## 范围与报价

模型厂商为 Kling，接入渠道为 fal.ai Queue REST。目录标识 `kling-4-0-flash-video-replication` 与渠道无关，展示名为 `Kling 4.0 Flash`（面向用户的界面、帮助文档与营销文案不得暴露渠道名 `fal`），底层端点为 `kling/v4/flash/reference-to-video`（published 2026-11-04）。

> 说明：Kling 4.5 Preview 在 fal.ai 上无 `reference-to-video` 端点，因此 Kling 视频复刻选用 Kling 4.0 Flash Reference to Video 路线。

- 分辨率：固定 `720p`
- 参考视频：3–15 秒、50 MB 以内 H.264 MP4、每边 700–4553 像素、宽高比 0.4–2.5、23.9–60.05 fps
- 输出成片：4–15 秒整数、`9:16` / `16:9` / `1:1`
- 音频合同：**原生有声**（`audioMode: 'native'`、`supportsAudio: true`）。提交固定传 `keep_audio: false`，不保留参考片原声，而是由模型生成自然匹配画面的新音频；前端不提供声音开关。
- 排序与默认：追加到 `VIDEO_REPLICATION_MODELS` 末尾（`Seedance 2.0 Fast` → `HappyWan` → `Kling 4.0 Flash`）；默认复刻模型仍为 `Seedance 2.0 Fast`，不改写既有草稿与历史任务。

### 积分定价（方案 A · 3×3 矩阵）

fal.ai 带视频参考目录价：**$0.063 / 计费秒**，计费秒 = 输出时长 + max(输入时长, 输出时长)。无视频参考价为 $0.094/s。

行 = 参考片时长档位（≤5 / ≤10 / ≤15 秒）；列 = 成片时长档位（≤5 / ≤10 / ≤15 秒）：

| 参考片 \ 成片 | ≤5 秒（积分 / 最坏成本） | ≤10 秒（积分 / 最坏成本） | ≤15 秒（积分 / 最坏成本） |
| --- | ---: | ---: | ---: |
| ≤5 秒 | 80 积分（10s · $0.630） | 160 积分（20s · $1.260） | 240 积分（30s · $1.890） |
| ≤10 秒 | 120 积分（15s · $0.945） | 160 积分（20s · $1.260） | 240 积分（30s · $1.890） |
| ≤15 秒 | 160 积分（20s · $1.260） | 200 积分（25s · $1.575） | 240 积分（30s · $1.890） |

每 1 积分对应最坏 fal 目录成本均为 `$0.007875`（线性 `8 积分 / $0.063`）。配置示例：

```json
{"version":"kling-4-0-flash-replication-v1","credits":[[80,160,240],[120,160,240],[160,200,240]]}
```

运行时由 `server/video-jobs/replication-pricing.ts` 生成 `kling-4-0-flash-video-replication:<version>:<12hex>` 作为 `priceVersion`。目录估价不等于已核实账单，正式开闸前必须完成受控付费冒烟并核对 fal 控制台实际计费与各积分包毛利。

## 服务端配置与上线顺序

| 配置 | 作用 |
| --- | --- |
| `VIDEO_GENERATION_ENABLED` | 视频生成总开关，默认关闭 |
| `FAL_VIDEO_ENABLED` | fal 通道开关，默认关闭 |
| `VIDEO_REPLICATION_ENABLED` | 视频复刻总开关，默认关闭 |
| `FAL_KLING_VIDEO_REPLICATION_ENABLED` | Kling 4.0 Flash 视频复刻独立开关，默认关闭 |
| `FAL_KLING_VIDEO_REPLICATION_PRICING` | Kling 4.0 Flash 复刻报价 JSON（缺失或非法时模型不出现、入口关闭） |
| `FAL_KEY` | fal API Key，请求头 `Authorization: Key <FAL_KEY>` |
| `FAL_QUEUE_BASE_URL` | 可选，默认 `https://queue.fal.run`；仅接受无凭证、无查询串的 HTTPS 地址 |
| `VIDEO_CRON_SECRET` | 复用现有分钟维护接口鉴权 |

复用公共数据库与 R2 配置（`AIGC_DATABASE_URL`、`R2_ACCOUNT_ID`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET`）。与 HappyWan 的 `FAL_VIDEO_REPLICATION_ENABLED` / `FAL_IMAGE_TO_VIDEO_ENABLED` 及 Kling 4.5 的 `FAL_KLING_VIDEO_ENABLED` / `FAL_KLING_IMAGE_TO_VIDEO_ENABLED` **双向隔离**。关闭开关后，已提交的存量任务仍会继续轮询、转存与结算，无需数据库迁移。

上线顺序：
1. 默认关闸部署（`FAL_KLING_VIDEO_REPLICATION_ENABLED=false`、`FAL_KLING_VIDEO_REPLICATION_PRICING=`），确认 `/api/video-models` 不出现 `kling-4-0-flash-video-replication`，不影响 Seedance / HappyWan / Kling 4.5 Preview。
2. 在 Preview 环境零付费联调：配置 `FAL_KLING_VIDEO_REPLICATION_PRICING` 核对报价展示、Kling 参考片提示、原生有声规格说明（`720p · 原生有声 · 每次生成 1 条`）、不合规参考片禁用生成与 `VIDEO_REFERENCE_KLING_UNSUPPORTED` 错误提示，并确认 `POST /api/internal/video-jobs-maintenance` 定时任务频率。
3. 取得单独授权后执行受控付费冒烟并核对账单与实际像素。
4. 灰度开闸并按现有复刻标准完成 12 组素材对比后再扩大开放。

## 接口合同与 fal Queue REST 映射

| 环节 | 请求 | 说明 |
| --- | --- | --- |
| 提交 | `POST {FAL_QUEUE_BASE_URL}/kling/v4/flash/reference-to-video` | 携带 `X-Fal-No-Retry: 1`，超时 20 秒，禁用重定向 |
| 状态查询 | `GET status_url` | 缺失或非法时回退 `{FAL_QUEUE_BASE_URL}/kling/v4/flash/reference-to-video/requests/{request_id}/status` |
| 结果查询 | `GET response_url` | 读取 `data.video.url`，并从响应头采集 `x-fal-billable-units` 与 `x-fal-request-id` |

提交 JSON 请求体严格限定为：

```json
{
  "prompt": "...",
  "video_urls": ["https://..."],
  "image_urls": ["https://..."],
  "aspect_ratio": "16:9",
  "resolution": "720p",
  "duration": 5,
  "keep_audio": false
}
```

- 严禁传 `audio`、`generate_audio`、`enable_safety_checker`、`generate_safety_checker`、`elements`、`start_image_url`（将商品图放入 `start_image_url` 会改变首帧构图）。
- Prompt 引用格式使用 `@Image1` 与 `@Video1`，要求声音自然匹配画面、不复刻参考片配音/音乐/品牌音频（Seedance 与 HappyWan 原有 prompt 模板和“输出无声”保持不变）。
- `createVideoTaskSchema` 按模型区分复刻音频合同：`Kling 4.0 Flash` 仅接受 `generateAudio: true`，`Seedance 2.0 Fast` 与 `HappyWan` 仍仅接受 `generateAudio: false`。
- 故障与账本映射复用 fal 通道统一实现（`401/403 → INVALID_KEY`、`402 → PROVIDER_BALANCE`、`429/5xx`、`404 → TASK_TIMEOUT`、审核拦截 → `CONTENT_REJECTED`）；`provider_params.operation` 与 `provider_params.model` 复用 `aigc.image_jobs`。

## 参考片门槛与成片校验

- 参考片门槛（`isKlingV4ReferenceSupported`）：
  - 时长 `3–15s`
  - 每边 `700–4553px`
  - 宽高比 `0.4–2.5`
  - 帧率 `23.9–60.05 fps`（不复用 HappyWan 的 `24–60 fps` 规则）
  - 不满足返回 `400 VIDEO_REFERENCE_KLING_UNSUPPORTED`，不预扣、不请求供应商。
  - **设计取舍**：`/api/video-references/inspect` 预览接口不主动下载完整参考视频（避免触发 50 MB 下载）；前端会立即拦截尺寸、比例、时长及已知帧率不符合的素材，若旧素材缺失 `frameRate` 元数据，则在提交任务时由服务端 `resolveVideoReference` 按原大小限制补测帧率。
- 成片校验：
  - `validKlingV4FlashReplicationVideoShape`：仅允许 `mode === 'video_replication'` 与 `resolution === '720p'`；短边 `700–960px`、长边 `720–1408px`、长短边比 `≤ 2.0`（排除 480p 与 1080p）。
  - 复用 `service.ts` 既有 `invalidReplica`（比例相对误差 ≤3%、时长误差 ≤0.25s、短边 ≥700px）。
  - 复用既有音轨与编码校验：H.264 视频，且因 `generateAudio === true`，成片必须包含 AAC 音轨（`mp4a.40.`）；缺失音轨按 `VIDEO_RESULT_INVALID` 拒绝并全额退款。

## 2026-12-19 官方样片预检

- 官方公开示例输出实测：`1280×720`、`12.04s`、`24fps`、H.264 Main + AAC LC stereo 44.1kHz（带音轨），符合 `validKlingV4FlashReplicationVideoShape` 与 `probeVideo` 校验规则。
- 官方未提供带视频参考的 `9:16` / `1:1` 样片，竖屏与方形的实际输出像素待受控付费冒烟确认。

## 受控付费冒烟清单（需单独授权，本次未执行）

硬预算上限 **$4.725**（前 3 组合计 **$3.465**；失败或状态不确定的调用同样占预算，不自动追加）：

| # | 组合 | 计费秒 / 目录估价 | 预期积分 | 重点核实 |
| --- | --- | ---: | ---: | --- |
| 1 | `16:9` · 参考 5s → 成片 5s | 10s / $0.630 | 80 | 实际像素 `1280×720`、H.264 + AAC、时长 5±0.25s、`keep_audio:false` 生成新音频而非原声、`x-fal-billable-units`、R2 与账本 |
| 2 | `9:16` · 参考 10s → 成片 5s | 15s / $0.945 | 120 | 竖屏实际像素、短边 ≥700、比例误差 ≤3%、音轨、账本 120 积分 |
| 3 | `1:1` · 参考 15s → 成片 15s | 30s / $1.890 | 240 | 方形实际像素、15s 时长误差 ≤0.25s、音轨、账单符合 `$0.063 × (输出 + max(输入, 输出))` |
| 4（可选） | `16:9` · 参考 3s → 成片 10s | 20s / $1.260 | 160 | 3s 短参考片边界、10s 成片、商品保真 |

## 风险与上线前待验证项

1. **9:16 / 1:1 实际输出像素**：官方仅提供 16:9 无视频参考样片，冒烟后需根据实测像素确认是否收紧 `validKlingV4FlashReplicationVideoShape`。
2. **音频合同变化**：Kling 4.0 Flash 复刻固定为原生有声（`keep_audio: false` 生成新音频），若产品后续要求复刻必须无声，需评估静音后处理或替代端点。
3. **参考片门槛拒绝低清旧素材**：3–15s、700–4553px、23.9–60.05fps 会拦截 480p 生成视频与 640×480 旧参考片，已在 UI 与服务端给出明确提示。
4. **Prompt 效果与 12 组对比**：确认 `@Image1` / `@Video1` 引用效果；按 [复刻验收标准](freecanvas-video-replication-plan.md#验收与开放) 使用 12 组素材与 Seedance / HappyWan 对比，至少 9 组通过商品外观与镜头节奏检查后再扩大开放。
5. **维护 Cron 与账单核对**：核对视频维护 Cron 触发频率、上游审核拒单关键词以及 fal 实扣账单与 `$0.063/s` 目录价是否一致。

## 参考链接

- Kling 4.0 Flash Reference to Video：<https://fal.ai/models/kling/v4/flash/reference-to-video>
- Kling 4.0 Flash Reference to Video OpenAPI：<https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=kling/v4/flash/reference-to-video>
- fal.ai Queue REST API 文档：<https://docs.fal.ai/model-apis/model-endpoints/queue>
