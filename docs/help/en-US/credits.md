# Credits & Billing Guide

## What Are Credits?

Credits are the usage balance in PixelsAI ([https://aigc.pixelsai.app](https://aigc.pixelsai.app)). Cloud AI generation and editing jobs deduct credits only for successful outputs. Your balance stays visible in the top header — click it anytime to review your credit ledger.

New accounts automatically receive **30 welcome credits** to explore Image Studio, Free Canvas, E-Commerce Suite, and Email Assistant.

## Free Starter Allowances & Zero-Credit Tools

- **Registration Grant**: **30 starter credits** immediately after signup with no recurring monthly or annual subscription.
- **Batch Background Removal**: **20 free cutouts every month** (resets on the 1st of each month in Asia/Shanghai time), then **1 credit per image**. Switching transparent PNG and solid background colors runs locally at 0 extra credits.
- **0-Credit Local Utilities**: Browser-local Watermark, Aspect Ratio (Padding Fill / Smart Crop), Resize → Watermark Pipeline, and E-Commerce Suite layer editing, compliance precheck, and ZIP exports cost **0 credits**.

## Image Model Credit Rates (Image Studio / Free Canvas / E-Commerce Suite)

| Model | Family | Resolutions | Credits / Image (1K / 2K / 4K) | Max Refs |
|---|---|---|---|---|
| GPT Image 2 | OpenAI | 1K / 2K / 4K | 4 / 6 / 14 credits | Up to 16 |
| GPT Image 2.6 | OpenAI | 1K / 2K / 4K | 10 / 18 / 32 credits | Up to 16 |
| Qwen Image 3.0 | Qwen | 1K / 2K | 3 / 3 / — credits | Up to 3 |
| Qwen Image 3.0 Pro | Qwen | 1K / 2K | 4 / 8 / — credits | Up to 3 |
| Qwen Image 2.1 Pro | Qwen | 1K / 2K | 4 / 4 / — credits | Up to 10 |
| Nano Banana 2.1 | Google | 1K / 2K / 4K | 4 / 6 / 14 credits | Up to 14 |
| Nano Banana 3 | Google | 1K / 2K / 4K | 4 / 6 / 14 credits | Up to 14 |

> Note: GPT Image 2 4K supports `16:9`, `9:16`, `2:1`, `1:2`, `21:9`, and `9:21`; other ratios automatically generate and settle at 2K (6 credits).

## Sync Tools, Video & Email Rates

- **Image Studio Sync Tools**: Erase **5 credits/run**; Inpaint **5 credits/run**; Outpaint **5 credits** (1 pass) or **10 credits** (2 passes).
- **Video Generation (Free Canvas)**:
  - **Seedance 2.0 fast** (Text/Image-to-Video, 720p, optional audio toggle): 5s **50 credits**, 10s **100 credits**.
  - **MiniMax H3** (Text/Image-to-Video, native audio): 768p 5s **50 credits** / 10s **100 credits**; 2K 5s **80 credits** / 10s **160 credits**.
  - **HappyWan** (Text/Image-to-Video, optional audio): 720p 5s **60 credits** / 10s **120 credits**; 1080p 5s **120 credits** / 10s **240 credits**.
  - **Kling 4.5 Preview** (Text/Image-to-Video, native audio): 480p 5s **30 credits** / 10s **60 credits**; 1080p 5s **120 credits** / 10s **240 credits**.
- **Video Replication (Free Canvas)** defaults to **Seedance 2.0 Fast** (720p silent). When enabled in your environment, you can switch to **HappyWan** (720p silent, 24–60 fps reference) or **Kling 4.0 Flash** (720p native audio generating fresh audio rather than keeping original reference sound; 3–15s, 700–4553 px per side, 23.9–60 fps reference). Each model has its own pricing for the reference and output durations (`≤5s` / `≤10s` / `≤15s` per clip). The form shows the selected model’s quote before submission and reserves credits when you submit.
- **Email Assistant**: DeepSeek Flash **1 credit/message**; DeepSeek V4 Pro **3 credits/message**; Gemini 3.8 Flash **3 credits/message**.

Try our interactive credit estimator on the [Pricing & Credit Calculator](/en/pricing) page.

## Reserve & Automatic Settlement

1. Credits are **reserved based on requested output count** at submission time.
2. When the job finishes, **only successful outputs are settled**, and any unused slots are automatically returned.
3. Failed or timed-out jobs **refund credits automatically** — no manual support ticket required.

In short: if no result is produced, you are never charged.

## Credit Packs & Refund Policy

- In-app credit packs (**Starter Pack** 100 credits, **Standard Pack** 320 credits, and **Studio Pack** 1,150 credits) are available inside the workbench. Purchased credits never expire; welcome/bonus credits are not redeemable for cash.
- Cash refunds require manual review, apply only to unused purchased credits, and return via the original payment method.
- Automatic credits returned from failed jobs go directly back to your credit balance without requiring a refund request.

## Checking Credit History

Click **Credits** in the header → **Credit History** to inspect every top-up, bonus, deduction, and refund record. Check here first if you have any billing question.

## Rate Limits

To keep services responsive, usage rate limits apply to certain tools: Erase / Inpaint / Outpaint allow up to 20 requests/hour and 2 concurrent jobs per user; Background Removal / Smart Selection allow up to 60 requests/hour and 3 concurrent jobs per user. When rate-limited, wait briefly as instructed — no credits are deducted.
