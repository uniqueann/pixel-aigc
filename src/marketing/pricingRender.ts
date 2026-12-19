import { computePricingEstimate } from './calculator.js'
import { buildPricingCalculatorPayload, MARKETING_CATALOG } from './catalog.js'
import type { MarketingLocale } from './copy.js'
import {
  arrowRightSvg,
  CANONICAL_ORIGIN,
  checkCircleSvg,
  chevronDownSvg,
  escapeHtml,
  escapeJsonLd,
  renderSeoHead,
  renderSiteFooter,
  renderSiteHeader,
  type RenderAssetTags,
} from './layout.js'

interface PricingFaqItem {
  question: string
  answer: string
}

interface PricingLocaleCopy {
  htmlLang: 'zh-CN' | 'en'
  seo: {
    title: string
    description: string
    canonicalUrl: string
    ogImageAlt: string
  }
  hero: {
    eyebrow: string
    title: string
    lead: string
    ctaGuest: string
    ctaAuthed: string
    helpLinkLabel: string
    jumps: Array<{ label: string; href: string }>
  }
  freeSection: {
    title: string
    lead: string
    cards: Array<{ badge: string; title: string; detail: string }>
  }
  calculatorSection: {
    title: string
    lead: string
    categories: Array<{ id: 'image' | 'sync' | 'video' | 'replication' | 'ecommerce' | 'email' | 'local'; label: string }>
    itemLabel: string
    optionALabel: string
    optionBLabel: string
    quantityLabel: string
    resultHeading: string
    creditsSuffix: string
    liveQuoteLabel: string
    ctaGuest: string
    ctaAuthed: string
  }
  imageSection: {
    title: string
    lead: string
    cols: {
      model: string
      vendor: string
      resolutions: string
      credits: string
      maxRefs: string
      status: string
    }
    staticStatus: string
    unit: string
    footnote: string
  }
  syncSection: {
    title: string
    lead: string
    cols: {
      tool: string
      credits: string
      notes: string
    }
    zeroHeading: string
    zeroItems: Array<{ name: string; detail: string }>
  }
  videoSection: {
    title: string
    lead: string
    genHeading: string
    genCols: {
      model: string
      modes: string
      resolutions: string
      fiveSec: string
      tenSec: string
      audio: string
    }
    repHeading: string
    repLead: string
    repSpecs: string[]
    repCorner: string
    repPendingText: string
    repFoot: string
  }
  suiteEmailSection: {
    title: string
    lead: string
    suiteTitle: string
    suiteItems: string[]
    emailTitle: string
    emailCols: { model: string; credits: string; recommended: string }
    emailRecs: Record<string, string>
  }
  faqSection: {
    title: string
    items: PricingFaqItem[]
  }
  bottomCta: {
    title: string
    lead: string
    primaryGuest: string
    primaryAuthed: string
    secondaryHelp: string
  }
}

const PRICING_COPY: Record<MarketingLocale, PricingLocaleCopy> = {
  'zh-CN': {
    htmlLang: 'zh-CN',
    seo: {
      title: '透明计费与积分表 · AIGC 工作台 · PixelsAI',
      description: `查看 PixelsAI（AIGC 工作台）完整透明的积分单价与免费额度：注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，批量抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费（上海时间重置），${MARKETING_CATALOG.imageModels.length} 款图像模型、Seedance 2.0 fast / MiniMax H3 / HappyWan / Kling 4.5 Preview 视频与 3×3 视频复刻档位、外贸邮件 3 模型单价与交互式积分试算器。`,
      canonicalUrl: `${CANONICAL_ORIGIN}/pricing`,
      ogImageAlt: 'AIGC 工作台 · PixelsAI 透明计费与积分表',
    },
    hero: {
      eyebrow: 'TRANSPARENT CREDITS · 单一数据源实时同步',
      title: '透明计费与交互式积分表',
      lead: '按实际成功生成扣除积分，无月费或年费订阅绑定。所有生图、修图、视频与外贸邮件单价均同步自工作台模型目录，提交前即刻明示所需积分。',
      ctaGuest: `注册领 ${MARKETING_CATALOG.initialCredits} 积分`,
      ctaAuthed: '进入工作台使用',
      helpLinkLabel: '查看计费帮助文档',
      jumps: [
        { label: '免费额度与 0 积分工具', href: '#free' },
        { label: '交互式积分试算', href: '#calculator' },
        { label: '图像模型单价', href: '#image-models' },
        { label: '同步工具与本地 0 积分', href: '#sync-tools' },
        { label: '视频生成与复刻矩阵', href: '#video-models' },
        { label: '电商套图与邮件', href: '#suite-email' },
      ],
    },
    freeSection: {
      title: '免费起步权益与 0 积分保障',
      lead: '先用免费额度与本地工具完成日常修图和上架排版，仅在云端 AI 成功出图或成片时消耗积分。',
      cards: [
        {
          badge: `${MARKETING_CATALOG.initialCredits} 积分`,
          title: '新账号注册即赠 30 积分',
          detail: '完成邮箱或 Google 注册登录即可使用图片工作站、自由画布、电商套图与外贸邮件助手，无需绑定支付卡。',
        },
        {
          badge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} 张 / 月`,
          title: '智能抠图每月前 20 张免费',
          detail: `按上海时间（Asia/Shanghai）每月 1 日自动重置 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费额度，超出后仅 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张；切换透明或纯色底 0 积分。`,
        },
        {
          badge: '0 积分',
          title: '纯本地处理与套图排版 0 积分',
          detail: '批量加水印、留白填充/智能裁剪转比例、流水线串联，以及电商套图图层微调、Amazon 预检与 ZIP 导出均不扣积分。',
        },
        {
          badge: '100% 退回',
          title: '失败或超时自动全额退还',
          detail: '提交时先按请求量预扣，最终只按实际成功返回数量结算；上游失败或超时自动退回余额，流水明细随时可查。',
        },
      ],
    },
    calculatorSection: {
      title: '交互式积分试算器',
      lead: '选择任务类型、模型、分辨率或时长以及数量，立即估算本次消耗与注册赠送 30 积分的可运行次数。',
      categories: [
        { id: 'image', label: '图像生成/编辑' },
        { id: 'sync', label: '同步修图/抠图' },
        { id: 'video', label: '视频生成' },
        { id: 'replication', label: '视频复刻 (3×3)' },
        { id: 'ecommerce', label: '电商套图' },
        { id: 'email', label: '邮件助手' },
        { id: 'local', label: '本地 0 积分工具' },
      ],
      itemLabel: '模型 / 工具',
      optionALabel: '分辨率 / 参考时长',
      optionBLabel: '视频时长 / 成片时长',
      quantityLabel: '数量 / 次数',
      resultHeading: '预估积分消耗',
      creditsSuffix: '积分',
      liveQuoteLabel: '按档位实时报价',
      ctaGuest: '免费注册并开始',
      ctaAuthed: '进入工作台运行',
    },
    imageSection: {
      title: `图像生成与编辑模型单价（${MARKETING_CATALOG.imageModels.length} 款）`,
      lead: '覆盖图片工作站（智能编辑、重新打光、裂变、融合、精修）、自由画布文生图与电商套图槽位出图。',
      cols: {
        model: '模型名称',
        vendor: '模型系列',
        resolutions: '支持分辨率',
        credits: '单张积分（1K / 2K / 4K）',
        maxRefs: '参考图上限',
        status: '目录状态',
      },
      staticStatus: '标准目录单价',
      unit: '积分/张',
      footnote: '注：GPT Image 2 的 4K 档位仅支持 16:9、9:16、2:1、1:2、21:9、9:21，其余画幅自动降档按 2K（6 积分）生成与结算。',
    },
    syncSection: {
      title: '同步精修、抠图与纯本地 0 积分能力',
      lead: '图片工作站同步工具与工具箱批处理清晰区分云端 AI 计费与纯浏览器本地零积分处理。',
      cols: {
        tool: '工具 / 档位',
        credits: '单次积分',
        notes: '计费与频控说明',
      },
      zeroHeading: '以下高频能力永久 0 积分（不上传图片或本地完成合成）',
      zeroItems: [
        { name: '批量加水印（/toolbox/watermark）', detail: '文字与透明 Logo 单点/平铺水印，全程浏览器画布渲染，0 积分。' },
        { name: '转比例（留白填充 / 智能裁剪）', detail: '支持 Amazon、Temu、Shopee、抖音主图尺寸预设，仅 AI 扩图扩展模式单独计费。' },
        { name: '批处理流水线（/toolbox/pipeline）', detail: '串联「转比例 → 加水印」一次处理整批商品图，本地环节 0 积分。' },
        { name: '电商套图排版、预检与 ZIP 打包', detail: '7 槽位画板文字图层编辑、规格引用、Amazon 合规预检与全套 ZIP 导出 0 积分。' },
      ],
    },
    videoSection: {
      title: '视频生成与视频复刻计费矩阵',
      lead: '自由画布内置 Seedance 2.0 fast、MiniMax H3、HappyWan、Kling 4.5 Preview 视频生成与 720p 视频复刻（Seedance 2.0 Fast / HappyWan / Kling 4.0 Flash），成片在「我的资产」保留 30 天。',
      genHeading: '文生视频 / 图生视频模型单价',
      genCols: {
        model: '模型名称',
        modes: '支持模式',
        resolutions: '分辨率档位',
        fiveSec: '5 秒成片',
        tenSec: '10 秒成片',
        audio: '音频支持',
      },
      repHeading: 'Seedance 2.0 Fast 视频复刻计费矩阵',
      repLead: '双素材参考（参考视频 + 商品图），Seedance 2.0 Fast / HappyWan 输出 720p 无声 MP4，Kling 4.0 Flash 输出 720p 原生有声 MP4（生成匹配画面的新声音，不保留原片音频）。费用由「参考片时长档位 × 成片时长档位」决定，提交前实时展示当期矩阵精确报价。',
      repSpecs: [
        `参考视频：2–15 秒 MP4，≤ ${MARKETING_CATALOG.videoReplication.maxBytesMb} MB（保留 ${MARKETING_CATALOG.videoReplication.refRetentionDays} 天）`,
        '输出成片：4–15 秒 720p MP4（保留 30 天）',
        `支持画幅：${MARKETING_CATALOG.videoReplication.ratios.join(' · ')}`,
      ],
      repCorner: '参考时长 \\ 成片时长',
      repPendingText: '按当期矩阵报价',
      repFoot: '上表显示 Seedance 2.0 Fast 复刻的时长档位；开放 HappyWan 或 Kling 4.0 Flash 时按所选模型独立报价。实际报价以画布中提交前显示的积分为准。',
    },
    suiteEmailSection: {
      title: '电商套图与外贸邮件助手计费',
      lead: '按需使用套图 AI 生图与多语种邮件助手，本地排版导出与历史复核不额外计费。',
      suiteTitle: '电商套图工作台（/ecommerce · 7 槽位）',
      suiteItems: [
        'AI 出图阶段：单槽位或全套异步批量生成按实际所选图像模型、分辨率与成功张数结算积分；失败槽位自动退还。',
        '零费用环节：7 槽位新建配置、产品规格与卖点绑定、画布文字/尺寸标注图层微调、版本切换、Amazon 美国站合规预检与全套 ZIP 打包导出均为 0 积分。',
        '工作站精修联动：发送至图片工作站精修时按对应修图工具单价计费，保存后自动回填为套图新版本。',
      ],
      emailTitle: `外贸邮件助手（/email · ${MARKETING_CATALOG.emailLanguageCount} 语种 · 单封与 CSV 批量）`,
      emailCols: { model: '平台模型', credits: '每次成功生成', recommended: '适用场景' },
      emailRecs: {
        'deepseek:deepseek-flash': '中文开发信、日语邮件与大批量 CSV 处理高性价比之选',
        'deepseek:deepseek-v4-pro': '复杂商务条款沟通、升级推理润色',
        'ai-gateway:gemini-3.8-flash': '英语及法/德/西/葡/意等欧洲语种地道表达推荐',
      },
    },
    faqSection: {
      title: '计费常见问题',
      items: [
        {
          question: '有月付或年付订阅套餐吗？',
          answer: '没有。PixelsAI 采用按次消耗积分制，不存在强制月付或自动续费订阅；新账号注册即赠 30 积分，智能抠图每月自动重置 20 张免费额度，纯本地工具长期 0 积分。',
        },
        {
          question: '图片或视频生成失败了会白扣积分吗？',
          answer: '不会。每次请求提交时按请求量预扣积分，完成时仅按实际成功交付的数量结算；失败或任务超时会自动全额退回账户余额，可在顶栏「积分明细」查看流水。',
        },
        {
          question: '视频复刻为什么是 3×3 档位矩阵？',
          answer: '视频复刻同时传入参考视频（2–15 秒）并生成目标成片（4–15 秒），算力消耗与两段时长正相关，因此按 ≤5s / ≤10s / ≤15s 划分为 3×3 档位，提交前系统会在按钮旁给出确切整数积分报价，确认后再预扣。',
        },
        {
          question: '如果我的任务需要超过 30 积分（如 2K 视频生成）怎么办？',
          answer: `新账号自带的 ${MARKETING_CATALOG.initialCredits} 积分可立即体验多轮图像精修、批量抠图与邮件助手；如需运行高规格视频生成或大批量任务，可在登录后的工作台内按需补充积分。`,
        },
      ],
    },
    bottomCta: {
      title: '先领免费额度，在工作台亲自验证成片效果',
      lead: `注册即到账 ${MARKETING_CATALOG.initialCredits} 积分，外加每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张智能抠图免费额度与全套 0 积分本地工具。`,
      primaryGuest: '免费注册并开始',
      primaryAuthed: '进入工作台',
      secondaryHelp: '阅读完整计费文档',
    },
  },
  en: {
    htmlLang: 'en',
    seo: {
      title: 'Transparent Pricing & Credits · PixelsAI',
      description: `Complete credit rates and free quotas for PixelsAI: ${MARKETING_CATALOG.initialCredits} welcome credits on signup, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals/month (Asia/Shanghai reset), ${MARKETING_CATALOG.imageModels.length} image models, Seedance 2.0 fast / MiniMax H3 / HappyWan / Kling 4.5 Preview video, 3×3 Video Replication matrix, 3 email models, and an interactive estimator.`,
      canonicalUrl: `${CANONICAL_ORIGIN}/en/pricing`,
      ogImageAlt: 'PixelsAI Transparent Pricing & Credit Calculator',
    },
    hero: {
      eyebrow: 'TRANSPARENT CREDITS · SINGLE SOURCE OF TRUTH',
      title: 'Transparent Pricing & Credit Calculator',
      lead: 'Pay only for successful AI outputs with zero monthly subscriptions. Every image model, sync tool, video tier, and email rate matches the live workbench catalog.',
      ctaGuest: `Start with ${MARKETING_CATALOG.initialCredits} Free Credits`,
      ctaAuthed: 'Open Workbench',
      helpLinkLabel: 'Read Credits & Billing Guide',
      jumps: [
        { label: 'Free Quotas & 0-Cr Tools', href: '#free' },
        { label: 'Credit Calculator', href: '#calculator' },
        { label: 'Image Models', href: '#image-models' },
        { label: 'Sync & Local Tools', href: '#sync-tools' },
        { label: 'Video & 3×3 Replication', href: '#video-models' },
        { label: 'Suite & Email', href: '#suite-email' },
      ],
    },
    freeSection: {
      title: 'Free Starter Allowances & 0-Credit Guarantees',
      lead: 'Prepare listings with browser-local tools at zero cost and reserve credits only when running cloud AI inference.',
      cards: [
        {
          badge: `${MARKETING_CATALOG.initialCredits} Credits`,
          title: `${MARKETING_CATALOG.initialCredits} welcome credits on registration`,
          detail: 'Receive 30 credits immediately after email or Google signup to try Image Studio, Free Canvas, E-Commerce Suite, and Email Assistant.',
        },
        {
          badge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} / Month`,
          title: `${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals/month`,
          detail: `Resets monthly on the 1st in Asia/Shanghai time (${MARKETING_CATALOG.syncPrices.bgRemove} credit/image thereafter). Local transparent/solid color switching is 0 credits.`,
        },
        {
          badge: '0 Credits',
          title: 'Local utilities & suite exports cost 0 credits',
          detail: 'Browser-local Watermark, Padding Fill / Smart Crop Aspect Ratio, Resize → Watermark Pipeline, and Suite layer editing, precheck & ZIP export cost 0 credits.',
        },
        {
          badge: 'Auto-Refund',
          title: '100% auto-refund on failures & timeouts',
          detail: 'Credits reserve upfront and settle only for successful outputs. Failed or timed-out runs return unused credits straight to your ledger.',
        },
      ],
    },
    calculatorSection: {
      title: 'Interactive Credit Estimator',
      lead: 'Pick a module, model, resolution or duration, and batch size to estimate credits and starter-credit capacity.',
      categories: [
        { id: 'image', label: 'Image Studio / Canvas' },
        { id: 'sync', label: 'Sync / Cutout' },
        { id: 'video', label: 'Video Generation' },
        { id: 'replication', label: 'Video Replication (3×3)' },
        { id: 'ecommerce', label: 'E-Commerce Suite' },
        { id: 'email', label: 'Email Assistant' },
        { id: 'local', label: '0-Credit Local Tools' },
      ],
      itemLabel: 'Model / Tool',
      optionALabel: 'Resolution / Ref Tier',
      optionBLabel: 'Video / Output Duration',
      quantityLabel: 'Count / Runs',
      resultHeading: 'Estimated Credits',
      creditsSuffix: 'credits',
      liveQuoteLabel: 'Quoted live by tier',
      ctaGuest: 'Create Free Account',
      ctaAuthed: 'Run in Workbench',
    },
    imageSection: {
      title: `Image Generation & Editing Models (${MARKETING_CATALOG.imageModels.length})`,
      lead: 'Used across Image Studio (Smart Edit, Relight, Variations, Fusion, Retouch), Free Canvas Text-to-Image, and E-Commerce Suite.',
      cols: {
        model: 'Model',
        vendor: 'Family',
        resolutions: 'Resolutions',
        credits: 'Credits / Image (1K / 2K / 4K)',
        maxRefs: 'Max Refs',
        status: 'Catalog Status',
      },
      staticStatus: 'Catalog Rate',
      unit: 'cr / image',
      footnote: 'Note: GPT Image 2 4K supports 16:9, 9:16, 2:1, 1:2, 21:9, and 9:21; other aspect ratios generate and settle at 2K (6 credits).',
    },
    syncSection: {
      title: 'Sync Editing, Background Removal & 0-Credit Utilities',
      lead: 'Clear separation between metered cloud AI edits and unlimited browser-local utilities.',
      cols: {
        tool: 'Tool / Pass',
        credits: 'Credits / Run',
        notes: 'Quota & Rate Limits',
      },
      zeroHeading: 'Always 0 Credits (Browser-Local or Non-Generative Layout)',
      zeroItems: [
        { name: 'Batch Watermark (/toolbox/watermark)', detail: 'Single or tiled text/logo watermarks rendered locally in your browser (0 uploads, 0 credits).' },
        { name: 'Aspect Ratio (Padding Fill / Smart Crop)', detail: 'Amazon, Temu, Shopee, and TikTok sizing presets locally at 0 credits; only AI Outpaint bills credits.' },
        { name: 'Batch Pipeline (/toolbox/pipeline)', detail: 'Chain Aspect Ratio → Watermark over an entire batch locally at 0 credits.' },
        { name: 'E-Commerce Suite Editing & ZIP Export', detail: 'Typography overlays, spec links, Amazon US compliance precheck, and full ZIP exports cost 0 credits.' },
      ],
    },
    videoSection: {
      title: 'Video Generation & 3×3 Video Replication Matrix',
      lead: 'Free Canvas ships with Seedance 2.0 fast, MiniMax H3, HappyWan, Kling 4.5 Preview video generation, and 720p Video Replication (Seedance 2.0 Fast / HappyWan / Kling 4.0 Flash; retained 30 days in My Assets).',
      genHeading: 'Text-to-Video & Image-to-Video Rates',
      genCols: {
        model: 'Model',
        modes: 'Modes',
        resolutions: 'Resolutions',
        fiveSec: '5s Clip',
        tenSec: '10s Clip',
        audio: 'Audio',
      },
      repHeading: 'Seedance 2.0 Fast Video Replication Pricing',
      repLead: 'Dual-reference workflow (reference clip + product image): Seedance 2.0 Fast and HappyWan output 720p silent MP4s, while Kling 4.0 Flash outputs 720p MP4s with native audio (fresh audio matched to the scene; original audio is not kept). Billed by reference tier × output tier with exact upfront quotes before submission.',
      repSpecs: [
        `Reference MP4: 2–15s, ≤ ${MARKETING_CATALOG.videoReplication.maxBytesMb} MB (retained ${MARKETING_CATALOG.videoReplication.refRetentionDays} days)`,
        'Output MP4: 4–15s at 720p (retained 30 days)',
        `Aspect Ratios: ${MARKETING_CATALOG.videoReplication.ratios.join(' · ')}`,
      ],
      repCorner: 'Reference \\ Output',
      repPendingText: 'Quoted live by tier',
      repFoot: 'This table shows duration tiers for Seedance 2.0 Fast; HappyWan and Kling 4.0 Flash use their own tier quotes when enabled. Review the quote for your selected model in Free Canvas before submitting.',
    },
    suiteEmailSection: {
      title: 'E-Commerce Suite & Email Assistant Billing',
      lead: 'Transparent per-output pricing for AI generation while keeping layout, compliance checks, and exports free.',
      suiteTitle: 'E-Commerce Suite (/ecommerce · 7 Slots)',
      suiteItems: [
        'AI Slot Generation: Single-slot or async batch generation settles only for succeeded slots based on selected image model and resolution.',
        '0-Credit Workflow: Project setup, spec binding, text/dimension layers, version switching, Amazon US precheck, and full ZIP export cost 0 credits.',
        'Image Studio Round-Trip: Refining a slot in Image Studio uses that tool’s standard rate and writes back as a new non-destructive version.',
      ],
      emailTitle: `Email Assistant (/email · ${MARKETING_CATALOG.emailLanguageCount} Languages · Single & CSV Batch)`,
      emailCols: { model: 'Model', credits: 'Per Successful Run', recommended: 'Recommended For' },
      emailRecs: {
        'deepseek:deepseek-flash': 'Best value for Chinese & Japanese outreach and large CSV queues',
        'deepseek:deepseek-v4-pro': 'Complex commercial phrasing and upgraded reasoning',
        'ai-gateway:gemini-3.8-flash': 'Recommended for English and European languages (FR/DE/ES/PT/IT)',
      },
    },
    faqSection: {
      title: 'Pricing FAQ',
      items: [
        {
          question: 'Are there monthly or annual recurring subscriptions?',
          answer: 'No. PixelsAI is pay-per-use with credits — no subscriptions or auto-renewals. Every new account starts with 30 credits, 20 free cutouts every month, and unlimited 0-credit local tools.',
        },
        {
          question: 'What happens to credits if a task fails or times out?',
          answer: 'Unused credits automatically return to your balance. Multi-image generations settle strictly for outputs that succeed, and every transaction appears in Credit History.',
        },
        {
          question: 'Why does Video Replication use a 3×3 tier matrix?',
          answer: 'Replication processes both your 2–15s reference clip and the 4–15s generated clip, so compute scales across ≤5s, ≤10s, and ≤15s buckets on each axis. Exact integer credits appear before submit.',
        },
        {
          question: 'Can I test workflows before adding extra credits?',
          answer: `Yes — ${MARKETING_CATALOG.initialCredits} welcome credits let you run multiple Image Studio edits, E-Commerce slots, and Email batches immediately alongside ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly cutouts.`,
        },
      ],
    },
    bottomCta: {
      title: 'Start creating with transparent upfront credits',
      lead: `Claim ${MARKETING_CATALOG.initialCredits} welcome credits, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free cutouts every month, and 0-credit local tools.`,
      primaryGuest: 'Create Free Account',
      primaryAuthed: 'Open Workbench',
      secondaryHelp: 'Read Billing Guide',
    },
  },
}

function buildPricingJsonLd(locale: MarketingLocale, copy: PricingLocaleCopy) {
  const isZh = locale === 'zh-CN'
  const homeUrl = isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en`
  const pricingUrl = copy.seo.canonicalUrl
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: copy.seo.title,
        description: copy.seo.description,
        url: pricingUrl,
        inLanguage: copy.htmlLang,
      },
      {
        '@type': 'SoftwareApplication',
        name: isZh ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI',
        url: homeUrl,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        inLanguage: copy.htmlLang,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: isZh
            ? `注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张智能抠图免费，纯本地工具 0 积分`
            : `${MARKETING_CATALOG.initialCredits} starter credits on signup, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free cutouts/month, 0-credit local tools`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isZh ? '首页' : 'Home',
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isZh ? '计费与积分' : 'Pricing',
            item: pricingUrl,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: copy.faqSection.items.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  }
}

export function renderPricingHead(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const copy = PRICING_COPY[locale]
  return renderSeoHead({
    locale,
    title: copy.seo.title,
    description: copy.seo.description,
    canonicalUrl: copy.seo.canonicalUrl,
    hreflangZhUrl: `${CANONICAL_ORIGIN}/pricing`,
    hreflangEnUrl: `${CANONICAL_ORIGIN}/en/pricing`,
    hreflangDefaultUrl: `${CANONICAL_ORIGIN}/pricing`,
    ogImageAlt: copy.seo.ogImageAlt,
    ogType: 'website',
    jsonLd: buildPricingJsonLd(locale, copy),
    includeCallbackFallback: false,
    assetTags,
  })
}

export function renderPricingBody(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const copy = PRICING_COPY[locale]
  const switchLangHref = isZh ? '/en/pricing' : '/pricing'
  const helpCreditsHref = isZh ? '/help/credits' : '/en/help/credits'
  const featuresPrefix = isZh ? '/features' : '/en/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const calcPayload = buildPricingCalculatorPayload(locale)
  const defaultEstimate = computePricingEstimate(calcPayload, {
    category: 'image',
    itemId: calcPayload.imageModels[0]?.id,
    optionA: '2k',
    quantity: 1,
  })
  const defaultModel = calcPayload.imageModels[0]

  const shellOpts = {
    locale,
    activeNav: 'pricing' as const,
    switchLangHref,
    assetTags,
  }

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1" data-live-pricing data-locale="${locale}">
      <section class="pricing-hero">
        <div class="container">
          <p class="eyebrow">${escapeHtml(copy.hero.eyebrow)}</p>
          <h1>${escapeHtml(copy.hero.title)}</h1>
          <p class="pricing-lead">${escapeHtml(copy.hero.lead)}</p>
          <div class="hero-actions">
            <a
              class="btn-primary btn-lg"
              href="/register"
              data-auth-cta
              data-cta="pricing-hero-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.hero.ctaGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.hero.ctaAuthed)}"
            ><span>${escapeHtml(copy.hero.ctaGuest)}</span>${arrowRightSvg()}</a>
            <a class="btn-secondary btn-lg" href="${tryHref}" data-cta="pricing-hero-try">${isZh ? '免登录试用 0 积分工具' : 'Try 0-Credit Local Tools'}</a>
            <a class="btn-secondary btn-lg" href="${helpCreditsHref}">${escapeHtml(copy.hero.helpLinkLabel)}</a>
          </div>
          <nav class="jump-pills" aria-label="${isZh ? '页面章节跳转' : 'Page sections'}">
            ${copy.hero.jumps.map(j => `<a class="jump-pill" href="${j.href}">${escapeHtml(j.label)}</a>`).join('')}
          </nav>
        </div>
      </section>

      <section class="section-band is-alt" id="free">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.freeSection.title)}</h2>
            <p>${escapeHtml(copy.freeSection.lead)}</p>
          </div>
          <div class="pricing-cards-grid">
            ${copy.freeSection.cards.map(card => `
              <article class="pricing-card">
                <span class="quota-badge tabular-num">${escapeHtml(card.badge)}</span>
                <h3>${escapeHtml(card.title)}</h3>
                <p>${escapeHtml(card.detail)}</p>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="section-band" id="calculator">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.calculatorSection.title)}</h2>
            <p>${escapeHtml(copy.calculatorSection.lead)}</p>
          </div>
          <div class="calc-shell" data-pricing-calc>
            <div class="calc-cats" role="tablist" aria-label="${escapeHtml(copy.calculatorSection.title)}">
              ${copy.calculatorSection.categories.map((cat, idx) => `
                <button
                  type="button"
                  role="tab"
                  class="calc-cat-btn${idx === 0 ? ' is-active' : ''}"
                  data-calc-cat="${cat.id}"
                  aria-selected="${idx === 0 ? 'true' : 'false'}"
                >${escapeHtml(cat.label)}</button>
              `).join('')}
            </div>
            <div class="calc-body">
              <div class="calc-controls">
                <label class="calc-field" data-calc-item-wrap>
                  <span data-calc-item-label>${escapeHtml(copy.calculatorSection.itemLabel)}</span>
                  <select class="calc-select" data-calc-item aria-label="${escapeHtml(copy.calculatorSection.itemLabel)}">
                    ${calcPayload.imageModels.map((m, idx) => `<option value="${escapeHtml(m.id)}"${idx === 0 ? ' selected' : ''}>${escapeHtml(m.label)} (${escapeHtml(m.vendorLabel)})</option>`).join('')}
                  </select>
                </label>

                <div class="calc-field" data-calc-option-a-wrap>
                  <span data-calc-option-a-label>${escapeHtml(copy.calculatorSection.optionALabel)}</span>
                  <div class="calc-pills" data-calc-option-a-group role="group" aria-label="${escapeHtml(copy.calculatorSection.optionALabel)}">
                    ${defaultModel.resolutions.map(r => `<button type="button" class="seg-btn${r === '2k' ? ' is-selected' : ''}" data-calc-option-a="${r}" aria-pressed="${r === '2k' ? 'true' : 'false'}">${r.toUpperCase()}</button>`).join('')}
                  </div>
                </div>

                <div class="calc-field" data-calc-option-b-wrap hidden>
                  <span data-calc-option-b-label>${escapeHtml(copy.calculatorSection.optionBLabel)}</span>
                  <div class="calc-pills" data-calc-option-b-group role="group" aria-label="${escapeHtml(copy.calculatorSection.optionBLabel)}"></div>
                </div>

                <div class="calc-field" data-calc-qty-wrap>
                  <label for="calc-qty-input" data-calc-qty-label>${escapeHtml(copy.calculatorSection.quantityLabel)}</label>
                  <div class="calc-qty-row">
                    <input type="range" class="calc-range" data-calc-qty-range min="1" max="50" value="1" aria-label="${escapeHtml(copy.calculatorSection.quantityLabel)}" />
                    <input id="calc-qty-input" type="number" class="calc-number tabular-num" data-calc-qty-input min="1" max="50" value="1" />
                  </div>
                </div>
              </div>

              <div class="calc-result" aria-live="polite">
                <span class="calc-result-kicker">${escapeHtml(copy.calculatorSection.resultHeading)}</span>
                <div class="calc-total-row">
                  <strong class="calc-total-val tabular-num" data-calc-total>${defaultEstimate.totalCredits ?? '—'}</strong>
                  <span class="calc-total-unit" data-calc-unit>${escapeHtml(copy.calculatorSection.creditsSuffix)}</span>
                </div>
                <p class="calc-formula tabular-num" data-calc-breakdown>${escapeHtml(isZh ? defaultEstimate.formulaZh : defaultEstimate.formulaEn)}</p>
                <div class="calc-starter-box">
                  ${checkCircleSvg()}
                  <span class="tabular-num" data-calc-starter-runs>${escapeHtml(isZh ? defaultEstimate.starterCapacityZh : defaultEstimate.starterCapacityEn)}</span>
                </div>
                <a
                  class="btn-primary btn-lg calc-cta"
                  href="/register"
                  data-auth-cta
                  data-cta="pricing-calc-register"
                  data-guest-href="/register"
                  data-guest-label="${escapeHtml(copy.calculatorSection.ctaGuest)}"
                  data-authed-href="/dashboard"
                  data-authed-label="${escapeHtml(copy.calculatorSection.ctaAuthed)}"
                ><span>${escapeHtml(copy.calculatorSection.ctaGuest)}</span>${arrowRightSvg()}</a>
              </div>
            </div>
          </div>
          <script id="pricing-calc-data" type="application/json">${escapeJsonLd(calcPayload)}</script>
        </div>
      </section>

      <section class="section-band is-alt" id="image-models">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.imageSection.title)}</h2>
            <p>${escapeHtml(copy.imageSection.lead)}</p>
          </div>
          <div class="table-scroll">
            <table class="model-table">
              <thead>
                <tr>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.model)}</th>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.vendor)}</th>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.resolutions)}</th>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.credits)}</th>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.maxRefs)}</th>
                  <th scope="col">${escapeHtml(copy.imageSection.cols.status)}</th>
                </tr>
              </thead>
              <tbody>
                ${MARKETING_CATALOG.imageModels.map((model) => {
                  const resLabel = model.resolutions.map(r => r.toUpperCase()).join(' / ')
                  const c1 = model.creditsPerImage['1k']
                  const c2 = model.creditsPerImage['2k']
                  const c4 = model.creditsPerImage['4k']
                  const priceText = `${c1 ?? '—'} / ${c2 ?? '—'} / ${c4 ?? '—'} ${copy.imageSection.unit}`
                  const refText = isZh ? `最多 ${model.maxRefImages} 张` : `Up to ${model.maxRefImages}`
                  const hint = isZh ? model.hintZh : model.hintEn
                  return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(model.label)}</strong>
                        <div class="cell-sub">${escapeHtml(hint)}</div>
                      </td>
                      <td><span class="vendor-tag">${escapeHtml(model.vendorLabel)}</span></td>
                      <td class="tabular-num">${escapeHtml(resLabel)}</td>
                      <td class="tabular-num price-cell">${escapeHtml(priceText)}</td>
                      <td class="tabular-num">${escapeHtml(refText)}</td>
                      <td><span class="live-status-pill" data-live-model-id="${escapeHtml(model.id)}">${escapeHtml(copy.imageSection.staticStatus)}</span></td>
                    </tr>`
                }).join('')}
              </tbody>
            </table>
          </div>
          <p class="model-footnote">${escapeHtml(copy.imageSection.footnote)}</p>
        </div>
      </section>

      <section class="section-band" id="sync-tools">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.syncSection.title)}</h2>
            <p>${escapeHtml(copy.syncSection.lead)}</p>
          </div>
          <div class="table-scroll">
            <table class="model-table">
              <thead>
                <tr>
                  <th scope="col">${escapeHtml(copy.syncSection.cols.tool)}</th>
                  <th scope="col">${escapeHtml(copy.syncSection.cols.credits)}</th>
                  <th scope="col">${escapeHtml(copy.syncSection.cols.notes)}</th>
                </tr>
              </thead>
              <tbody>
                ${MARKETING_CATALOG.syncTools.map(tool => `
                  <tr>
                    <td><strong>${escapeHtml(isZh ? tool.nameZh : tool.nameEn)}</strong></td>
                    <td class="tabular-num price-cell">${tool.credits} ${escapeHtml(isZh ? tool.unitZh : tool.unitEn)}</td>
                    <td>${escapeHtml(isZh ? tool.quotaNoteZh : tool.quotaNoteEn)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div class="zero-tools-panel">
            <div class="zero-tools-head-row">
              <h3>${escapeHtml(copy.syncSection.zeroHeading)}</h3>
              <a class="cap-feature-link" href="${tryHref}" data-cta="pricing-zero-try">${isZh ? '免登录立即试用本地水印与转比例' : 'Try local Watermark & Resize now'} ${arrowRightSvg()}</a>
            </div>
            <div class="zero-tools-grid">
              ${copy.syncSection.zeroItems.map(item => `
                <article class="zero-tool-card">
                  <div class="zero-tool-head">
                    <strong>${escapeHtml(item.name)}</strong>
                    <span class="quota-badge tabular-num">0 ${isZh ? '积分' : 'cr'}</span>
                  </div>
                  <p>${escapeHtml(item.detail)}</p>
                </article>
              `).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="video-models">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.videoSection.title)}</h2>
            <p>${escapeHtml(copy.videoSection.lead)}</p>
          </div>

          <h3 class="sub-block-title">${escapeHtml(copy.videoSection.genHeading)}</h3>
          <div class="table-scroll">
            <table class="model-table">
              <thead>
                <tr>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.model)}</th>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.modes)}</th>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.resolutions)}</th>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.fiveSec)}</th>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.tenSec)}</th>
                  <th scope="col">${escapeHtml(copy.videoSection.genCols.audio)}</th>
                </tr>
              </thead>
              <tbody>
                ${MARKETING_CATALOG.videoGenerationModels.flatMap(model =>
                  model.tiers.map(tier => `
                    <tr>
                      <td>
                        <strong>${escapeHtml(model.label)}</strong>
                        <div><span class="live-status-pill" data-live-video-id="${escapeHtml(model.id)}">${escapeHtml(model.vendorLabel)}</span></div>
                      </td>
                      <td>${escapeHtml(isZh ? model.modesZh : model.modesEn)}</td>
                      <td class="tabular-num">${escapeHtml(tier.resolution)}</td>
                      <td class="tabular-num price-cell">${tier.fiveSeconds} ${isZh ? '积分' : 'credits'}</td>
                      <td class="tabular-num price-cell">${tier.tenSeconds} ${isZh ? '积分' : 'credits'}</td>
                      <td>${escapeHtml(isZh ? model.audioZh : model.audioEn)}</td>
                    </tr>
                  `),
                ).join('')}
              </tbody>
            </table>
          </div>

          <div class="rep-matrix-panel">
            <div class="rep-matrix-head">
              <div>
                <h3>${escapeHtml(copy.videoSection.repHeading)}</h3>
                <p>${escapeHtml(copy.videoSection.repLead)}</p>
              </div>
              <span class="live-status-pill" data-live-video-id="${escapeHtml(MARKETING_CATALOG.videoReplication.id)}">${escapeHtml(MARKETING_CATALOG.videoReplication.label)} · ${MARKETING_CATALOG.videoReplication.resolution}</span>
            </div>
            <ul class="rep-spec-list">
              ${copy.videoSection.repSpecs.map(spec => `<li>${checkCircleSvg()}<span>${escapeHtml(spec)}</span></li>`).join('')}
            </ul>
            <div class="table-scroll">
              <table class="model-table rep-matrix-table">
                <thead>
                  <tr>
                    <th scope="col">${escapeHtml(copy.videoSection.repCorner)}</th>
                    ${MARKETING_CATALOG.videoReplication.outTiers.map(col => `<th scope="col">${escapeHtml(isZh ? `成片 ${col.labelZh}` : `Output ${col.labelEn}`)}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${MARKETING_CATALOG.videoReplication.refTiers.map(row => `
                    <tr>
                      <th scope="row">${escapeHtml(isZh ? `参考片 ${row.labelZh}` : `Reference ${row.labelEn}`)}</th>
                      ${MARKETING_CATALOG.videoReplication.outTiers.map(col => `
                        <td class="tabular-num" data-rep-cell="${row.index}-${col.index}" data-rep-tier="T${row.index + 1}×T${col.index + 1}">
                          <span class="rep-tier-badge">T${row.index + 1} × T${col.index + 1}</span>
                          <span class="rep-tier-note">${escapeHtml(copy.videoSection.repPendingText)}</span>
                        </td>
                      `).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <p class="model-footnote">${escapeHtml(copy.videoSection.repFoot)} <a class="inline-accent-link" href="${featuresPrefix}/video-replication">${isZh ? '查看视频复刻工作流专题 →' : 'Read Video Replication workflow →'}</a></p>
          </div>
        </div>
      </section>

      <section class="section-band" id="suite-email">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.suiteEmailSection.title)}</h2>
            <p>${escapeHtml(copy.suiteEmailSection.lead)}</p>
          </div>
          <div class="credits-layout">
            <article class="pricing-panel-card">
              <h3>${escapeHtml(copy.suiteEmailSection.suiteTitle)}</h3>
              <ul class="pricing-bullet-list">
                ${copy.suiteEmailSection.suiteItems.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
              </ul>
            </article>
            <article class="pricing-panel-card">
              <h3>${escapeHtml(copy.suiteEmailSection.emailTitle)}</h3>
              <div class="table-scroll">
                <table class="model-table compact-table">
                  <thead>
                    <tr>
                      <th scope="col">${escapeHtml(copy.suiteEmailSection.emailCols.model)}</th>
                      <th scope="col">${escapeHtml(copy.suiteEmailSection.emailCols.credits)}</th>
                      <th scope="col">${escapeHtml(copy.suiteEmailSection.emailCols.recommended)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${MARKETING_CATALOG.emailModels.map(m => `
                      <tr>
                        <td><strong>${escapeHtml(m.label)}</strong></td>
                        <td class="tabular-num price-cell">${m.credits} ${isZh ? '积分/封' : 'cr/msg'}</td>
                        <td>${escapeHtml(copy.suiteEmailSection.emailRecs[m.id] ?? '')}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="pricing-faq">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.faqSection.title)}</h2>
          </div>
          <div class="faq-list">
            ${copy.faqSection.items.map((item, idx) => `
              <details class="faq-item"${idx === 0 ? ' open' : ''}>
                <summary>
                  <span>${escapeHtml(item.question)}</span>
                  ${chevronDownSvg()}
                </summary>
                <div class="faq-answer">
                  <p>${escapeHtml(item.answer)}</p>
                </div>
              </details>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="cta-band">
        <div class="container cta-box">
          <div>
            <h2>${escapeHtml(copy.bottomCta.title)}</h2>
            <p>${escapeHtml(copy.bottomCta.lead)}</p>
          </div>
          <div class="cta-actions">
            <a
              class="btn-primary btn-lg"
              href="/register"
              data-auth-cta
              data-cta="pricing-bottom-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.bottomCta.primaryGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.bottomCta.primaryAuthed)}"
            >${escapeHtml(copy.bottomCta.primaryGuest)}</a>
            <a class="btn-secondary btn-lg" href="${featuresPrefix}">${isZh ? '浏览场景专题' : 'Explore Features'}</a>
            <a class="btn-secondary btn-lg" href="${helpCreditsHref}">${escapeHtml(copy.bottomCta.secondaryHelp)}</a>
          </div>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderPricingDocument(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const htmlLang = PRICING_COPY[locale].htmlLang
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderPricingHead(locale, assetTags)}
  </head>
  <body>
${renderPricingBody(locale, assetTags)}
  </body>
</html>
`
}
