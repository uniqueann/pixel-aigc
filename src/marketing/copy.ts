import { MARKETING_CATALOG } from './catalog.js'

export type MarketingLocale = 'zh-CN' | 'en'

export const CANONICAL_ORIGIN = 'https://aigc.pixelsai.app'
export const GOOGLE_SITE_VERIFICATION = 'XI55njDX2gu9wrLq5PrFZczEwzv1jG_eaftykFcm1Zs'
export const OG_IMAGE_URLS: Record<MarketingLocale, string> = {
  'zh-CN': `${CANONICAL_ORIGIN}/brand/og-zh.png`,
  en: `${CANONICAL_ORIGIN}/brand/og-en.png`,
}
export const OG_IMAGE_URL = OG_IMAGE_URLS['zh-CN']

export interface CapabilityItem {
  id: 'workstation' | 'canvas' | 'ecommerce' | 'toolbox' | 'email'
  shortLabel: string
  title: string
  description: string
  footnote: string
}

export interface QuotaHighlight {
  badge: string
  title: string
  description: string
}

export interface FaqItem {
  question: string
  answer: string
}

export interface LandingLocaleCopy {
  htmlLang: 'zh-CN' | 'en'
  brandLabel: string
  brandTitle: string
  seo: {
    title: string
    description: string
    canonicalUrl: string
    ogLocale: string
    ogImageAlt: string
    appDescription: string
    featureList: string[]
  }
  skipToMain: string
  nav: {
    capabilities: string
    models: string
    credits: string
    faq: string
    about: string
    switchLangLabel: string
    switchLangHref: string
    switchLangTargetLocale: 'zh-CN' | 'en-US'
    themeToggleToLight: string
    themeToggleToDark: string
    login: string
    ctaGuest: string
    ctaAuthed: string
    mobileMenuOpen: string
    mobileMenuClose: string
  }
  hero: {
    title: string[]
    gallery: Record<'original' | 'main' | 'scene' | 'detail' | 'video', {
      label: string
      alt: string
      description: string
    }>
    primaryCtaGuest: string
    primaryCtaAuthed: string
    secondaryCta: string
    previewTitle: string
    previewTabsAria: string
    workstationPreview: {
      tools: string[]
      promptLabel: string
      promptText: string
      resolutionLabel: string
      outputLabel: string
      modelLabel: string
      costSuffix: string
    }
    canvasPreview: {
      modeLabels: string[]
      nodes: Array<{ title: string; meta: string }>
      videoModelsHeading: string
      replicationNote: string
    }
    ecommercePreview: {
      projectTitle: string
      marketplace: string
      slots: Array<{ key: string; name: string; status: string }>
      precheckTitle: string
      precheckItems: string[]
      exportBadge: string
    }
    toolboxPreview: {
      tools: Array<{ id: string; name: string; cost: string; detail: string }>
      quotaNote: string
    }
    emailPreview: {
      modes: string[]
      languagesHeading: string
      languages: string[]
      sampleSubject: string
      sampleBody: string
      modelsHeading: string
    }
  }
  capabilitiesSection: {
    title: string
    lead: string
    items: CapabilityItem[]
  }
  showcaseSection: {
    title: string
    lead: string
    disclaimer: string
    studioTitle: string
    studioCaption: string
    studioBeforeLabel: string
    studioAfterLabel: string
    studioSliderAria: string
    cutoutTitle: string
    cutoutCaption: string
    cutoutBeforeLabel: string
    cutoutAfterLabel: string
    cutoutSliderAria: string
    suiteTitle: string
    suiteLead: string
    suiteSlots: Array<{ code: string; label: string }>
    suitePhotos: Array<{ src: string; badge: string; alt: string }>
    pricingLinkLabel: string
    guideLinkLabel: string
  }
  modelsSection: {
    title: string
    lead: string
    filters: {
      all: string
      image: string
      video: string
    }
    imageHeading: string
    imageColumns: {
      model: string
      vendor: string
      resolutions: string
      credits: string
      maxRefs: string
      note: string
    }
    imageCreditsNote: string
    videoHeading: string
    emailHeading: string
    emailNote: string
    perImageUnit: string
  }
  creditsSection: {
    title: string
    lead: string
    freeColumnTitle: string
    freeItems: QuotaHighlight[]
    rulesColumnTitle: string
    rulesList: Array<{ label: string; value: string; detail: string }>
  }
  faqSection: {
    title: string
    lead: string
    items: FaqItem[]
  }
  bottomCta: {
    title: string
    lead: string
    primaryGuest: string
    primaryAuthed: string
    secondary: string
  }
  footer: {
    summary: string
    columns: Array<{
      heading: string
      links: Array<{ label: string; href: string; targetLocale?: 'zh-CN' | 'en-US' }>
    }>
    copyright: string
  }
}

const IMAGE_MODEL_COUNT = MARKETING_CATALOG.imageModels.length
const VIDEO_CAPABILITY_COUNT = MARKETING_CATALOG.videoCapabilities.length

export const LANDING_COPY: Record<MarketingLocale, LandingLocaleCopy> = {
  'zh-CN': {
    htmlLang: 'zh-CN',
    brandLabel: 'AIGC 工作台 · PixelsAI',
    brandTitle: 'PixelsAI · AIGC 工作台',
    seo: {
      title: 'AIGC 工作台 · PixelsAI — 电商视觉创作、自由画布与跨境邮件工作台',
      description: `PixelsAI（AIGC 工作台）集成图片工作站 8 大编辑工具、自由画布与视频复刻、7 槽位电商套图、每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费智能抠图与 ${MARKETING_CATALOG.emailLanguageCount} 语种外贸邮件助手，注册即赠 ${MARKETING_CATALOG.initialCredits} 积分。`,
      canonicalUrl: `${CANONICAL_ORIGIN}/`,
      ogLocale: 'zh_CN',
      ogImageAlt: 'PixelsAI · AIGC 工作台标志',
      appDescription: '面向电商与内容创作者的 AI 视觉与外贸邮件工作台，覆盖图片精修编辑、无限自由画布与视频复刻、7 槽位电商套图排版导出、批量图片工具箱与 8 语种邮件助手。',
      featureList: [
        '图片工作站 8 工具（智能编辑、重新打光、消除、重绘、裂变、融合、扩图、精修）',
        '自由画布（无限画布、多模型文生图、视频生成与视频复刻）',
        '电商套图工作台（7 槽位套图、Amazon 合规预检与 0 积分 ZIP 导出）',
        '批量工具箱（智能抠图每月前 20 张免费、转比例、纯本地隐私水印、流水线）',
        '外贸邮件助手（8 语种邮件生成与 CSV 批量处理）',
      ],
    },
    skipToMain: '跳到主要内容',
    nav: {
      capabilities: '核心能力',
      models: '模型与积分',
      credits: '免费额度',
      faq: '常见问题',
      about: '产品介绍',
      switchLangLabel: 'English',
      switchLangHref: '/en',
      switchLangTargetLocale: 'en-US',
      themeToggleToLight: '切换到浅色模式',
      themeToggleToDark: '切换到深色模式',
      login: '登录',
      ctaGuest: '免费开始',
      ctaAuthed: '进入工作台',
      mobileMenuOpen: '打开导航菜单',
      mobileMenuClose: '关闭导航菜单',
    },
    hero: {
      title: ['一张商品照，', '做出套图和视频'],
      gallery: {
        original: { label: '原图', alt: '日常光线下木桌上的琥珀色泵瓶', description: '先选一张商品轮廓完整、细节清晰的照片。' },
        main: { label: '白底主图', alt: '纯白背景下的琥珀色泵瓶', description: '在电商套图中生成白底主图，导出前检查尺寸和背景。' },
        scene: { label: '场景图', alt: '阳光照在石台上的琥珀瓶和鲜橙上', description: '选择场景图，描述想要的布景和光线，例如阳光下的石台、绿叶和鲜橙。' },
        detail: { label: '细节图', alt: '黑色按压泵头和螺纹微距特写', description: '用特写展示按压泵头的出液口和细密纹路。' },
        video: { label: '商品视频', alt: '播放橙子与水花中的泵瓶短片', description: '这段示例由商品图剪辑而成。在自由画布中，选择一张图作为首帧即可生成视频。' },
      },
      primaryCtaGuest: '免费开始',
      primaryCtaAuthed: '进入工作台',
      secondaryCta: '查看积分与试算',
      previewTitle: 'PixelsAI · AIGC 工作台预览',
      previewTabsAria: '工作台模块预览切换',
      workstationPreview: {
        tools: ['智能编辑', '重新打光', '消除', '重绘', '裂变', '融合', '扩图', '精修'],
        promptLabel: '编辑要求',
        promptText: '换成浅灰石材桌面与柔和自然侧光，完整保留商品结构与瓶身印刷文字',
        resolutionLabel: '渲染分辨率',
        outputLabel: '生成 1 张',
        modelLabel: 'GPT Image 2',
        costSuffix: '积分',
      },
      canvasPreview: {
        modeLabels: ['文生图', '文生视频 / 图生视频', '视频复刻'],
        nodes: [
          { title: '文生图 · 1K / 2K / 4K', meta: `支持 ${IMAGE_MODEL_COUNT} 款图像模型与多图参考` },
          { title: '图生视频 · 5 秒 / 10 秒', meta: 'Seedance 2.0 fast · MiniMax H3 · HappyWan · Kling 4.5 Preview' },
          { title: '视频复刻 · 720p', meta: '2–15 秒参考片 → 4–15 秒成片' },
        ],
        videoModelsHeading: '视频与复刻能力',
        replicationNote: 'Seedance 2.0 Fast / HappyWan / Kling 4.0 Flash · 支持 9:16 / 16:9 / 1:1',
      },
      ecommercePreview: {
        projectTitle: '琥珀色泵瓶套图 · Amazon US',
        marketplace: '7 槽位套图工作台',
        slots: [
          { key: 'main', name: '01 主图白底', status: '已就绪' },
          { key: 'scene', name: '02 场景图', status: '已就绪' },
          { key: 'secondary', name: '03 副图视角', status: '已就绪' },
          { key: 'feature', name: '04 核心卖点', status: '排版中' },
          { key: 'size', name: '05 尺寸标注', status: '已就绪' },
          { key: 'detail', name: '06 材质细节', status: '待生成' },
          { key: 'use', name: '07 使用示例', status: '已就绪' },
        ],
        precheckTitle: 'Amazon 美国站合规预检',
        precheckItems: ['主图纯白铺底与像素尺寸校验', '文字图层与尺寸标注引用已确认规格', '单张下载或全套 ZIP 打包导出（0 积分）'],
        exportBadge: 'ZIP 导出 · 0 积分',
      },
      toolboxPreview: {
        tools: [
          { id: 'bg-remove', name: '智能抠图', cost: `前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费 / 月`, detail: '上海时间每月重置；超出 1 积分/张，透明 PNG 与纯色背景切换不重算' },
          { id: 'aspect-ratio', name: '转比例', cost: '留白/裁剪 0 积分', detail: '支持 Amazon、Temu、Shopee、抖音主图尺寸预设与主体居中裁剪' },
          { id: 'watermark', name: '加水印', cost: '0 积分 · 纯本地', detail: '文字或透明 Logo 单点/平铺水印，图片仅在本地浏览器处理' },
          { id: 'pipeline', name: '流水线', cost: '0 积分 · 本地串联', detail: '一次配置「转比例 → 加水印」，自动处理整批商品素材并打包' },
        ],
        quotaNote: '本地处理与排版合成均不消耗积分，仅云端 AI 推理按实际成功结算。',
      },
      emailPreview: {
        modes: ['单封撰写', 'CSV 批量处理'],
        languagesHeading: `${MARKETING_CATALOG.emailLanguageCount} 个常用语种`,
        languages: ['中文', '英语', '日语', '法语', '德语', '西班牙语', '葡萄牙语', '意大利语'],
        sampleSubject: '编写指导 · 回复客户交期问询',
        sampleBody: '礼貌说明定制包装将在周三完成质检并安排发出，附上最新跟踪单号与到港预计时间。',
        modelsHeading: '可选平台模型',
      },
    },
    capabilitiesSection: {
      title: '工作台预览',
      lead: '切换预览，了解修图、套图、视频、批量处理和外贸邮件。',
      items: [
        {
          id: 'workstation',
          shortLabel: '图片工作站',
          title: '图片工作站 · 8 项专业修图能力',
          description: '针对商品图的精准修改、光影重构与局部控制，支持原图与生成结果滑块对比以及继续编辑回填。',
          footnote: `消除 ${MARKETING_CATALOG.syncPrices.erase} 积分/次，重绘 ${MARKETING_CATALOG.syncPrices.repaint} 积分/次，扩图 ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} 积分/次。生图和编辑按模型与分辨率计价。`,
        },
        {
          id: 'ecommerce',
          shortLabel: '电商套图',
          title: '电商套图工作台 · 7 槽位结构化出图',
          description: '上传商品主体图并确认规格与卖点，在一个项目里统一规划 7 个标准槽位，支持单槽位生成、整套异步批量生成与图层微调。',
          footnote: '图层排版、规格标注、合规预检与 ZIP 打包导出均为 0 积分',
        },
        {
          id: 'canvas',
          shortLabel: '自由画布',
          title: '自由画布与视频复刻',
          description: '在无限画布上自由摆放素材、文生图、多图参考裂变，并直接发起文生视频、图生视频与视频复刻任务。',
          footnote: `视频成品在「我的资产」保留 ${MARKETING_CATALOG.videoReplication.outputRetentionDays} 天`,
        },
        {
          id: 'toolbox',
          shortLabel: '工具箱',
          title: '批量工具箱 · 4 项高频工具',
          description: '面向日常上架前的标准化批处理：智能抠图、平台尺寸转比例、纯本地隐私水印与自动串联流水线。',
          footnote: `抠图超出免费额度后 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张`,
        },
        {
          id: 'email',
          shortLabel: '邮件助手',
          title: '外贸邮件助手 · 单封与 CSV 批量',
          description: '围绕回复、总结、润色、语法检查 4 类操作生成符合目标语种习惯的商务邮件，支持上传 CSV 批量运行并导出。',
          footnote: MARKETING_CATALOG.emailModels.map(m => `${m.label} ${m.credits} 积分`).join(' · '),
        },
      ],
    },
    showcaseSection: {
      title: '看看修图前后',
      lead: '拖动分隔线或按左右方向键，对比换景和抠图效果。',
      disclaimer: '商品图片均为示例',
      studioTitle: '换背景，调整光线',
      studioCaption: '将木桌换成浅灰洞石，用侧光勾勒瓶身和泵头的轮廓。',
      studioBeforeLabel: '原图 · 示例',
      studioAfterLabel: '棚拍效果 · 示例',
      studioSliderAria: '拖动对比原图与棚拍重打光效果',
      cutoutTitle: '去掉背景，保留杯身轮廓',
      cutoutCaption: '抠图后可以导出透明 PNG，也可以在本地换成纯色背景，切换底色不额外扣费。',
      cutoutBeforeLabel: '原图 · 示例',
      cutoutAfterLabel: '透明抠图 · 示例',
      cutoutSliderAria: '拖动对比原图与智能抠图透明背景效果',
      suiteTitle: '一次规划整套商品图',
      suiteLead: '确认商品规格和卖点后，可按需生成单张图片或整套图片。排版、Amazon 主图预检和 ZIP 导出均不扣积分。',
      suiteSlots: [
        { code: '01', label: '主图白底' },
        { code: '02', label: '场景图' },
        { code: '03', label: '副图视角' },
        { code: '04', label: '核心卖点' },
        { code: '05', label: '尺寸标注' },
        { code: '06', label: '材质细节' },
        { code: '07', label: '使用示例' },
      ],
      suitePhotos: [
        { src: '/brand/showcase/suite-main.webp', badge: '01 主图白底 · 示例', alt: '白底琥珀色磨砂玻璃泵瓶主图示例' },
        { src: '/brand/showcase/suite-scene.webp', badge: '02 场景图 · 示例', alt: '浅色洗漱台自然光场景下的琥珀玻璃精华瓶示例' },
        { src: '/brand/showcase/suite-detail.webp', badge: '06 材质细节 · 示例', alt: '磨砂琥珀玻璃瓶肩部与哑光罗纹泵头微距特写示例' },
      ],
      pricingLinkLabel: '查看完整积分单价与试算',
      guideLinkLabel: '阅读电商套图指南',
    },
    modelsSection: {
      title: '模型与积分',
      lead: '比较不同模型的画质选项和积分用量。实际可用模型与预扣积分以提交前的提示为准。',
      filters: {
        all: `全部`,
        image: `图像模型 (${IMAGE_MODEL_COUNT})`,
        video: `视频与复刻 (${VIDEO_CAPABILITY_COUNT})`,
      },
      imageHeading: '图像生成与编辑模型',
      imageColumns: {
        model: '模型名称',
        vendor: '模型系列',
        resolutions: '支持分辨率',
        credits: '单张积分（1K / 2K / 4K）',
        maxRefs: '参考图上限',
        note: '目录说明',
      },
      imageCreditsNote: '注：GPT Image 2 的 4K 档位支持 16:9、9:16、2:1、1:2、21:9、9:21 宽/竖画幅，其余比例自动按 2K（6 积分）生成与结算。',
      videoHeading: '视频生成与视频复刻能力',
      emailHeading: '邮件助手可选模型',
      emailNote: `支持 ${MARKETING_CATALOG.emailLanguageCount} 种语言（中文、英语、日语、法语、德语、西班牙语、葡萄牙语、意大利语），仅在生成成功时扣费。`,
      perImageUnit: '积分/张',
    },
    creditsSection: {
      title: '免费额度与计费规则',
      lead: '先享赠送额度再按需消耗积分，无月费或年费捆绑，所有生成与编辑前均明确显示所需积分。',
      freeColumnTitle: '免费起步权益与 0 积分能力',
      freeItems: [
        {
          badge: `${MARKETING_CATALOG.initialCredits} 积分`,
          title: `新账号注册即赠 ${MARKETING_CATALOG.initialCredits} 积分`,
          description: '完成注册与邮箱验证即可使用图片工作站、自由画布、电商套图与外贸邮件助手。',
        },
        {
          badge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} 张 / 月`,
          title: `批量智能抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费`,
          description: `按上海时间（Asia/Shanghai）每月 1 日自动重置 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费额度，超出后 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张；切换透明或纯色底在本地合成，不重复扣费。`,
        },
        {
          badge: '0 积分',
          title: '纯本地处理与套图排版导出 0 积分',
          description: '纯本地加水印、留白填充/智能裁剪转比例、流水线串联、以及电商套图图层编辑与 ZIP 打包下载均为 0 积分。',
        },
      ],
      rulesColumnTitle: '按次消耗与退款保障',
      rulesList: [
        {
          label: '提交前明示预扣',
          value: '所见即所扣',
          detail: '生成按钮旁直接标明所需积分数；若勾选多张候选图，仅按实际成功返回的张数结算，多余预扣自动退回。',
        },
        {
          label: '失败/超时自动退回',
          value: '100% 自动返还',
          detail: '上游生成失败或任务超时无需人工申诉，系统自动退回对应积分至账户余额，并在积分明细可查。',
        },
        {
          label: '同步图片精修单价',
          value: `${MARKETING_CATALOG.syncPrices.erase} / ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} 积分`,
          detail: `消除 ${MARKETING_CATALOG.syncPrices.erase} 积分/次、重绘 ${MARKETING_CATALOG.syncPrices.repaint} 积分/次、扩图按轮次 ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} 积分/次。`,
        },
        {
          label: '积分长期有效',
          value: '无订阅绑定',
          detail: '按实际任务单次消耗积分，不存在按月清零的非抠图积分套餐或自动续费订阅。',
        },
      ],
    },
    faqSection: {
      title: '常见问题',
      lead: '了解免费额度、任务退款和本地处理方式。',
      items: [
        {
          question: '注册后可以免费试用哪些功能？',
          answer: `新账号注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，可用于图片工作站、自由画布、电商套图和外贸邮件助手；此外批量工具箱的智能抠图每月提供 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费额度，纯本地加水印与基础转比例长期 0 积分。`,
        },
        {
          question: '如果 AI 生图、抠图或视频生成失败了会扣积分吗？',
          answer: '不会。所有云端生成任务提交时先按请求量预扣，完成后仅按实际成功返回的数量结算；失败或超时会自动将未成功的积分退回账户余额，可在顶栏「积分明细」核对每笔流水。',
        },
        {
          question: '智能抠图的免费额度什么时候重置？',
          answer: `每月免费 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张额度按上海时间（Asia/Shanghai）每月重置一次。用完免费额度后，每张抠图按 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分计费；在结果页切换透明 PNG 与纯色背景只在浏览器本地合成，不会额外扣费。`,
        },
        {
          question: '哪些工具是纯本地处理、不上传图片的？',
          answer: '批量工具箱中的「加水印」、选择「留白填充」时的「转比例」，以及仅包含留白填充与水印的「流水线」，图片都在你的浏览器本地画布完成渲染与导出，不会上传到服务器，也不消耗积分。',
        },
        {
          question: '电商套图工作台支持哪些导出与合规检查？',
          answer: `电商套图工作台支持以 ${MARKETING_CATALOG.ecommerceSlots} 槽位（主图、场景、副图、卖点、尺寸、细节、使用）组织商品视觉，内置 Amazon 美国站主图尺寸与白底预检清单及人工复核提示，并支持 0 积分单张下载或全套 ZIP 打包导出。`,
        },
        {
          question: '我已经注册或使用过 ContentUp，需要重新建账号吗？',
          answer: '不需要。AIGC 工作台 / PixelsAI 与 ContentUp 使用统一账号认证，可直接用原有邮箱或 Google 账号登录进入 /dashboard 工作台。',
        },
      ],
    },
    bottomCta: {
      title: '从你的第一张商品照开始',
      lead: `注册即享 ${MARKETING_CATALOG.initialCredits} 积分与每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费抠图，无需绑定订阅。`,
      primaryGuest: '免费注册并开始',
      primaryAuthed: '进入工作台',
      secondary: '已有账号登录',
    },
    footer: {
      summary: 'AIGC 工作台 · PixelsAI — 集成图片编辑、自由画布与视频复刻、电商套图、批量处理工具与外贸邮件助手的在线创作工作台。',
      columns: [
        {
          heading: '工作台入口',
          links: [
            { label: '注册账号', href: '/register' },
            { label: '账号登录', href: '/login' },
            { label: '打开工作台', href: '/dashboard' },
          ],
        },
        {
          heading: '文档与说明',
          links: [
            { label: '产品介绍', href: '/about' },
            { label: '隐私政策', href: '/privacy' },
            { label: 'English Version', href: '/en', targetLocale: 'en-US' },
          ],
        },
      ],
      copyright: 'AIGC 工作台 · PixelsAI',
    },
  },
  en: {
    htmlLang: 'en',
    brandLabel: 'PixelsAI',
    brandTitle: 'PixelsAI · AI Visual & E-Commerce Creative Workbench',
    seo: {
      title: 'PixelsAI — AI Visual & E-Commerce Creative Workbench',
      description: `PixelsAI is an AI visual and e-commerce creative workbench with 8 Image Studio tools, Free Canvas & Video Replication, 7-slot E-Commerce Suite, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals/month, and an ${MARKETING_CATALOG.emailLanguageCount}-language Email Assistant. Start with ${MARKETING_CATALOG.initialCredits} free credits.`,
      canonicalUrl: `${CANONICAL_ORIGIN}/en`,
      ogLocale: 'en_US',
      ogImageAlt: 'PixelsAI AI Visual & E-Commerce Creative Workbench logo',
      appDescription: 'AI Visual & E-Commerce Creative Workbench featuring Image Studio (8 editing tools), Free Canvas with image/video generation & video replication, 7-slot E-Commerce Suite with Amazon US precheck, Batch Toolbox, and 8-language Email Assistant.',
      featureList: [
        'Image Studio with 8 editing tools (Smart Edit, Relight, Erase, Inpaint, Variation, Fusion, Outpaint, Retouch)',
        'Free Canvas with multi-model Text-to-Image, Text/Image-to-Video, and Video Replication',
        '7-slot E-Commerce Suite with Amazon US compliance precheck and 0-credit ZIP export',
        'Batch Toolbox (20 free background removals/month resetting on Shanghai time, Aspect Ratio, local Watermark, Pipeline)',
        '8-language Cross-Border Email Assistant with CSV batch processing',
      ],
    },
    skipToMain: 'Skip to main content',
    nav: {
      capabilities: 'Capabilities',
      models: 'Models & Credits',
      credits: 'Free Quota',
      faq: 'FAQ',
      about: 'About',
      switchLangLabel: '简体中文',
      switchLangHref: '/',
      switchLangTargetLocale: 'zh-CN',
      themeToggleToLight: 'Switch to light mode',
      themeToggleToDark: 'Switch to dark mode',
      login: 'Sign in',
      ctaGuest: 'Get Started',
      ctaAuthed: 'Open Workbench',
      mobileMenuOpen: 'Open navigation menu',
      mobileMenuClose: 'Close navigation menu',
    },
    hero: {
      title: ['One photo.', 'Listing images', 'and video.'],
      gallery: {
        original: { label: 'Original', alt: 'Amber pump bottle on a wooden table', description: 'Start with a clear photo that shows the entire product.' },
        main: { label: 'Main image', alt: 'Amber pump bottle on a white background', description: 'Create a white-background shot in E-Commerce Suite. Check dimensions and background before export.' },
        scene: { label: 'Lifestyle', alt: 'Amber bottle and fresh oranges on a sunlit stone plinth', description: 'Describe the setting and light for your lifestyle shot, like sunlit stone, green leaves and fresh oranges.' },
        detail: { label: 'Detail', alt: 'Close-up of the black pump and its ribbed collar', description: 'Show shoppers the dispenser and the fine ridges around the pump.' },
        video: { label: 'Video', alt: 'Play a short clip featuring the bottle, oranges and water', description: 'This sample is edited from still photos. To generate a video in Free Canvas, choose an image as the first frame.' },
      },
      primaryCtaGuest: 'Get Started',
      primaryCtaAuthed: 'Open Workbench',
      secondaryCta: 'View Pricing & Calculator',
      previewTitle: 'PixelsAI Workbench Preview',
      previewTabsAria: 'Switch workbench module preview',
      workstationPreview: {
        tools: ['Smart Edit', 'Relight', 'Erase', 'Inpaint', 'Variation', 'Fusion', 'Outpaint', 'Retouch'],
        promptLabel: 'Edit Instructions',
        promptText: 'Place on a matte light-stone surface with soft directional daylight while preserving bottle text and geometry',
        resolutionLabel: 'Render Resolution',
        outputLabel: 'Generate 1 image',
        modelLabel: 'GPT Image 2',
        costSuffix: 'credits',
      },
      canvasPreview: {
        modeLabels: ['Text to Image', 'Text / Image to Video', 'Video Replication'],
        nodes: [
          { title: 'Text to Image · 1K / 2K / 4K', meta: `${IMAGE_MODEL_COUNT} image models & multi-image references` },
          { title: 'Image to Video · 5s / 10s', meta: 'Seedance 2.0 fast · MiniMax H3 · HappyWan · Kling 4.5 Preview' },
          { title: 'Video Replication · 720p', meta: '2–15s reference → 4–15s output' },
        ],
        videoModelsHeading: 'Video & Replication Engines',
        replicationNote: 'Seedance 2.0 Fast / HappyWan / Kling 4.0 Flash · Supports 9:16, 16:9, and 1:1',
      },
      ecommercePreview: {
        projectTitle: 'Amber pump bottle · Amazon US',
        marketplace: '7-Slot Suite Workbench',
        slots: [
          { key: 'main', name: '01 Main White', status: 'Ready' },
          { key: 'scene', name: '02 Lifestyle', status: 'Ready' },
          { key: 'secondary', name: '03 Secondary', status: 'Ready' },
          { key: 'feature', name: '04 Features', status: 'Editing' },
          { key: 'size', name: '05 Dimensions', status: 'Ready' },
          { key: 'detail', name: '06 Details', status: 'Pending' },
          { key: 'use', name: '07 In Use', status: 'Ready' },
        ],
        precheckTitle: 'Amazon US Compliance Precheck',
        precheckItems: ['White background & resolution check for Main slot', 'Spec-linked dimension & callout layers', 'Single download or full ZIP bundle (0 credits)'],
        exportBadge: 'ZIP Export · 0 Credits',
      },
      toolboxPreview: {
        tools: [
          { id: 'bg-remove', name: 'Background Removal', cost: `${MARKETING_CATALOG.bgRemoveMonthlyFree} free / month`, detail: `Resets monthly (Shanghai time); ${MARKETING_CATALOG.syncPrices.bgRemove} credit/image after, local background switching is free` },
          { id: 'aspect-ratio', name: 'Aspect Ratio', cost: 'Padding/Crop: 0 cr', detail: 'Marketplace presets (Amazon, Temu, Shopee, TikTok) with subject-aware centering' },
          { id: 'watermark', name: 'Watermark', cost: '0 cr · Local only', detail: 'Text or transparent logo single/tiled watermarks rendered purely in your browser' },
          { id: 'pipeline', name: 'Pipeline', cost: '0 cr · Automated', detail: 'Chain Aspect Ratio → Watermark once and process an entire batch cleanly' },
        ],
        quotaNote: 'Local processing and layout rendering cost zero credits; cloud AI runs settle only on success.',
      },
      emailPreview: {
        modes: ['Single Draft', 'CSV Batch'],
        languagesHeading: `${MARKETING_CATALOG.emailLanguageCount} Supported Languages`,
        languages: ['Chinese', 'English', 'Japanese', 'French', 'German', 'Spanish', 'Portuguese', 'Italian'],
        sampleSubject: 'Instructions · Reply to delivery timeline inquiry',
        sampleBody: 'Politely confirm custom packaging finishes QC on Wednesday and share the updated tracking ETA.',
        modelsHeading: 'Platform Models',
      },
    },
    capabilitiesSection: {
      title: 'Explore the workbench',
      lead: 'Preview photo editing, listing sets, video, batch tools and email in one place.',
      items: [
        {
          id: 'workstation',
          shortLabel: 'Image Studio',
          title: 'Image Studio · 8 Specialized Editing Tools',
          description: 'Precision product photo editing, directional relighting, object removal, region inpainting, variations, scene fusion, outpainting, and detail retouching with split-view comparison.',
          footnote: `Erase costs ${MARKETING_CATALOG.syncPrices.erase} credits, inpainting costs ${MARKETING_CATALOG.syncPrices.repaint} and outpainting costs ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax}. Other edits depend on model and resolution.`,
        },
        {
          id: 'ecommerce',
          shortLabel: 'E-Commerce',
          title: 'E-Commerce Suite · 7-Slot Listing Builder',
          description: 'Start from a single product hero shot and confirmed specs to build a structured 7-slot listing set with single-slot or async full-suite generation and non-destructive text layers.',
          footnote: 'Layer editing, spec annotations, compliance precheck, and ZIP export cost 0 credits',
        },
        {
          id: 'canvas',
          shortLabel: 'Free Canvas',
          title: 'Free Canvas & Video Replication',
          description: `Arrange assets and variations on an infinite board, generate images across ${IMAGE_MODEL_COUNT} models, and launch Text-to-Video, Image-to-Video, and Video Replication jobs.`,
          footnote: `Generated videos stay in My Assets for ${MARKETING_CATALOG.videoReplication.outputRetentionDays} days.`,
        },
        {
          id: 'toolbox',
          shortLabel: 'Toolbox',
          title: 'Batch Toolbox · 4 High-Frequency Utilities',
          description: 'Prepare marketplace uploads at scale with batch background removal, platform resizing, local privacy watermarking, and automated resize-to-watermark pipelines.',
          footnote: `${MARKETING_CATALOG.syncPrices.bgRemove} credit/image after monthly free cutout quota`,
        },
        {
          id: 'email',
          shortLabel: 'Email',
          title: 'Email Assistant · Single & CSV Batch',
          description: 'Reply, summarize, polish, or check grammar across 8 cross-border languages, or run structured CSV batches with clear per-message credit billing.',
          footnote: MARKETING_CATALOG.emailModels.map(m => `${m.label} ${m.credits} cr`).join(' · '),
        },
      ],
    },
    showcaseSection: {
      title: 'Before and after',
      lead: 'Drag the divider or use the arrow keys to compare the edits.',
      disclaimer: 'Sample product images',
      studioTitle: 'Change the scene and lighting',
      studioCaption: 'Casual wooden table snapshot → light-stone travertine studio relight while preserving frosted glass & cap details',
      studioBeforeLabel: 'Original · Example',
      studioAfterLabel: 'Studio Relight · Example',
      studioSliderAria: 'Compare original snapshot and studio relighted output',
      cutoutTitle: 'Remove the background',
      cutoutCaption: 'Warm kitchen counter scene → crisp transparent PNG cutout with 0-credit local solid-color switching',
      cutoutBeforeLabel: 'Original · Example',
      cutoutAfterLabel: 'Transparent Cutout · Example',
      cutoutSliderAria: 'Compare original photo and transparent cutout result',
      suiteTitle: 'Plan your listing images together',
      suiteLead: 'Upload one product photo and confirmed specs to plan Main White, Lifestyle, Secondary, Feature, Dimensions, Detail, and In-Use slots — precheck & ZIP export cost 0 credits.',
      suiteSlots: [
        { code: '01', label: 'Main White' },
        { code: '02', label: 'Lifestyle' },
        { code: '03', label: 'Secondary' },
        { code: '04', label: 'Features' },
        { code: '05', label: 'Dimensions' },
        { code: '06', label: 'Details' },
        { code: '07', label: 'In Use' },
      ],
      suitePhotos: [
        { src: '/brand/showcase/suite-main.webp', badge: '01 Main White · Example', alt: 'Pure white background unbranded frosted amber serum bottle example' },
        { src: '/brand/showcase/suite-scene.webp', badge: '02 Lifestyle · Example', alt: 'Minimal sunlit bathroom vanity tray lifestyle scene example' },
        { src: '/brand/showcase/suite-detail.webp', badge: '06 Details · Example', alt: 'Macro close-up of matte ribbed pump collar and frosted glass shoulder example' },
      ],
      pricingLinkLabel: 'Explore Pricing & Credit Calculator',
      guideLinkLabel: 'Read E-Commerce Suite Guide',
    },
    modelsSection: {
      title: 'Models and credit costs',
      lead: 'Model names, supported resolutions, reference limits, and credit rates are read directly from the workbench catalog.',
      filters: {
        all: `All`,
        image: `Image Models (${IMAGE_MODEL_COUNT})`,
        video: `Video & Replication (${VIDEO_CAPABILITY_COUNT})`,
      },
      imageHeading: 'Image Generation & Editing Models',
      imageColumns: {
        model: 'Model',
        vendor: 'Family',
        resolutions: 'Resolutions',
        credits: 'Credits / Image (1K / 2K / 4K)',
        maxRefs: 'Max Refs',
        note: 'Catalog Note',
      },
      imageCreditsNote: 'Note: GPT Image 2 4K supports 16:9, 9:16, 2:1, 1:2, 21:9, and 9:21 ratios; other ratios generate and settle at 2K (6 credits).',
      videoHeading: 'Video Generation & Video Replication',
      emailHeading: 'Email Assistant Models',
      emailNote: `Supports ${MARKETING_CATALOG.emailLanguageCount} languages (Chinese, English, Japanese, French, German, Spanish, Portuguese, Italian), billed only on successful completion.`,
      perImageUnit: 'cr / image',
    },
    creditsSection: {
      title: 'Free allowances and billing',
      lead: 'Start with free starter credits and zero-credit local utilities — no recurring subscriptions or hidden fees.',
      freeColumnTitle: 'Free Starter Allowances & 0-Credit Utilities',
      freeItems: [
        {
          badge: `${MARKETING_CATALOG.initialCredits} Credits`,
          title: `${MARKETING_CATALOG.initialCredits} free credits upon registration`,
          description: 'Use your starter credits to try Image Studio, Free Canvas, E-Commerce Suite, and Email Assistant.',
        },
        {
          badge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} / Month`,
          title: `${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals every month`,
          description: `Resets monthly in Asia/Shanghai time (${MARKETING_CATALOG.syncPrices.bgRemove} credit/image thereafter). Switching between transparent PNG and solid background runs locally at 0 extra cost.`,
        },
        {
          badge: '0 Credits',
          title: 'Local utilities & suite exports cost 0 credits',
          description: 'Browser-local Watermark, Padding Fill / Smart Crop Aspect Ratio, Resize → Watermark Pipeline, and E-Commerce Suite text editing + ZIP export cost zero credits.',
        },
      ],
      rulesColumnTitle: 'Pay-Per-Success & Automatic Refunds',
      rulesList: [
        {
          label: 'Upfront Cost Preview',
          value: 'Exact quote before run',
          detail: 'Every generate button states the exact credit reserve upfront. Multi-image runs settle only for outputs that actually succeed.',
        },
        {
          label: 'Failed / Timed-Out Tasks',
          value: '100% auto-refund',
          detail: 'If an AI provider call fails or times out, reserved credits automatically return to your balance with an entry in your credit ledger.',
        },
        {
          label: 'Sync Editing Tools',
          value: `${MARKETING_CATALOG.syncPrices.erase} / ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} credits`,
          detail: `Erase costs ${MARKETING_CATALOG.syncPrices.erase} credits/run, Inpaint costs ${MARKETING_CATALOG.syncPrices.repaint} credits/run, and Outpaint costs ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} credits/run depending on expansion passes.`,
        },
        {
          label: 'No Recurring Subscriptions',
          value: 'Pay as you use',
          detail: 'No monthly subscription lock-in; use free monthly cutouts, zero-credit local tools, and credits on demand.',
        },
      ],
    },
    faqSection: {
      title: 'Frequently Asked Questions',
      lead: 'Straight answers on free allowances, credit settlement, local privacy tools, and account access.',
      items: [
        {
          question: 'What can I try for free after signing up?',
          answer: `Every new account receives ${MARKETING_CATALOG.initialCredits} starter credits for Image Studio, Free Canvas, E-Commerce Suite, and Email Assistant, plus ${MARKETING_CATALOG.bgRemoveMonthlyFree} free Background Removals per month and unlimited 0-credit local Watermark and basic Aspect Ratio tools.`,
        },
        {
          question: 'Are credits charged when a generation task fails or times out?',
          answer: 'No. Credits are reserved upfront and settled only for successful outputs. Any failed or timed-out generation automatically refunds the unused credits back to your ledger.',
        },
        {
          question: 'When do my free background removals reset?',
          answer: `The ${MARKETING_CATALOG.bgRemoveMonthlyFree} monthly free cutouts reset on the 1st of each month in Asia/Shanghai time. Additional cutouts cost ${MARKETING_CATALOG.syncPrices.bgRemove} credit per image, and switching output background colors runs locally for free.`,
        },
        {
          question: 'Which tools run purely locally without uploading images?',
          answer: 'Batch Watermark, Padding Fill mode in Aspect Ratio, and local Resize → Watermark Pipeline runs process images directly inside your browser and never upload files or consume credits.',
        },
        {
          question: 'What does the E-Commerce Suite include?',
          answer: `The E-Commerce Suite organizes ${MARKETING_CATALOG.ecommerceSlots} standard listing slots (Main, Scene, Secondary, Feature, Size, Detail, Use), links confirmed product specs to editable callout layers, runs an Amazon US compliance precheck, and exports single images or a full ZIP package at 0 credits.`,
        },
        {
          question: 'Can I sign in with an existing ContentUp account?',
          answer: 'Yes. PixelsAI shares unified authentication with ContentUp — sign in with your existing email or Google account to open your /dashboard workbench.',
        },
      ],
    },
    bottomCta: {
      title: 'Start with your first product photo',
      lead: `Register for ${MARKETING_CATALOG.initialCredits} starter credits and ${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals every month.`,
      primaryGuest: 'Create Free Account',
      primaryAuthed: 'Open Workbench',
      secondary: 'Sign in',
    },
    footer: {
      summary: 'PixelsAI — AI Visual & E-Commerce Creative Workbench for product photo retouching, infinite canvas & video replication, 7-slot e-commerce suites, batch utilities, and cross-border emails.',
      columns: [
        {
          heading: 'Workbench',
          links: [
            { label: 'Get Started', href: '/register' },
            { label: 'Sign in', href: '/login' },
            { label: 'Open Workbench', href: '/dashboard' },
          ],
        },
        {
          heading: 'Resources',
          links: [
            { label: 'About', href: '/about' },
            { label: 'Privacy Policy', href: '/privacy' },
            { label: '简体中文版', href: '/', targetLocale: 'zh-CN' },
          ],
        },
      ],
      copyright: 'PixelsAI · AI Visual & E-Commerce Creative Workbench',
    },
  },
}
