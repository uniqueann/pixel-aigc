import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS, syncCreditPrice } from '../../shared/billing.js'
import { SUITE_LIMITS, SUITE_SLOT_KEYS } from '../../shared/ecommerce-suite.js'
import { EMAIL_LANGUAGE_OPTIONS, EMAIL_MODELS } from '../../shared/email-models.js'
import { IMAGE_MODEL_PROFILES, type ImageModelVendor } from '../../shared/image-models.js'
import { MAX_EXPAND_PASSES } from '../../shared/outpaint.js'
import { PLATFORM_SIZE_PRESETS } from '../../shared/platform-sizes.js'
import {
  VIDEO_MODELS,
  VIDEO_REPLICATION_PROFILE,
  VIDEO_RETENTION_MS,
  videoModelCredits,
  videoModelModes,
  videoModelResolutions,
} from '../../shared/video-models.js'
import {
  VIDEO_REFERENCE_MAX_BYTES,
  VIDEO_REFERENCE_RETENTION_MS,
  VIDEO_REPLICATION_RATIOS,
  VIDEO_REPLICATION_SIZES,
} from '../../shared/video-replication.js'
import type { PricingCalculatorPayload } from './calculator.js'

export interface MarketingImageModel {
  id: string
  label: string
  vendor: ImageModelVendor
  vendorLabel: string
  resolutions: Array<'1k' | '2k' | '4k'>
  creditsPerImage: {
    '1k'?: number
    '2k'?: number
    '4k'?: number
  }
  maxRefImages: number
  hasFourKRatioConstraint: boolean
  hintZh: string
  hintEn: string
}

export interface MarketingVideoResolutionPricing {
  resolution: string
  fiveSeconds: number
  tenSeconds: number
}

export interface MarketingVideoCapability {
  id: string
  label: string
  vendorLabel: string
  kind: 'generation' | 'replication'
  modesZh: string
  modesEn: string
  resolutions: string[]
  ratios: readonly string[]
  audioZh: string
  audioEn: string
  pricingSummaryZh: string
  pricingSummaryEn: string
  tiers: MarketingVideoResolutionPricing[]
}

export interface MarketingEmailModel {
  id: string
  label: string
  credits: number
}

export interface MarketingSyncTool {
  id: 'bg-remove' | 'erase' | 'repaint' | 'outpaint-1' | 'outpaint-2'
  nameZh: string
  nameEn: string
  credits: number
  unitZh: string
  unitEn: string
  quotaNoteZh: string
  quotaNoteEn: string
}

const IMAGE_VENDOR_LABELS: Record<ImageModelVendor, string> = {
  openai: 'OpenAI',
  qwen: 'Qwen',
  google: 'Google',
  deepseek: 'DeepSeek',
}

const IMAGE_HINT_EN_MAP: Record<string, string> = {
  '支持 4K': 'Supports 4K',
  '生成更快': 'Faster',
  '最省积分': 'Best value',
  '1K 划算': '1K value',
  '2K 同价': 'Same at 2K',
  '最多 10 张参考图': 'Up to 10 refs',
}

const VIDEO_VENDOR_LABELS: Record<string, string> = {
  bytedance: 'ByteDance Seedance',
  minimax: 'MiniMax',
  alibaba: 'Alibaba',
  kling: 'Kling',
}

function buildImageModels(): MarketingImageModel[] {
  return IMAGE_MODEL_PROFILES.filter(profile => profile.provider !== 'mock').map((profile) => {
    const rawHint = profile.hints?.image_input ?? profile.hints?.text_to_image ?? ''
    const hasFourKConstraint = Boolean(profile.ui.resolutionRatioConstraints?.['4k']?.length)
    const hintZh = hasFourKConstraint ? `${rawHint}（部分比例）` : rawHint
    const hintEnBase = IMAGE_HINT_EN_MAP[rawHint] ?? rawHint
    const hintEn = hasFourKConstraint ? `${hintEnBase} (selected ratios)` : hintEnBase

    return {
      id: profile.id,
      label: profile.label,
      vendor: profile.vendor,
      vendorLabel: IMAGE_VENDOR_LABELS[profile.vendor],
      resolutions: [...profile.ui.resolutions],
      creditsPerImage: { ...profile.pricing.creditsPerImage },
      maxRefImages: profile.ui.maxRefImages,
      hasFourKRatioConstraint: hasFourKConstraint,
      hintZh,
      hintEn,
    }
  })
}

function buildVideoCapabilities(): MarketingVideoCapability[] {
  const generationItems: MarketingVideoCapability[] = VIDEO_MODELS.map((model) => {
    const resolutions = videoModelResolutions(model)
    const modes = videoModelModes(model)
    const supportsI2v = modes.includes('image_to_video')
    const tiers: MarketingVideoResolutionPricing[] = resolutions.map((res) => ({
      resolution: res.toUpperCase(),
      fiveSeconds: videoModelCredits(model, res, 5) ?? 0,
      tenSeconds: videoModelCredits(model, res, 10) ?? 0,
    }))
    const pricePartsZh = tiers.map(t => `${t.resolution}：5 秒 ${t.fiveSeconds} / 10 秒 ${t.tenSeconds} 积分`)
    const pricePartsEn = tiers.map(t => `${t.resolution}: 5s ${t.fiveSeconds} / 10s ${t.tenSeconds} credits`)

    return {
      id: model.id,
      label: model.label,
      vendorLabel: VIDEO_VENDOR_LABELS[model.vendor ?? ''] ?? model.provider,
      kind: 'generation',
      modesZh: supportsI2v ? '文生视频 / 图生视频' : '文生视频',
      modesEn: supportsI2v ? 'Text-to-Video / Image-to-Video' : 'Text-to-Video',
      resolutions: resolutions.map(r => r.toUpperCase()),
      ratios: model.ratios,
      audioZh: model.audioMode === 'native' ? '原生音频' : '可选音频开关',
      audioEn: model.audioMode === 'native' ? 'Native audio' : 'Optional audio toggle',
      pricingSummaryZh: pricePartsZh.join('；'),
      pricingSummaryEn: pricePartsEn.join('; '),
      tiers,
    }
  })

  const replicationItem: MarketingVideoCapability = {
    id: VIDEO_REPLICATION_PROFILE.id,
    label: VIDEO_REPLICATION_PROFILE.label,
    vendorLabel: VIDEO_VENDOR_LABELS[VIDEO_REPLICATION_PROFILE.vendor ?? ''] ?? VIDEO_REPLICATION_PROFILE.provider,
    kind: 'replication',
    modesZh: '视频复刻（2–15 秒参考视频 → 4–15 秒成片）',
    modesEn: 'Video Replication (2–15s reference → 4–15s output)',
    resolutions: [VIDEO_REPLICATION_PROFILE.resolution.toUpperCase()],
    ratios: VIDEO_REPLICATION_RATIOS,
    audioZh: '支持上传参考片与可选首帧图',
    audioEn: 'Reference video + optional source frame',
    pricingSummaryZh: '提交前按参考片与成片时长档位实时报价并预扣，失败自动退还',
    pricingSummaryEn: 'Quoted by reference and output duration tier before submit; auto-refunded on failure',
    tiers: [],
  }

  return [...generationItems, replicationItem]
}

const IMAGE_MODELS = buildImageModels()
const VIDEO_CAPABILITIES = buildVideoCapabilities()

const SYNC_TOOLS: MarketingSyncTool[] = [
  {
    id: 'bg-remove',
    nameZh: '批量智能抠图',
    nameEn: 'Batch Background Removal',
    credits: syncCreditPrice('bg-remove'),
    unitZh: '积分/张（超出免费额度后）',
    unitEn: 'cr / image (after free quota)',
    quotaNoteZh: `上海时间每月 1 日重置前 ${BG_REMOVE_MONTHLY_FREE} 张免费；透明/纯色换底本地 0 积分`,
    quotaNoteEn: `First ${BG_REMOVE_MONTHLY_FREE} free/month (Asia/Shanghai reset); local bg color swap 0 cr`,
  },
  {
    id: 'erase',
    nameZh: '智能消除',
    nameEn: 'Erase',
    credits: syncCreditPrice('erase'),
    unitZh: '积分/次',
    unitEn: 'cr / run',
    quotaNoteZh: '每人每小时 20 次 · 同时最多 2 个同步任务',
    quotaNoteEn: '20 runs/hour · up to 2 concurrent sync tasks',
  },
  {
    id: 'repaint',
    nameZh: '局部重绘',
    nameEn: 'Inpaint',
    credits: syncCreditPrice('repaint'),
    unitZh: '积分/次',
    unitEn: 'cr / run',
    quotaNoteZh: '固定输出与原图同尺寸 1 张 · 失败自动退回',
    quotaNoteEn: 'Single output matching source dimensions · auto-refund on failure',
  },
  {
    id: 'outpaint-1',
    nameZh: '智能扩图（1 轮扩展）',
    nameEn: 'Outpaint (1 pass)',
    credits: syncCreditPrice('outpaint', 1),
    unitZh: '积分/次',
    unitEn: 'cr / run',
    quotaNoteZh: '单轮常规扩展背景与比例适配',
    quotaNoteEn: 'Single-pass background & ratio expansion',
  },
  {
    id: 'outpaint-2',
    nameZh: `智能扩图（${MAX_EXPAND_PASSES} 轮扩展）`,
    nameEn: `Outpaint (${MAX_EXPAND_PASSES} passes)`,
    credits: syncCreditPrice('outpaint', MAX_EXPAND_PASSES),
    unitZh: '积分/次',
    unitEn: 'cr / run',
    quotaNoteZh: '大比例画幅扩展（如竖图扩宽至横幅），提交前明示实际轮次',
    quotaNoteEn: 'Wide aspect expansion across passes; exact pass count shown upfront',
  },
]

export const MARKETING_CATALOG = {
  initialCredits: INITIAL_CREDITS,
  bgRemoveMonthlyFree: BG_REMOVE_MONTHLY_FREE,
  outpaintMaxPasses: MAX_EXPAND_PASSES,
  syncPrices: {
    bgRemove: syncCreditPrice('bg-remove'),
    erase: syncCreditPrice('erase'),
    repaint: syncCreditPrice('repaint'),
    outpaintMin: syncCreditPrice('outpaint', 1),
    outpaintMax: syncCreditPrice('outpaint', MAX_EXPAND_PASSES),
  },
  syncTools: SYNC_TOOLS,
  ecommerceSlots: SUITE_LIMITS.slots,
  ecommerceSlotKeys: SUITE_SLOT_KEYS,
  platformPresets: PLATFORM_SIZE_PRESETS,
  emailLanguageCount: EMAIL_LANGUAGE_OPTIONS.length,
  emailLanguages: EMAIL_LANGUAGE_OPTIONS,
  emailModels: EMAIL_MODELS.map((model): MarketingEmailModel => ({
    id: model.id,
    label: model.label,
    credits: model.credits,
  })),
  imageModels: IMAGE_MODELS,
  videoCapabilities: VIDEO_CAPABILITIES,
  videoGenerationModels: VIDEO_CAPABILITIES.filter(item => item.kind === 'generation'),
  videoReplication: {
    id: VIDEO_REPLICATION_PROFILE.id,
    label: VIDEO_REPLICATION_PROFILE.label,
    resolution: VIDEO_REPLICATION_PROFILE.resolution.toUpperCase(),
    ratios: VIDEO_REPLICATION_RATIOS,
    sizes: VIDEO_REPLICATION_SIZES,
    maxBytesMb: Math.round(VIDEO_REFERENCE_MAX_BYTES / 1_000_000),
    refRetentionDays: Math.round(VIDEO_REFERENCE_RETENTION_MS / 86_400_000),
    outputRetentionDays: Math.round(VIDEO_RETENTION_MS / 86_400_000),
    refTiers: [
      { index: 0, labelZh: '2–5 秒 (≤5s)', labelEn: '2–5s (≤5s)' },
      { index: 1, labelZh: '6–10 秒 (≤10s)', labelEn: '6–10s (≤10s)' },
      { index: 2, labelZh: '11–15 秒 (≤15s)', labelEn: '11–15s (≤15s)' },
    ],
    outTiers: [
      { index: 0, labelZh: '4–5 秒 (≤5s)', labelEn: '4–5s (≤5s)' },
      { index: 1, labelZh: '6–10 秒 (≤10s)', labelEn: '6–10s (≤10s)' },
      { index: 2, labelZh: '11–15 秒 (≤15s)', labelEn: '11–15s (≤15s)' },
    ],
  },
  replicationRatios: VIDEO_REPLICATION_RATIOS,
  localZeroTools: [
    { id: 'watermark', labelZh: '批量加水印（纯本地不上传）', labelEn: 'Batch Watermark (browser-local)' },
    { id: 'aspect-ratio-local', labelZh: '转比例（留白填充 / 智能裁剪）', labelEn: 'Aspect Ratio (Padding Fill / Smart Crop)' },
    { id: 'pipeline-local', labelZh: '流水线（转比例 → 加水印）', labelEn: 'Pipeline (Resize → Watermark)' },
    { id: 'suite-export', labelZh: '电商套图文字排版 / 预检 / ZIP 导出', labelEn: 'E-Commerce Suite Layout / Precheck / ZIP Export' },
  ],
} as const

export function buildPricingCalculatorPayload(locale: 'zh-CN' | 'en' = 'zh-CN'): PricingCalculatorPayload {
  const isZh = locale === 'zh-CN'
  return {
    initialCredits: MARKETING_CATALOG.initialCredits,
    bgRemoveMonthlyFree: MARKETING_CATALOG.bgRemoveMonthlyFree,
    ecommerceSlots: MARKETING_CATALOG.ecommerceSlots,
    imageModels: MARKETING_CATALOG.imageModels.map(m => ({
      id: m.id,
      label: m.label,
      vendorLabel: m.vendorLabel,
      resolutions: [...m.resolutions],
      creditsPerImage: { ...m.creditsPerImage },
    })),
    syncTools: MARKETING_CATALOG.syncTools.map(t => ({
      id: t.id,
      label: isZh ? t.nameZh : t.nameEn,
      creditsPerRun: t.credits,
      ...(t.id === 'bg-remove' ? { monthlyFree: MARKETING_CATALOG.bgRemoveMonthlyFree } : {}),
    })),
    videoModels: MARKETING_CATALOG.videoGenerationModels.map(v => ({
      id: v.id,
      label: v.label,
      resolutions: v.tiers.map(t => ({
        key: t.resolution.toLowerCase(),
        label: t.resolution,
        durations: [
          { seconds: 5 as const, credits: t.fiveSeconds },
          { seconds: 10 as const, credits: t.tenSeconds },
        ],
      })),
    })),
    replication: {
      id: MARKETING_CATALOG.videoReplication.id,
      label: MARKETING_CATALOG.videoReplication.label,
      refTiers: MARKETING_CATALOG.videoReplication.refTiers.map(t => ({
        index: t.index,
        label: isZh ? t.labelZh : t.labelEn,
      })),
      outTiers: MARKETING_CATALOG.videoReplication.outTiers.map(t => ({
        index: t.index,
        label: isZh ? t.labelZh : t.labelEn,
      })),
    },
    emailModels: MARKETING_CATALOG.emailModels.map(m => ({ ...m })),
    localZeroTools: MARKETING_CATALOG.localZeroTools.map(t => ({
      id: t.id,
      label: isZh ? t.labelZh : t.labelEn,
    })),
  }
}
