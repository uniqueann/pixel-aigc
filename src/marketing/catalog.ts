import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS, syncCreditPrice } from '../../shared/billing.js'
import { SUITE_LIMITS } from '../../shared/ecommerce-suite.js'
import { EMAIL_LANGUAGE_OPTIONS, EMAIL_MODELS } from '../../shared/email-models.js'
import { IMAGE_MODEL_PROFILES, type ImageModelVendor } from '../../shared/image-models.js'
import {
  VIDEO_MODELS,
  VIDEO_REPLICATION_PROFILE,
  videoModelCredits,
  videoModelModes,
  videoModelResolutions,
} from '../../shared/video-models.js'
import { VIDEO_REPLICATION_RATIOS } from '../../shared/video-replication.js'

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
}

export interface MarketingEmailModel {
  id: string
  label: string
  credits: number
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
    const pricePartsZh = resolutions.map((res) => {
      const five = videoModelCredits(model, res, 5)
      const ten = videoModelCredits(model, res, 10)
      return `${res.toUpperCase()}：5 秒 ${five} / 10 秒 ${ten} 积分`
    })
    const pricePartsEn = resolutions.map((res) => {
      const five = videoModelCredits(model, res, 5)
      const ten = videoModelCredits(model, res, 10)
      return `${res.toUpperCase()}: 5s ${five} / 10s ${ten} credits`
    })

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
  }

  return [...generationItems, replicationItem]
}

export const MARKETING_CATALOG = {
  initialCredits: INITIAL_CREDITS,
  bgRemoveMonthlyFree: BG_REMOVE_MONTHLY_FREE,
  syncPrices: {
    bgRemove: syncCreditPrice('bg-remove'),
    erase: syncCreditPrice('erase'),
    repaint: syncCreditPrice('repaint'),
    outpaintMin: syncCreditPrice('outpaint', 1),
    outpaintMax: syncCreditPrice('outpaint', 2),
  },
  ecommerceSlots: SUITE_LIMITS.slots,
  emailLanguageCount: EMAIL_LANGUAGE_OPTIONS.length,
  emailModels: EMAIL_MODELS.map((model): MarketingEmailModel => ({
    id: model.id,
    label: model.label,
    credits: model.credits,
  })),
  imageModels: buildImageModels(),
  videoCapabilities: buildVideoCapabilities(),
  replicationRatios: VIDEO_REPLICATION_RATIOS,
} as const
