# Google Nano Banana 3（Vercel AI Gateway）

更新时间：2026-12-17。

在 Nano Banana 2.1（`gemini-nano-banana-2.1`）之外，新增可选模型「Nano Banana 3」。目录 id 是 `gemini-nano-banana-3`，不带渠道；上游模型名是 `google/gemini-nano-banana-3`（Vercel AI Gateway 于 2026-12-08 上线，底层有 `google` / `vertex` 两个 provider，131K 上下文、最大输出 65K tokens）。默认模型仍是 `dragoncode:gpt-image-2`，`defaultFor` 不变。

这个模型只走 Vercel AI Gateway，不走 OpenRouter，也不跟随 Nano Banana 2.1 的 `AI_GATEWAY_IMAGE_ENABLED` 或 GPT Image 2.6 的 `AI_GATEWAY_GPT_IMAGE_ENABLED`。只有在 `AI_GATEWAY_NANO_BANANA_3_ENABLED=true`（精确匹配）且 Gateway 凭证（`AI_GATEWAY_API_KEY` 或 Vercel OIDC）就绪时，才出现在 `GET /api/image-models`。目录里 `enabled` 保持 `false`，积分说明和本地 Mock 因此不会在开关关闭时露出它。

支持文生图（`text_to_image`）、智能编辑（`image_edit`）与裂变（`variation`），支持 `1K` / `2K` / `4K` 分辨率、与 2.1 一致的 15 种画幅比例（`1:1`、`3:2`、`2:3`、`3:4`、`4:3`、`4:5`、`5:4`、`1:4`、`4:1`、`1:8`、`8:1`、`9:16`、`16:9`、`21:9`、`9:21`）、`maxCount: 4` 与最多 14 张参考图（`maxRefImages: 14`）。`aigc.image_jobs.provider` 仍是没有检查约束的 `text`，新任务写成 `ai-gateway`，`vendor` 为 `google`，不需要数据库迁移。

## 请求格式与依据

`POST https://ai-gateway.vercel.sh/v1/chat/completions`，`Authorization: Bearer <token>`。

- `model`：`google/gemini-nano-banana-3`
- `modalities`：`["text","image"]`（[Chat Completions 图片生成](https://vercel.com/docs/ai-gateway/sdks-and-apis/openai-chat-completions/image-generation)）
- `stream`：`false`
- 参考图沿用 `messages[0].content` 中的 `{ type: "image_url", image_url: { url } }`。
- 宽高比与分辨率配置与 Nano Banana 2.1 分开构造（独立封装在 `server/image-providers/ai-gateway/mapping.ts` 的 `buildNanoBanana3ChatBody`），不改动 2.1 的请求体。依据 Vercel 2026-12-08 Nano Banana 3 changelog 与 `@ai-sdk/google` / `@ai-sdk/google-vertex` 文档，Google 侧通过 `providerOptions.google.responseFormat` 的 `image` 项传入 `aspectRatio` 与 `imageSize`，同时保留 `providerOptions.vertex.imageConfig` 以兼容 Vertex provider 路由：

```json
{
  "providerOptions": {
    "google": {
      "responseFormat": [
        { "type": "image", "aspectRatio": "1:1", "imageSize": "1K" }
      ]
    },
    "vertex": {
      "imageConfig": { "aspectRatio": "1:1", "imageSize": "1K" }
    }
  }
}
```

> 注意：Vercel AI Gateway 的 Chat Completions REST 接口对 `google/gemini-nano-banana-3` 的 `providerOptions.google.responseFormat` 与 `vertex.imageConfig` 透传尚未做过真实线上请求验证。上线前必须用真实 Gateway Key 做一次 1K 冒烟，确认返回 200 与实际输出尺寸；如需调整字段名或结构，只需修改 `buildNanoBanana3ChatBody`。

图片仍从 `choices[0].message.images[].image_url.url`（兼容 `message.content` / `inline_data`）解析并写入 `temporary/ai-gateway-results/` 临时对象。

## 成本与积分

Vercel AI Gateway 模型目录（2026-12-08）对 `google/gemini-nano-banana-3` 的标价与 2.1 相同：输入 `$1.5/M`、文本+思考输出 `$7.5/M`、图像输出 `$30/M`；单张目录价为 1K `$0.0336`、2K `$0.0504`、4K `$0.113`。

- 用户积分单价先与 Nano Banana 2.1 保持一致：`1K 4` / `2K 6` / `4K 14` 积分/张。
- 目录 `vendorCost`（`vendorCurrency: "USD"`）暂沿用 2.1 的估算值：1K `0.039359`、2K `0.059038`、4K `0.137755`。由于 Nano Banana 3 默认思考级别为 `high`（`thinkingLevel` 默认 `high`），含思考 token 的真实 `usage.cost` 可能略高于 2.1；上游返回 `usage.cost` 时原样记入 `provider_params.vendor`，未返回时由 `applyCatalogVendorCost` 按上表估算。

## 本期未纳入的能力

- 透明背景输出（`background: 'transparent'`）。
- 思考级别切换（`thinkingLevel`: `'minimal' | 'medium' | 'high'`，当前不传该字段，维持上游默认 `high`）。
- 8K 放大（`imageSize: '8K'` / `task: 'UPSCALE'`）与分层 SVG 输出（`SVG_LAYERING`）。

## 错误与退款

与 Nano Banana 2.1 / GPT Image 2.6 的 Gateway 适配器一致：402 映射为 `INSUFFICIENT_BALANCE`，403 的服务条款、`customer_verification_required` 及非免费层 `no_providers_available` 映射为 `PROVIDER_FORBIDDEN`，免费层 `no_providers_available` 映射为 `INSUFFICIENT_BALANCE`，审核拒绝映射为 `CONTENT_REJECTED`。非 2xx 日志脱敏 Bearer、API Key 与 OIDC 令牌。失败走现有任务终态，预扣积分全额退回。付费请求不自动重试。

## 环境变量

凭证、基址和超时与 Nano Banana 2.1 / GPT Image 2.6 共用，开关独立。

| 变量 | 默认 | 说明 |
|---|---|---|
| `AI_GATEWAY_NANO_BANANA_3_ENABLED` | 关闭 | 只有精确的 `true` 且凭证就绪时才列出并调用 Nano Banana 3 |
| `AI_GATEWAY_API_KEY` | | 优先使用。不要用 `VITE_` 前缀 |
| `VERCEL_OIDC_TOKEN` | Vercel 注入 | 没有 API Key 时，通过 `@vercel/oidc` 读取；`VERCEL=1` 也视为可走 OIDC |
| `AI_GATEWAY_BASE_URL` | `https://ai-gateway.vercel.sh/v1` | 只认 https |
| `AI_GATEWAY_IMAGE_REQUEST_TIMEOUT_MS` | `70000` | 单次请求超时，限制 5000–110000 |
| `AI_GATEWAY_IMAGE_TASK_TIMEOUT_MS` | `300000` | 任务截止。超时退款 |
| `AI_GATEWAY_IMAGE_POLL_INTERVAL_MS` | `2000` | 收结果的轮询间隔，最小 1000 |
| `AI_GATEWAY_IMAGE_INITIAL_POLL_DELAY_MS` | `130000` | 长于函数上限，避免并发生成时再打一单 |
| `AI_GATEWAY_IMAGE_MAX_PARALLEL` | `4` | 扇出并发，限制 1–4 |

## 上线顺序与上线前待验证项

1. 部署本改动。没有数据库迁移。
2. 确认已有 `AI_GATEWAY_API_KEY` 或 Vercel OIDC，再在预览/目标环境设置 `AI_GATEWAY_NANO_BANANA_3_ENABLED=true`。不要为此去改 `AI_GATEWAY_IMAGE_ENABLED` 或 `AI_GATEWAY_GPT_IMAGE_ENABLED`。
3. 登录后检查 `GET /api/image-models?operation=text_to_image`（`image_edit`、`variation` 同理）：应出现 `gemini-nano-banana-3`，展示名「Nano Banana 3」，积分 `4 / 6 / 14`，响应里不含 `vendorCost`。默认模型仍是 `dragoncode:gpt-image-2`。
4. **上线前必做 1K 真实冒烟**（严禁在 CI/本地自动化里发起真实付费请求）：用真实 Gateway Key 发起一张 `1:1` / `1K` 生图，核对 `/v1/chat/completions` 请求体中的 `providerOptions.google.responseFormat` 与 `vertex.imageConfig` 是否被上游正常识别并返回约 `1024x1024` 图片，记录任务上的 `provider: "ai-gateway"` 与真实 `provider_params.vendor.cost`（因默认 `thinkingLevel: high`，需对照估算值 `0.039359` 决定是否微调 `vendorCost` 或积分）。
5. **待验证矩阵**：再抽测 `2K`、`4K`、非正方形比例（如 `16:9` / `9:16` / `21:9`）的输出尺寸，以及多图编辑/融合场景下的参考图上限（14 张）是否与 Gateway 上游一致。
6. **回归检查**：确认失败任务全额退还预扣积分，日志 `ai-gateway-image-submit` 不泄露密钥或 base64，且现有 Nano Banana 2.1 与 GPT Image 2.6 不受影响。
