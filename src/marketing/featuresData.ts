import { MARKETING_CATALOG } from './catalog.js'
import type { MarketingLocale } from './copy.js'
import type { FeatureSlug } from './featureSlugs.js'

const IMAGE_MODEL_COUNT = MARKETING_CATALOG.imageModels.length
const VIDEO_MODEL_COUNT = MARKETING_CATALOG.videoGenerationModels.length

export interface FeatureFaq {
  question: string
  answer: string
}

export interface FeatureHelpLink {
  slug: string
  label: string
  summary: string
}

export interface FeatureWorkflowStep {
  step: string
  title: string
  detail: string
}

export interface FeatureDetailContent {
  slug: FeatureSlug
  eyebrow: string
  navLabel: string
  cardTitle: string
  cardSummary: string
  cardBadge: string
  cardHighlights: string[]
  authedRoute: string
  authedCtaLabel: string
  guestCtaLabel: string
  seo: {
    title: string
    description: string
    ogImageAlt: string
    appDescription: string
    featureList: string[]
  }
  hero: {
    title: string
    lead: string
    highlights: string[]
    secondaryLabel: string
    secondaryHref: string
    secondaryIsTry?: boolean
  }
  stepsTitle: string
  steps: FeatureWorkflowStep[]
  faqs: FeatureFaq[]
  relatedHelp: FeatureHelpLink[]
  bottomCta: {
    title: string
    lead: string
  }
}

export interface FeaturesIndexCopy {
  seo: {
    title: string
    description: string
    ogImageAlt: string
  }
  hero: {
    eyebrow: string
    title: string
    lead: string
    primaryGuest: string
    primaryAuthed: string
    tryCta: string
  }
  gridTitle: string
  gridLead: string
  tryBanner: {
    badge: string
    title: string
    lead: string
    bullets: string[]
    ctaLabel: string
  }
  faqTitle: string
  faqs: FeatureFaq[]
  bottomCta: {
    title: string
    lead: string
    primaryGuest: string
    primaryAuthed: string
    pricingLabel: string
  }
}

export const EMAIL_LANG_EN_LABELS: Record<string, string> = {
  zh: 'Chinese',
  en: 'English',
  ja: 'Japanese',
  fr: 'French',
  de: 'German',
  es: 'Spanish',
  pt: 'Portuguese',
  it: 'Italian',
}

export const STUDIO_TOOLS_COPY: Record<MarketingLocale, Array<{ name: string; billing: string; detail: string }>> = {
  'zh-CN': [
    { name: '智能编辑', billing: '按模型与分辨率计费', detail: '用自然语言换背景、换材质或调整画面局部，支持多图参考与保真约束。' },
    { name: '重新打光', billing: '按模型与分辨率计费', detail: '罗盘选定主光方向、软光/硬光质感与冷暖色温，支持正面光与逆光。' },
    { name: '智能消除', billing: `${MARKETING_CATALOG.syncPrices.erase} 积分 / 次`, detail: '画笔涂抹或智能选区一键选中路人、杂物与水印，AI 自动无痕补齐背景。' },
    { name: '局部重绘', billing: `${MARKETING_CATALOG.syncPrices.repaint} 积分 / 次`, detail: '使用通义万相 2.1 图像编辑模型，严格按原图尺寸在蒙版选区内重绘目标内容。' },
    { name: '图片裂变', billing: '按模型与分辨率计费', detail: '保留主体结构快速衍生多个构图或场景候选版本，适合上新测款。' },
    { name: '场景融合', billing: '按模型与分辨率计费', detail: '上传商品主图与背景场景图，1:1 保留商品文字与形状融入新环境。' },
    { name: '智能扩图', billing: `${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} 积分 / 次`, detail: '支持自由扩展、平台比例与平台精确尺寸 3 种目标，最多 2 轮扩展。' },
    { name: '细节精修', billing: '按模型与分辨率计费', detail: '支持去瑕疵、提亮、边缘锐化与统一质感多选精修，直接回填电商套图版本。' },
  ],
  en: [
    { name: 'Smart Edit', billing: 'Model & resolution rate', detail: 'Swap backgrounds, materials, or scene elements via natural-language prompts with reference images.' },
    { name: 'Relight', billing: 'Model & resolution rate', detail: 'Dial in main light compass angle, soft/hard shadow quality, color temperature, and front/back light.' },
    { name: 'Erase', billing: `${MARKETING_CATALOG.syncPrices.erase} credits / run`, detail: 'Brush over unwanted props or blemishes, or use Smart Select to outline whole objects cleanly.' },
    { name: 'Inpaint', billing: `${MARKETING_CATALOG.syncPrices.repaint} credits / run`, detail: 'Powered by Wanx 2.1 Image Edit; outputs match source pixel dimensions inside your masked selection.' },
    { name: 'Variation', billing: 'Model & resolution rate', detail: 'Generate multiple fresh compositions around a hero SKU while preserving product fidelity.' },
    { name: 'Fusion', billing: 'Model & resolution rate', detail: 'Combine a product shot and a reference background photo while protecting logos and surface details.' },
    { name: 'Outpaint', billing: `${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} credits / run`, detail: 'Free expand, platform ratio, or exact marketplace canvas sizing across 1–2 expansion passes.' },
    { name: 'Retouch', billing: 'Model & resolution rate', detail: 'Multi-select blemish cleanup, brightening, edge sharpening, and texture unification.' },
  ],
}

export const SUITE_SLOTS_COPY: Record<MarketingLocale, Record<string, { code: string; label: string; desc: string }>> = {
  'zh-CN': {
    main: { code: '01', label: '主图白底', desc: '纯白底居中主体展示，Amazon 美国站主图默认锁定无叠加图层。' },
    scene: { code: '02', label: '场景图', desc: '真实家居/使用环境光影代入，呈现商品陈列与空间感。' },
    secondary: { code: '03', label: '副图视角', desc: '多角度外观与配套组件补充，强化商品完整认知。' },
    feature: { code: '04', label: '核心卖点', desc: '结合已确认卖点事实生成构图留白，便于叠加卖点标题。' },
    size: { code: '05', label: '尺寸标注', desc: '直接引用已确认尺寸或容量规格，在画板上拖拽尺寸标注线与数字标签。' },
    detail: { code: '06', label: '材质细节', desc: '微距特写呈现表面工艺、接口纹理与关键做工细节。' },
    use: { code: '07', label: '使用示例', desc: '展示实际收纳、使用方式或容量对比，降低买家理解成本。' },
  },
  en: {
    main: { code: '01', label: 'Main White', desc: 'Clean centered white-background hero slot; Amazon US Main keeps zero overlay layers.' },
    scene: { code: '02', label: 'Lifestyle Scene', desc: 'Natural room and surface lighting showing realistic placement and scale.' },
    secondary: { code: '03', label: 'Secondary Angle', desc: 'Alternate angles and included accessories for complete product coverage.' },
    feature: { code: '04', label: 'Core Features', desc: 'Structured composition with breathing room for confirmed benefit callouts.' },
    size: { code: '05', label: 'Dimensions & Specs', desc: 'Binds confirmed dimension/capacity facts to draggable callout lines and labels.' },
    detail: { code: '06', label: 'Material Details', desc: 'Close-up macro framing highlighting finish, hardware, and build quality.' },
    use: { code: '07', label: 'In Use', desc: 'Demonstrates daily handling, storage capacity, or real-world usage context.' },
  },
}

export const FEATURES_INDEX_COPY: Record<MarketingLocale, FeaturesIndexCopy> = {
  'zh-CN': {
    seo: {
      title: '垂直场景专题与 AI 工作流总览 · AIGC 工作台 · PixelsAI',
      description: `深入查看 AIGC 工作台 · PixelsAI 六大垂直创作工作流：AI 商品图精修、7 槽位电商套图、每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费智能抠图与本地工具箱、自由画布、720p 短视频复刻与 ${MARKETING_CATALOG.emailLanguageCount} 语种外贸邮件助手。`,
      ogImageAlt: 'AIGC 工作台 · PixelsAI 垂直场景专题总览',
    },
    hero: {
      eyebrow: 'WORKFLOW MATRIX · 垂直场景专题',
      title: '按业务场景拆解的高效 AI 创作工作流',
      lead: '覆盖商品图精修、7 槽位电商套图、智能抠图与本地工具箱、自由画布、720p 短视频复刻与外贸邮件助手。每项能力均同步工作台真实模型与积分规则，提交前明示所需积分。',
      primaryGuest: `注册领 ${MARKETING_CATALOG.initialCredits} 积分`,
      primaryAuthed: '进入工作台',
      tryCta: '免登录试玩本地工具 (0 积分)',
    },
    gridTitle: '6 大核心垂直工作流专题',
    gridLead: '选择你的高频工作流，查看完整操作链路、真实模型支持、计费规则与常见实操要点。',
    tryBanner: {
      badge: '无需登录 · 0 上传 · 0 积分',
      title: '想先亲手体验工具？立即打开纯本地免登录试玩台',
      lead: '直接使用浏览器 HTML5 Canvas 2D 运行电商隐私水印与主流平台尺寸比例转换，图片不离开本机，导出完全免费。',
      bullets: [
        '内置商品示例图，也支持拖入本地 JPG / PNG / WebP（≤ 20 MB）',
        '单点 / 平铺水印与 Amazon / Temu / Shopee / 抖音常用比例一键下载',
        '需要 AI 批量抠图（每月前 20 张免费）或 7 槽位电商套图时再注册领取 30 积分',
      ],
      ctaLabel: '立即免登录本地试玩',
    },
    faqTitle: '工作流与账户常见问题',
    faqs: [
      {
        question: '一个账号可以使用全部 6 大工作流吗？',
        answer: `是的。注册后即可获赠 ${MARKETING_CATALOG.initialCredits} 积分并共享使用图片工作站、电商套图、批量工具箱、自由画布（含视频复刻）与外贸邮件助手，无需为单个工具重复订阅。`,
      },
      {
        question: '没有注册前可以先体验哪些功能？',
        answer: '你可以免登录打开 /try 纯本地试玩页，直接使用基于浏览器 Canvas 2D 的隐私加水印和电商尺寸比例转换并免费下载成品，图片不会上传至任何服务器。',
      },
      {
        question: '失败的任务会消耗积分吗？',
        answer: '不会。云端生成任务提交前会明确标示预扣积分，结算时仅扣除实际成功产出对应的积分；失败或超时会自动全额退回账户余额。',
      },
    ],
    bottomCta: {
      title: '在同一个工作台里跑通从商品视觉到外贸沟通的每一步',
      lead: `新账号赠送 ${MARKETING_CATALOG.initialCredits} 积分，智能抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费，纯本地工具长期 0 积分。`,
      primaryGuest: '免费注册并开始',
      primaryAuthed: '打开创作工作台',
      pricingLabel: '查看透明积分与试算',
    },
  },
  en: {
    seo: {
      title: 'Vertical Workflows & Feature Guides · PixelsAI',
      description: `Explore all 6 PixelsAI creative workflows: AI Product Photo Studio, 7-Slot E-Commerce Suite, ${MARKETING_CATALOG.bgRemoveMonthlyFree} Free Monthly Cutouts & Local Toolbox, Free Canvas, 720p Video Replication, and ${MARKETING_CATALOG.emailLanguageCount}-Language Email Assistant.`,
      ogImageAlt: 'PixelsAI Vertical Workflows & Feature Guides',
    },
    hero: {
      eyebrow: 'WORKFLOW MATRIX · FEATURE GUIDES',
      title: 'Six Purpose-Built Workflows from Product Photo to Outreach',
      lead: 'Explore exact toolchains, supported AI models, transparent per-run credits, and 0-credit browser-local utilities across every module inside PixelsAI.',
      primaryGuest: `Start with ${MARKETING_CATALOG.initialCredits} Free Credits`,
      primaryAuthed: 'Open Workbench',
      tryCta: 'Try Local Tools Free (No Login)',
    },
    gridTitle: '6 Vertical Workflow Pages',
    gridLead: 'Open any workflow below for step-by-step specs, live catalog pricing, compliance details, and related documentation.',
    tryBanner: {
      badge: 'NO LOGIN · 0 UPLOADS · 0 CREDITS',
      title: 'Test browser-local Watermark & Aspect Ratio before signing up',
      lead: 'Runs 100% inside your browser using native HTML5 Canvas 2D. Your images never leave your device and exports are completely free.',
      bullets: [
        'Load built-in studio samples or drop local JPG / PNG / WebP files up to 20 MB',
        'Preview single/tiled watermarks and 1:1, 4:5, 3:4, 16:9, 9:16 marketplace sizes live',
        'Register when ready for 30 starter credits, 20 free monthly cutouts, and 7-slot suites',
      ],
      ctaLabel: 'Launch Local Playground',
    },
    faqTitle: 'Workflow & Account FAQ',
    faqs: [
      {
        question: 'Does one PixelsAI account unlock all 6 workflows?',
        answer: `Yes. Every account starts with ${MARKETING_CATALOG.initialCredits} welcome credits usable across Image Studio, E-Commerce Suite, Batch Toolbox, Free Canvas (including Video Replication), and Email Assistant.`,
      },
      {
        question: 'What can I test without creating an account?',
        answer: 'Open /en/try anytime to run single-image Watermark and Aspect Ratio Resize (Padding Fill or Center Crop) directly in browser Canvas 2D with zero uploads and free exports.',
      },
      {
        question: 'Do failed or timed-out runs cost credits?',
        answer: 'No. Credits reserve upfront at the quoted amount and settle strictly for successful outputs; failed or timed-out runs automatically refund back to your balance.',
      },
    ],
    bottomCta: {
      title: 'Move seamlessly from studio visuals to marketplace bundles and outreach',
      lead: `Register for ${MARKETING_CATALOG.initialCredits} starter credits, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly cutouts, and unlimited 0-credit local utilities.`,
      primaryGuest: 'Create Free Account',
      primaryAuthed: 'Open Workbench',
      pricingLabel: 'View Pricing & Estimator',
    },
  },
}

export const FEATURES_DETAIL_COPY: Record<MarketingLocale, Record<FeatureSlug, FeatureDetailContent>> = {
  'zh-CN': {
    'ai-product-photo': {
      slug: 'ai-product-photo',
      eyebrow: 'IMAGE STUDIO · /image-workstation',
      navLabel: 'AI 商品图精修',
      cardTitle: 'AI 商品图与棚拍精修',
      cardSummary: `集齐智能编辑、重新打光、消除、重绘、裂变、融合、扩图与精修 8 大工具，接入 ${IMAGE_MODEL_COUNT} 款图像模型与滑块对比预览。`,
      cardBadge: `8 大工具 · ${IMAGE_MODEL_COUNT} 款模型`,
      cardHighlights: ['Before/After 实时对比', '最高支持 4K 与 10 张参考图', '同步消除/重绘失败退积分'],
      authedRoute: '/image-workstation',
      authedCtaLabel: '进入图片工作站',
      guestCtaLabel: `注册领 ${MARKETING_CATALOG.initialCredits} 积分精修商品图`,
      seo: {
        title: 'AI 商品图与棚拍精修（8 大修图工具）· AIGC 工作台 · PixelsAI',
        description: `使用 PixelsAI 图片工作站 8 大专业修图工具（智能编辑、重新打光、消除、重绘、裂变、融合、扩图、精修）与 ${IMAGE_MODEL_COUNT} 款图像模型完成高质量电商商品图，提交前明示积分，失败自动退回。`,
        ogImageAlt: 'AIGC 工作台 · PixelsAI AI 商品图与棚拍精修专题',
        appDescription: '集成智能编辑、罗盘重新打光、消除、局部重绘、裂变、场景融合、扩图与细节精修的在线 AI 商品图工作站。',
        featureList: [
          '图片工作站 8 大专用工具覆盖棚拍换景、罗盘打光、涂抹消除与局部重绘',
          `接入 GPT Image 2 / 2.6、Qwen Image 2.0 / 3.0、Nano Banana 2.1 / 3、DeepSeek Seedream 5.0`,
          '支持 1K / 2K / 4K 分辨率与最多 10 张参考图，提交前明示单价并支持失败退积分',
        ],
      },
      hero: {
        title: '把日常桌面实拍变成统一棚拍光影的商品图',
        lead: '图片工作站内置 8 项专业单图与多图精修能力：罗盘选定主光方向重新打光、智能选区一键选中商品消除杂物、1:1 保真融合新场景，并支持与电商套图工作台无缝回填。',
        highlights: ['单图上限 20 MB', '支持 1K / 2K / 4K', '多图按实际成功结算'],
        secondaryLabel: '查看透明单价',
        secondaryHref: '/pricing#image-models',
      },
      stepsTitle: '标准商品图精修三步链路',
      steps: [
        { step: '01', title: '选择对应精修工具并上传原图', detail: '选图时即在前端校验 ≤ 20 MB，消除与重绘支持「智能选区」点选商品轮廓。' },
        { step: '02', title: '调节光影罗盘、模型或分辨率', detail: '底部按钮实时展示「生成 N 张 · X 积分」，部分比例 4K 自动说明对应结算档位。' },
        { step: '03', title: '滑块对比验收或回填套图版本', detail: '支持与原图并排滑块比对、存入「我的资产」，或直接作为电商套图槽位新版本保存。' },
      ],
      faqs: [
        {
          question: '图片工作站的 8 个工具分别是如何计费的？',
          answer: `消除固定 ${MARKETING_CATALOG.syncPrices.erase} 积分/次，局部重绘固定 ${MARKETING_CATALOG.syncPrices.repaint} 积分/次，智能扩图按扩展轮次 ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} 积分/次；其余 5 项工具按所选图像模型、分辨率和实际成功张数计费。`,
        },
        {
          question: '场景融合与重新打光会改变商品原来的印刷文字和外形吗？',
          answer: '融合模式会在后台约束商品保真，仅抽取第二张场景图的背景光影与氛围；重新打光仅调整环境光源质感与色温，保留商品本身色彩与结构。',
        },
        {
          question: '如果一次生成多张候选图，有几张失败怎么结算？',
          answer: '提交时按请求数量预扣积分，最终只按实际成功生成的张数扣费，失败张数对应的积分会自动退回到你的账户余额。',
        },
      ],
      relatedHelp: [
        { slug: 'workstation', label: '图片工作站使用指南', summary: '了解 8 大工具用法、罗盘重打光图例、智能选区与提示词编写要点。' },
        { slug: 'credits', label: '模型目录与积分规则', summary: `核对 ${IMAGE_MODEL_COUNT} 款图像模型参考图上限、分辨率档位与退款保障机制。` },
      ],
      bottomCta: {
        title: `领 ${MARKETING_CATALOG.initialCredits} 免费积分，立刻测试棚拍重打光与换景`,
        lead: '注册后即可在图片工作站使用全部 8 个精修工具，未成功出图自动退还积分。',
      },
    },
    'ecommerce-suite': {
      slug: 'ecommerce-suite',
      eyebrow: 'E-COMMERCE SUITE · /ecommerce',
      navLabel: '7 槽位电商套图',
      cardTitle: '7 槽位电商套图工作台',
      cardSummary: '从单张商品主图与已确认规格出发，统一规划 7 大标准槽位、单槽/整套异步出图、图层微调、Amazon 预检与 0 积分 ZIP 导出。',
      cardBadge: '7 槽位 · 0 积分导出',
      cardHighlights: ['单槽位 + 整套后台队列', '规格标注绑定与非破坏式版本', 'Amazon 美国站合规预检'],
      authedRoute: '/ecommerce',
      authedCtaLabel: '打开电商套图工作台',
      guestCtaLabel: `注册领 ${MARKETING_CATALOG.initialCredits} 积分建套图`,
      seo: {
        title: '7 槽位电商套图工作台与 Amazon 合规预检 · AIGC 工作台 · PixelsAI',
        description: '在 PixelsAI 电商套图工作台规划主图白底、场景图、副图视角、核心卖点、尺寸标注、材质细节与使用示例 7 个标准槽位，支持单槽位与整套异步生成、Amazon 美国站预检与 0 积分 ZIP 导出。',
        ogImageAlt: 'AIGC 工作台 · PixelsAI 7 槽位电商套图工作台专题',
        appDescription: '支持 7 标准槽位规划、已确认规格标注、Amazon 美国站合规预检与 0 积分 ZIP 打包导出的电商套图工作台。',
        featureList: [
          '7 个标准电商槽位（主图、场景、副图、卖点、尺寸、细节、使用）结构化编排',
          '支持单槽位重生成与整套后台异步队列生成，离线关页仍继续执行',
          '文字排版、规格标注图层微调、Amazon 美国站合规预检与全套 ZIP 打包均为 0 积分',
        ],
      },
      hero: {
        title: '一张商品主体图，结构化产出一整套 7 槽位详情视觉',
        lead: '从主图白底、场景代入、卖点表达到尺寸标注和细节微距，用同一份已确认商品规格贯穿全套 7 个槽位，并在导出前提供可核验的 Amazon 美国站合规预检。',
        highlights: ['7 标准槽位自由勾选', '文字与底图非破坏分离', '预检与 ZIP 导出 0 积分'],
        secondaryLabel: '查看套图帮助手册',
        secondaryHref: '/help/ecommerce-suite',
      },
      stepsTitle: '套图创建到合规导出五步流程',
      steps: [
        { step: '01', title: '上传主图并确认规格与卖点', detail: '上传 ≤ 20 MB 主体图与可选细节参考图，配置类目（家居家具/厨房餐饮/收纳家纺）与已确认尺寸/材质参数。' },
        { step: '02', title: '单槽位微调或整套异步批量生成', detail: '7 槽位独立指示就绪/运行中/失败状态；整套生成由服务端队列异步推进，仅对成功槽位结算积分。' },
        { step: '03', title: '0 积分图层排版、预检与 ZIP 打包', detail: '引用已确认规格拖拽尺寸标注线，运行 Amazon 美国站自动+人工复核预检，一键下载全套 ZIP。' },
      ],
      faqs: [
        {
          question: '电商套图工作台哪些环节收费、哪些环节 0 积分？',
          answer: '仅在调用 AI 生成槽位底图或送往图片工作站精修时按所选模型与分辨率计费；新建项目、规格管理、画板文字/尺寸标注微调、历史版本切换、Amazon 合规预检和 ZIP 打包导出全部为 0 积分。',
        },
        {
          question: 'Amazon 美国站合规预检能自动检查哪些项，为什么还有人工复核项？',
          answer: '系统会自动严格检查最长边像素范围（500–10000px）、JPEG/PNG 格式、主图零文字图层及纯白背景铺底；而主图白底主体占比、具体二级类目规则、底图是否有杂物水印等缺乏可靠自动证据的项目会诚实标为「需人工核对」，不会冒充已通过。',
        },
        {
          question: '整套批量生成期间关闭页面会中断吗？',
          answer: '不会。批量批次在服务端持久排队并逐槽位落地版本指针，重新打开工作台即可查看最新槽位状态与产物。',
        },
      ],
      relatedHelp: [
        { slug: 'ecommerce-suite', label: '电商套图使用指南', summary: '完整查看新建向导、7 槽位状态灯、版本固化与 ZIP 导出步骤。' },
        { slug: 'workstation', label: '图片工作站精修联动', summary: '了解如何把单槽位底图送入工作站消除或重打光后无损回填。' },
      ],
      bottomCta: {
        title: '立即在电商套图工作台规划你的下一个上架系列',
        lead: `注册赠送 ${MARKETING_CATALOG.initialCredits} 积分可用于槽位 AI 生成，所有图层微调与 ZIP 打包均为 0 积分。`,
      },
    },
    'bg-remove-toolbox': {
      slug: 'bg-remove-toolbox',
      eyebrow: 'BATCH TOOLBOX · /toolbox',
      navLabel: '抠图与批量工具箱',
      cardTitle: '批量智能抠图与纯本地电商工具箱',
      cardSummary: `智能抠图每月上海时间前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费（超出 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张），叠加纯本地 0 积分水印、转比例与流水线。`,
      cardBadge: `每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费`,
      cardHighlights: [`上海时间每月 1 日重置 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张`, '本地水印/留白/裁剪 0 积分', '提供免登录单图纯本地试玩'],
      authedRoute: '/toolbox/bg-remove',
      authedCtaLabel: '打开批量工具箱',
      guestCtaLabel: `注册领 ${MARKETING_CATALOG.initialCredits} 积分 + 每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张抠图`,
      seo: {
        title: '批量智能抠图（每月前 20 张免费）与 0 积分电商工具箱 · AIGC 工作台 · PixelsAI',
        description: `PixelsAI 批量工具箱集成智能抠图（上海时间每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费，超出 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张）、纯本地 0 积分加水印、电商平台转比例与流水线。无需登录即可在 /try 试用单图水印与转比例。`,
        ogImageAlt: 'AIGC 工作台 · PixelsAI 批量智能抠图与本地工具箱专题',
        appDescription: '包含每月 20 张免费批量智能抠图、0 积分浏览器本地加水印、平台尺寸转比例与流水线的电商批量工具箱。',
        featureList: [
          '批量智能抠图每批最多 20 张（≤ 150 MB），每月上海时间前 20 张免费、超出 1 积分/张',
          '纯本地加水印、留白填充/智能裁剪转比例与流水线在浏览器本地运行，0 上传、0 积分',
          '免登录即可在 /try 体验单图加水印与主流平台比例转换并免费下载',
        ],
      },
      hero: {
        title: '每月 20 张免费智能抠图，加上完全本机运行的 0 积分工具箱',
        lead: '批量把实拍商品图分割为透明 PNG 并自由切换纯色背景；日常尺寸适配、加隐私水印与「转比例 → 加水印」流水线全部在本地浏览器运行，不上传原图、不扣积分。',
        highlights: [`每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费抠图`, '超出仅 1 积分/张', '本地水印/裁剪 0 积分'],
        secondaryLabel: '免登录先试本地水印与转比例',
        secondaryHref: '/try',
        secondaryIsTry: true,
      },
      stepsTitle: '从抠图透明底到多平台尺寸上架',
      steps: [
        { step: '01', title: '批量拖入多张商品图进行智能抠图', detail: '单张 ≤ 20 MB、整批最多 20 张 / 150 MB；结果页本地切换透明 PNG 与纯色背景不重复扣费。' },
        { step: '02', title: '按 Amazon / Temu / Shopee / 抖音尺寸转比例', detail: '支持留白填充与智能裁剪两种 0 积分本地模式；也可按需切换至 AI 扩图扩展背景。' },
        { step: '03', title: '本机 0 上传加水印并打包导出', detail: '使用工具箱「流水线」一次串联转比例与加水印，处理期间不消耗任何积分。' },
      ],
      faqs: [
        {
          question: '智能抠图每月 20 张免费额度按什么时区重置？',
          answer: `系统按上海时间（Asia/Shanghai）每月 1 日自动重置 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费抠图额度，页面会实时显示「本月还可免费抠图 N 张」。超出后仅需 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张。`,
        },
        {
          question: '转比例工具支持哪些模式收费与否？',
          answer: '「留白填充」与「智能裁剪」完全在浏览器本地完成，长期 0 积分；仅当你主动选择「AI 扩图」补全延伸画面时按轮次收费（5–10 积分/次）。',
        },
        {
          question: '不注册账号可以直接试用本地水印和转比例吗？',
          answer: '可以！直接打开免登录试玩台（/try），即可在本地 Canvas 2D 中实时测试隐私水印与电商尺寸转换并免费导出单张成品。',
        },
      ],
      relatedHelp: [
        { slug: 'bg-remove', label: '智能抠图使用指南', summary: '查看批量上限、边缘处理建议与免费额度重置说明。' },
        { slug: 'toolbox', label: '批量工具箱完整指南', summary: '了解加水印、转比例和流水线批处理的全部参数细节。' },
      ],
      bottomCta: {
        title: '先去免登录试玩台体验本机导出，或注册解锁批量抠图',
        lead: `新用户即享每月 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费智能抠图与 ${MARKETING_CATALOG.initialCredits} 积分，批量水印与基础转比例永久 0 积分。`,
      },
    },
    'free-canvas': {
      slug: 'free-canvas',
      eyebrow: 'FREE CANVAS · /canvas',
      navLabel: '自由画布与生图生视频',
      cardTitle: '无限自由画布与多模型生图 / 生视频',
      cardSummary: `在自由画布上整合 ${IMAGE_MODEL_COUNT} 款图像模型文生图、多图裂变与 Seedance 2.0 fast / MiniMax H3 / HappyWan / Kling 4.5 Preview 视频生成，成片保留 30 天。`,
      cardBadge: `${IMAGE_MODEL_COUNT} 图像模型 + ${VIDEO_MODEL_COUNT} 视频引擎`,
      cardHighlights: ['1280×720 无限扩展画布 + 图层栈', '支持文生视频与图生视频', '视频资产保留 30 天'],
      authedRoute: '/canvas',
      authedCtaLabel: '打开自由画布',
      guestCtaLabel: `注册领 ${MARKETING_CATALOG.initialCredits} 积分体验自由画布`,
      seo: {
        title: '无限自由画布、多模型文生图与 Seedance / MiniMax / HappyWan / Kling 视频生成 · AIGC 工作台 · PixelsAI',
        description: `PixelsAI 自由画布把 ${IMAGE_MODEL_COUNT} 款图像模型文生图、灵感参考裂变、Seedance 2.0 fast、MiniMax H3、HappyWan 与 Kling 4.5 Preview 文生视频/图生视频集成在同一画布中，支持快捷键整理、图层栈管理与 30 天视频资产留存。`,
        ogImageAlt: 'AIGC 工作台 · PixelsAI 自由画布与多模型生图生视频专题',
        appDescription: `支持自由拖拽排版、${IMAGE_MODEL_COUNT} 款模型文生图、Seedance 2.0 fast、MiniMax H3、HappyWan 与 Kling 4.5 Preview 视频生成的在线自由画布工作台。`,
        featureList: [
          '支持拖入图片、⌘D 0 积分复制、对齐参考线、多层叠放与来源虚线溯源',
          `接入 ${IMAGE_MODEL_COUNT} 款图像模型文生图与 1K / 2K / 4K 画幅选择`,
          '内置 Seedance 2.0 fast（720p）、MiniMax H3（768p / 2K）、HappyWan（720p / 1080p）与 Kling 4.5 Preview（480p / 1080p）文生视频及图生视频',
        ],
      },
      hero: {
        title: '在一块自由画布上完成概念发散、多图对照与动态视频生成',
        lead: `从空白画布的提示词灵感卡片起步，并排比较 ${IMAGE_MODEL_COUNT} 款图像模型产出，再直接选中画布上的任意商品静帧发起 Seedance 2.0 fast、MiniMax H3、HappyWan 或 Kling 4.5 Preview 图生视频。`,
        highlights: ['虚线连接生成溯源', '支持多选与图层面板', '视频成品留存 30 天'],
        secondaryLabel: '查看 720p 视频复刻专题',
        secondaryHref: '/features/video-replication',
      },
      stepsTitle: '自由画布从文生图到视频成品三步曲',
      steps: [
        { step: '01', title: '文生图或从系统/资产库拖入素材', detail: '画幅比例仅影响本次生成输出，工作面始终保留多图并排对比的自由空间。' },
        { step: '02', title: '筛选节点发起裂变或图生视频', detail: '选中图片直接作为首帧图生成 5 秒或 10 秒视频，Seedance 与 HappyWan 支持可选音频开关，MiniMax H3 与 Kling 4.5 Preview 自带原生音频。' },
        { step: '03', title: '在画布与「我的资产」中下载复用', detail: '生成视频在资产库留存 30 天，且可点击「用作复刻参考」直接进入视频复刻流程。' },
      ],
      faqs: [
        {
          question: '自由画布支持哪些快捷键与排布操作？',
          answer: '支持滚轮平移、⌘/Ctrl + 滚轮缩放、空格拖拽画布、⌘D 就地复制（0 积分）、方向键 1px/10px 微调、⌘]/⌘[ 调整叠放层级，并内置图层列表抽屉防遮挡丢失。',
        },
        {
          question: '图生视频时画面比例如何确定？',
          answer: '选择图生视频时以选中的图片节点作为首帧参考并匹配原图比例；MiniMax H3 支持 768p 与 2K 两档输出，HappyWan 支持 720p 与 1080p 两档输出，Kling 4.5 Preview 支持 480p 与 1080p 两档输出并自带原生音频，Seedance 2.0 fast 输出 720p 并可选开启音频。',
        },
        {
          question: '如何确保不会因为模型维护影响已提交任务？',
          answer: '若个别模型在当前环境暂未启用，画布会明确提示并可切换其他可用模型；已提交的后台任务仍按提交时的原模型继续推进与结算。',
        },
      ],
      relatedHelp: [
        { slug: 'canvas', label: '自由画布使用指南', summary: '查阅快捷键清单、图层管理、视频生成与视频复刻操作细节。' },
        { slug: 'credits', label: '模型目录与视频计费', summary: '核对图像与视频各分辨率和时长档位的确切积分数。' },
      ],
      bottomCta: {
        title: '在自由画布中串联静帧生图与商品短视频',
        lead: `注册领取 ${MARKETING_CATALOG.initialCredits} 欢迎积分，在画布中直接对比多模型产出，失败任务自动退回积分。`,
      },
    },
    'video-replication': {
      slug: 'video-replication',
      eyebrow: 'VIDEO REPLICATION · /canvas/video-replication',
      navLabel: '720p 短视频复刻',
      cardTitle: '电商 720p 短视频复刻',
      cardSummary: '传入 2–15 秒爆款参考视频与可选商品首帧图，输出 4–15 秒 720p 成片；提交前展示 3×3 档位精确报价。',
      cardBadge: '720p · 3×3 矩阵报价',
      cardHighlights: ['2–15s 参考视频 → 4–15s 成片', '支持 9:16 / 16:9 / 1:1', '成片保留 30 天 · 失败退积分'],
      authedRoute: '/canvas/video-replication',
      authedCtaLabel: '前往视频复刻页签',
      guestCtaLabel: `注册并体验 720p 视频复刻`,
      seo: {
        title: '电商 720p 短视频复刻（3×3 时长矩阵报价）· AIGC 工作台 · PixelsAI',
        description: '使用 PixelsAI 自由画布内置 Seedance 2.0 Fast 720p 视频复刻能力，上传 2–15 秒参考视频与可选商品图，生成 4–15 秒 9:16 / 16:9 / 1:1 成片；完整 3×3 时长矩阵提交前实时报价，失败自动退积分，成片保留 30 天。',
        ogImageAlt: 'AIGC 工作台 · PixelsAI 电商 720p 短视频复刻专题',
        appDescription: '支持 2–15s 参考视频与可选商品首帧图复刻生成 4–15s 720p 商品演示短视频，具备 3×3 计费矩阵与自动退积分保障。',
        featureList: [
          '支持上传 2–15 秒（≤ 50 MB）MP4 参考片（留存 7 天）并搭配可选商品首帧图',
          '输出 4–15 秒 720p MP4（9:16、16:9、1:1；Seedance / HappyWan 无声，Kling 4.0 Flash 原生有声），成片在「我的资产」保留 30 天',
          '按参考片时长 × 成片时长（≤5s / ≤10s / ≤15s）3×3 矩阵实时报价并预扣，失败自动退还',
        ],
      },
      hero: {
        title: '用参考视频的镜头节奏，复刻属于你的商品展示短片',
        lead: '无需写复杂运镜提示词。在自由画布「视频复刻」页签上传 2–15 秒参考视频并附带商品首帧图，即可按 9:16、16:9 或 1:1 比例复刻输出 4–15 秒 720p 短片。',
        highlights: ['参考片保留 7 天', '成片保留 30 天', '提交前实时显示精确积分'],
        secondaryLabel: '对比计费页实时矩阵',
        secondaryHref: '/pricing#video-models',
      },
      stepsTitle: '短视频复刻标准操作与回填链路',
      steps: [
        { step: '01', title: '上传参考视频并可选配商品首帧图', detail: '支持 2–15 秒、≤ 50 MB 的 MP4，或直接点击画布已有视频节点的「用作复刻参考」。' },
        { step: '02', title: '选定输出比例与 4–15 秒成片时长', detail: '系统依据参考片像素自动推荐最贴近的比例（9:16 / 16:9 / 1:1）并锁定 720p 分辨率。' },
        { step: '03', title: '核对 3×3 实时报价提交并回填画布', detail: '预扣对应档位积分后异步生成，完成后自动回到当前画布，支持「沿用设置」继续调优。' },
      ],
      faqs: [
        {
          question: '视频复刻的 3×3 计费矩阵如何计算？',
          answer: '矩阵行对应参考视频时长（2–5s、6–10s、11–15s），列对应输出成片时长（4–5s、6–10s、11–15s）。提交按钮旁会按当前环境配置实时给出精确整数积分报价，确认后再预扣。',
        },
        {
          question: '输出成片带声音吗？文件保留多久？',
          answer: 'Seedance 2.0 Fast 与 HappyWan 输出 720p 无声 MP4，便于你后续统一配音或配字幕；Kling 4.0 Flash 输出 720p 原生有声 MP4（生成自然匹配画面的新声音，不保留参考片原声）。参考视频保留 7 天，复刻成片在「我的资产」保留 30 天。',
        },
        {
          question: '复刻过程中上游超时或校验不通过会扣费吗？',
          answer: '不会。未成功交付成品的复刻任务会在终态同步将预扣积分全额退回你的账户。',
        },
      ],
      relatedHelp: [
        { slug: 'canvas', label: '自由画布与视频复刻指南', summary: '了解参考视频规格限制、复用设置按钮与画布回填行为。' },
        { slug: 'credits', label: '积分规则与退款说明', summary: '查看任务预扣、实时报价校验及失败自动退回机制。' },
      ],
      bottomCta: {
        title: '在自由画布一键启动 720p 商品短视频复刻',
        lead: '先查看透明档位报价，确认后再执行生成，成品在「我的资产」保留 30 天。',
      },
    },
    'email-assistant': {
      slug: 'email-assistant',
      eyebrow: 'EMAIL ASSISTANT · /email',
      navLabel: '外贸邮件助手',
      cardTitle: '跨境外贸邮件助手',
      cardSummary: `支持 ${MARKETING_CATALOG.emailLanguageCount} 个常用语种的回复、总结、润色与语法检查，配备单封撰写与最高 50 条 CSV 批量队列。`,
      cardBadge: `${MARKETING_CATALOG.emailLanguageCount} 语种 · CSV 批量`,
      cardHighlights: ['DeepSeek Flash / V4 Pro / Gemini 3.8 Flash', '单封 1 万字原文处理', 'CSV 导出完整状态与积分明细'],
      authedRoute: '/email',
      authedCtaLabel: '打开外贸邮件助手',
      guestCtaLabel: `注册领 ${MARKETING_CATALOG.initialCredits} 积分写外贸邮件`,
      seo: {
        title: `跨境外贸邮件助手（${MARKETING_CATALOG.emailLanguageCount} 语种 + CSV 批量队列）· AIGC 工作台 · PixelsAI`,
        description: `PixelsAI 外贸邮件助手覆盖中、英、日、法、德、西、葡、意 ${MARKETING_CATALOG.emailLanguageCount} 个语种的回复、总结、润色与语法修正，提供单封和最高 50 条 UTF-8 CSV 批量队列处理，接入 DeepSeek Flash (1 积分)、DeepSeek V4 Pro (3 积分) 与 Gemini 3.8 Flash (3 积分)。`,
        ogImageAlt: 'AIGC 工作台 · PixelsAI 跨境外贸邮件助手专题',
        appDescription: '支持 8 语种回复/总结/润色/语法检查与 CSV 批量队列处理的跨境电商外贸邮件助手。',
        featureList: [
          '支持回复、总结、润色与语法修正 4 大邮件处理操作',
          '覆盖中文、英语、日语、法语、德语、西班牙语、葡萄牙语、意大利语 8 个语种',
          '单封与 4 列 UTF-8 CSV 批量队列（≤ 50 条 / 5 MB），接入 3 款高性价比语言模型',
        ],
      },
      hero: {
        title: '从单封客户跟进到 CSV 批量队列，8 语种地道外贸邮件一次完成',
        lead: '粘贴客户来信与简要处理指示，即刻生成回复、总结、润色或语法修正稿；支持下载标准 4 列 CSV 模板一次跑完最多 50 封外贸沟通任务。',
        highlights: ['8 大跨境常用语种', 'DeepSeek Flash 仅 1 积分/封', '7 天历史编辑导出 0 积分'],
        secondaryLabel: '阅读邮件助手文档',
        secondaryHref: '/help/email-assistant',
      },
      stepsTitle: '单封高效回复与 CSV 批量队列流程',
      steps: [
        { step: '01', title: '选定操作模式、输出语种与平台模型', detail: '支持中文/日语优先推荐 DeepSeek Flash（1 积分），欧美语种推荐 Gemini 3.8 Flash（3 积分），复杂条款可选 DeepSeek V4 Pro。' },
        { step: '02', title: '单封提交或导入 4 列 UTF-8 CSV 批量', detail: '单封原文上限 10,000 字符；CSV 队列支持最多 50 条（≤ 5 MB），提交前即刻预检预算与错误行。' },
        { step: '03', title: '微调、复制或导出全量 CSV 结果', detail: '仅对成功返回的邮件扣费，失败自动退回积分；历史与修改稿保留 7 天，查看、编辑和导出不再二次扣费。' },
      ],
      faqs: [
        {
          question: '单封模式和 CSV 批量模式有什么输入限制？',
          answer: '单封模式支持原文最多 10,000 字符、编写指导最多 1,000 字符；CSV 批量模式支持下载 4 列标准模板并上传最多 50 条（≤ 5 MB）的 UTF-8 CSV，每小时最多提交 60 条。',
        },
        {
          question: '系统会自动帮我切换邮件模型吗？',
          answer: '不会擅自切换。页面会根据你选定的语言给出推荐提示，但始终以你的手动选择为准；可在「设置 → 个性化」保存常用默认型号。',
        },
        {
          question: '生成后的编辑和导出还会再扣积分吗？',
          answer: '不会。查看历史记录（保留 7 天）、在编辑器里手动修改、复制正文和导出 CSV 全部 0 积分；仅重新发起新生成任务时计费。',
        },
      ],
      relatedHelp: [
        { slug: 'email-assistant', label: '邮件助手与积分计费指南', summary: '查看 4 列 CSV 模板结构、限流配额与批次恢复说明。' },
        { slug: 'credits', label: '积分规则与账户说明', summary: '了解 30 欢迎积分使用范围与失败退还机制。' },
      ],
      bottomCta: {
        title: `用 ${MARKETING_CATALOG.initialCredits} 免费积分最多可处理 ${MARKETING_CATALOG.initialCredits} 封外贸邮件`,
        lead: '立即在工作台体验 8 语种回复、润色与 CSV 批量队列，成功生成后才结算积分。',
      },
    },
  },
  en: {
    'ai-product-photo': {
      slug: 'ai-product-photo',
      eyebrow: 'IMAGE STUDIO · /image-workstation',
      navLabel: 'AI Product Photo',
      cardTitle: 'AI Product Photo & Studio Retouch',
      cardSummary: `8 specialized tools (Smart Edit, Relight, Erase, Inpaint, Variation, Fusion, Outpaint, Retouch) powered by ${IMAGE_MODEL_COUNT} image models with split-view comparison.`,
      cardBadge: `8 Tools · ${IMAGE_MODEL_COUNT} Image Models`,
      cardHighlights: ['Interactive Before/After split view', 'Up to 4K & 10 reference images', 'Auto-refund on failed runs'],
      authedRoute: '/image-workstation',
      authedCtaLabel: 'Open Image Studio',
      guestCtaLabel: `Get ${MARKETING_CATALOG.initialCredits} Free Credits for Studio`,
      seo: {
        title: 'AI Product Photo & Studio Retouch (8 Tools) · PixelsAI',
        description: `Transform casual product snapshots with PixelsAI Image Studio: 8 specialized editing tools, ${IMAGE_MODEL_COUNT} image models (1K/2K/4K), interactive before/after comparison, upfront credit quotes, and automatic refunds.`,
        ogImageAlt: 'PixelsAI AI Product Photo & Studio Retouch',
        appDescription: 'Online AI product photo studio featuring Smart Edit, Compass Relight, Erase, Inpaint, Variation, Fusion, Outpaint, and Retouch.',
        featureList: [
          '8 precision editing tools for directional relighting, object removal, region inpainting, and scene fusion',
          'Powered by GPT Image 2 / 2.6, Qwen Image 2.0 / 3.0, Nano Banana 2.1 / 3, and DeepSeek Seedream 5.0',
          'Supports 1K / 2K / 4K outputs and up to 10 references with transparent per-image credit pricing',
        ],
      },
      hero: {
        title: 'Turn Casual Tabletop Shots into Consistent Studio Product Visuals',
        lead: 'Image Studio brings 8 purpose-built product workflows together: compass-guided Relight, one-click Smart Select Erase, fidelity-preserving Scene Fusion, and direct round-trips to E-Commerce Suite.',
        highlights: ['20 MB source upload limit', '1K / 2K / 4K outputs', 'Pay only for succeeded outputs'],
        secondaryLabel: 'Inspect Credit Rates',
        secondaryHref: '/en/pricing#image-models',
      },
      stepsTitle: 'Three-Step Studio Workflow',
      steps: [
        { step: '01', title: 'Pick a tool & upload product photo', detail: 'Client-side 20 MB validation before upload; Erase and Inpaint offer Smart Select object detection.' },
        { step: '02', title: 'Configure relight compass, model & resolution', detail: 'Every generate bar shows exact upfront credit reserves before you submit.' },
        { step: '03', title: 'Inspect split comparison & save to assets', detail: 'Compare original vs output side-by-side, save to My Assets, or write back as a Suite slot version.' },
      ],
      faqs: [
        {
          question: 'How are the 8 Image Studio tools billed?',
          answer: `Erase is fixed at ${MARKETING_CATALOG.syncPrices.erase} credits/run, Inpaint is ${MARKETING_CATALOG.syncPrices.repaint} credits/run, and Outpaint is ${MARKETING_CATALOG.syncPrices.outpaintMin}–${MARKETING_CATALOG.syncPrices.outpaintMax} credits/run; the remaining 5 tools bill by selected image model, resolution, and succeeded output count.`,
        },
        {
          question: 'Will Scene Fusion or Relight alter product labels or geometry?',
          answer: 'Fusion strictly preserves your foreground product shape, texture, and typography while borrowing only background ambiance from the scene image. Relight adjusts ambient lighting direction and warmth without changing product color.',
        },
        {
          question: 'What if part of a multi-image batch fails?',
          answer: 'Credits are reserved upfront and settled strictly for outputs that succeed. Any failed output automatically refunds back to your account ledger.',
        },
      ],
      relatedHelp: [
        { slug: 'workstation', label: 'Image Studio Guide', summary: 'Full walkthrough of all 8 tools, Relight compass rules, Smart Select, and prompt tips.' },
        { slug: 'credits', label: 'Models & Credits Guide', summary: 'Review reference limits, resolution tiers, and auto-refund protection.' },
      ],
      bottomCta: {
        title: `Claim ${MARKETING_CATALOG.initialCredits} starter credits and test studio relighting today`,
        lead: 'Unlock all 8 Image Studio tools on signup with transparent upfront quotes and auto-refund protection.',
      },
    },
    'ecommerce-suite': {
      slug: 'ecommerce-suite',
      eyebrow: 'E-COMMERCE SUITE · /ecommerce',
      navLabel: '7-Slot E-Commerce Suite',
      cardTitle: '7-Slot E-Commerce Suite Workbench',
      cardSummary: 'Plan 7 structured listing slots from one hero shot and confirmed specs, run async batch generation, edit text layers, and export ZIP bundles at 0 credits.',
      cardBadge: '7 Slots · 0-Cr Export',
      cardHighlights: ['Single-slot & async full-suite queue', 'Spec-linked callout layers & versions', 'Amazon US compliance precheck'],
      authedRoute: '/ecommerce',
      authedCtaLabel: 'Open E-Commerce Suite',
      guestCtaLabel: `Start with ${MARKETING_CATALOG.initialCredits} Credits for Suite`,
      seo: {
        title: '7-Slot E-Commerce Suite & Amazon US Precheck · PixelsAI',
        description: 'Build structured 7-slot product listing sets (Main, Scene, Secondary, Feature, Size, Detail, Use) in PixelsAI with async batch generation, spec-linked layers, Amazon US precheck, and 0-credit ZIP export.',
        ogImageAlt: 'PixelsAI 7-Slot E-Commerce Suite Workbench',
        appDescription: 'Structured 7-slot e-commerce visual workspace with confirmed spec layers, Amazon US compliance precheck, and 0-credit ZIP bundling.',
        featureList: [
          '7 standard listing slots (Main, Scene, Secondary, Feature, Size, Detail, Use)',
          'Single-slot refinement or async server-queued batch generation across slots',
          '0-credit layer typography, spec dimension lines, Amazon US precheck, and full ZIP export',
        ],
      },
      hero: {
        title: 'One Product Hero Shot into a Structured 7-Slot Listing System',
        lead: 'Keep product dimensions, materials, and visual style synchronized across Main White, Lifestyle, Secondary, Features, Dimensions, Details, and In-Use slots — plus precheck and ZIP export at zero cost.',
        highlights: ['7 customizable slots', 'Non-destructive text layers', '0-credit precheck & ZIP'],
        secondaryLabel: 'Read Suite Documentation',
        secondaryHref: '/en/help/ecommerce-suite',
      },
      stepsTitle: 'Structured Suite Workflow',
      steps: [
        { step: '01', title: 'Upload hero shot & confirm product facts', detail: 'Upload up to 20 MB base image plus optional detail angles, select category, and confirm verified specs.' },
        { step: '02', title: 'Generate per slot or launch async batch', detail: 'Queue the full suite on our server queue so generation continues reliably even if you close the tab.' },
        { step: '03', title: 'Refine layers, precheck & download ZIP', detail: 'Drag dimension callouts tied to confirmed specs, inspect Amazon US precheck results, and export ZIP free.' },
      ],
      faqs: [
        {
          question: 'Which parts of E-Commerce Suite cost credits vs 0 credits?',
          answer: 'Only AI image generation (per slot or batch) and Image Studio round-trip edits consume credits based on model and resolution. Project setup, spec editing, layer layout, version switching, Amazon US precheck, and ZIP exports all cost 0 credits.',
        },
        {
          question: 'What does Amazon US compliance precheck verify automatically vs manually?',
          answer: 'Automated checks validate 500–10000px longest edge, JPEG/PNG format, zero text layers on Main slot, and white background export. Items without reliable automated proof — like subject fill ratio, category nuances, and watermarks — are explicitly marked for manual review.',
        },
        {
          question: 'Can I close the browser during full-suite batch generation?',
          answer: 'Yes. Batch jobs run asynchronously on our server queue and bind completed results back to each slot version pointer automatically.',
        },
      ],
      relatedHelp: [
        { slug: 'ecommerce-suite', label: 'E-Commerce Suite Guide', summary: 'Walk through the setup wizard, slot status lights, layer snapshots, and ZIP export.' },
        { slug: 'workstation', label: 'Image Studio Round-Trip', summary: 'Learn how to refine any slot in Image Studio and save back as a new version.' },
      ],
      bottomCta: {
        title: 'Organize your next Amazon or marketplace listing set in one workspace',
        lead: `Use ${MARKETING_CATALOG.initialCredits} welcome credits for AI slot generation while keeping all layout, precheck, and ZIP export at 0 credits.`,
      },
    },
    'bg-remove-toolbox': {
      slug: 'bg-remove-toolbox',
      eyebrow: 'BATCH TOOLBOX · /toolbox',
      navLabel: 'Cutout & Batch Toolbox',
      cardTitle: 'Batch Background Removal & Local Toolbox',
      cardSummary: `Get ${MARKETING_CATALOG.bgRemoveMonthlyFree} free background removals/month (Shanghai time reset, ${MARKETING_CATALOG.syncPrices.bgRemove} cr thereafter) plus 0-credit browser-local Watermark, Resize, and Pipeline.`,
      cardBadge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} Free / Month`,
      cardHighlights: [`Resets 1st monthly (Asia/Shanghai)`, 'Local Watermark & Resize: 0 credits', 'Free no-login playground at /en/try'],
      authedRoute: '/toolbox/bg-remove',
      authedCtaLabel: 'Open Batch Toolbox',
      guestCtaLabel: `Register for ${MARKETING_CATALOG.bgRemoveMonthlyFree} Free Monthly Cutouts`,
      seo: {
        title: 'Batch Background Removal (20 Free/Mo) & 0-Credit Local Toolbox · PixelsAI',
        description: `PixelsAI Batch Toolbox includes ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly background removals (Asia/Shanghai reset, ${MARKETING_CATALOG.syncPrices.bgRemove} cr/image after) plus 0-credit browser-local Watermark, Aspect Ratio Resize, and Pipeline. Try local tools free at /en/try.`,
        ogImageAlt: 'PixelsAI Batch Background Removal & Local Toolbox',
        appDescription: 'E-commerce batch toolbox with 20 free monthly cutouts and 0-credit browser-local Watermark, Aspect Ratio, and Pipeline tools.',
        featureList: [
          'Batch Background Removal up to 20 images / 150 MB per batch; first 20 free/month (Shanghai time)',
          '0-credit browser-local Watermark, Padding/Smart Crop Aspect Ratio, and automated Pipeline',
          'Try single-image Watermark and Aspect Ratio right now at /en/try without logging in',
        ],
      },
      hero: {
        title: '20 Free Cutouts Monthly + Unlimited 0-Credit Browser-Local Utilities',
        lead: 'Isolate crisp transparent product PNGs in batches and swap solid backgrounds locally at zero cost. Everyday Watermarking, Aspect Ratio Pad/Crop, and Resize → Watermark Pipelines run inside your browser with zero uploads.',
        highlights: [`${MARKETING_CATALOG.bgRemoveMonthlyFree} free cutouts / month`, `${MARKETING_CATALOG.syncPrices.bgRemove} cr/image after quota`, 'Local Watermark & Resize: 0 cr'],
        secondaryLabel: 'Try Local Watermark & Resize Free',
        secondaryHref: '/en/try',
        secondaryIsTry: true,
      },
      stepsTitle: 'Marketplace Prep Pipeline',
      steps: [
        { step: '01', title: 'Batch remove backgrounds up to 20 images', detail: 'Upload up to 20 MB per file (150 MB batch). Transparent PNG or solid color switches happen locally with no extra credit charge.' },
        { step: '02', title: 'Resize to Amazon, Temu, Shopee, or TikTok', detail: 'Padding Fill and Smart Crop run locally at 0 credits; optional AI Outpaint is clearly priced at 5–10 credits.' },
        { step: '03', title: 'Watermark locally & export clean batches', detail: 'Chain Aspect Ratio → Watermark in Pipeline to process an entire batch locally at 0 credits.' },
      ],
      faqs: [
        {
          question: 'When does the 20 free background removals allowance reset?',
          answer: `The ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly cutouts reset automatically on the 1st of every month in Asia/Shanghai time. Additional images cost ${MARKETING_CATALOG.syncPrices.bgRemove} credit each, settled only on succeeded outputs.`,
        },
        {
          question: 'Which Aspect Ratio modes are 0 credits?',
          answer: 'Padding Fill and Smart Crop modes run purely inside your browser at 0 credits. Only generative AI Outpaint expansion bills credits (5–10 credits/run depending on passes).',
        },
        {
          question: 'Can I test Watermark and Aspect Ratio without creating an account?',
          answer: 'Yes! Visit /en/try anytime to test live HTML5 Canvas watermarking and marketplace aspect ratios locally on your own device with free PNG/WebP downloads.',
        },
      ],
      relatedHelp: [
        { slug: 'bg-remove', label: 'Background Removal Guide', summary: 'Batch limits, transparent edge cleanup tips, and quota reset schedule.' },
        { slug: 'toolbox', label: 'Batch Toolbox Guide', summary: 'Detailed settings for Watermark, Aspect Ratio presets, and Pipeline.' },
      ],
      bottomCta: {
        title: 'Try browser-local tools now, or sign up for free monthly cutouts',
        lead: `Register for ${MARKETING_CATALOG.initialCredits} starter credits and ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly background removals.`,
      },
    },
    'free-canvas': {
      slug: 'free-canvas',
      eyebrow: 'FREE CANVAS · /canvas',
      navLabel: 'Free Canvas & Video',
      cardTitle: 'Infinite Free Canvas & Multi-Model Generation',
      cardSummary: `Combine ${IMAGE_MODEL_COUNT} image models, multi-image variations, and Seedance 2.0 fast / MiniMax H3 / HappyWan / Kling 4.5 Preview video generation on one infinite board with 30-day asset retention.`,
      cardBadge: `${IMAGE_MODEL_COUNT} Image + ${VIDEO_MODEL_COUNT} Video Models`,
      cardHighlights: ['Infinite board + layer stack', 'Text-to-Video & Image-to-Video', 'Videos retained 30 days in My Assets'],
      authedRoute: '/canvas',
      authedCtaLabel: 'Open Free Canvas',
      guestCtaLabel: `Start with ${MARKETING_CATALOG.initialCredits} Credits on Canvas`,
      seo: {
        title: `Infinite Free Canvas, ${IMAGE_MODEL_COUNT} Image Models & AI Video · PixelsAI`,
        description: `Organize product assets on PixelsAI Free Canvas, generate 1K/2K/4K images across ${IMAGE_MODEL_COUNT} models, and launch Seedance 2.0 fast (720p), MiniMax H3 (768p/2K), HappyWan (720p/1080p), or Kling 4.5 Preview (480p/1080p) Text/Image-to-Video jobs with 30-day storage.`,
        ogImageAlt: 'PixelsAI Free Canvas & Multi-Model Generation',
        appDescription: `Infinite creative canvas combining ${IMAGE_MODEL_COUNT} image generation models with Seedance 2.0 fast, MiniMax H3, HappyWan, and Kling 4.5 Preview video generation.`,
        featureList: [
          'Infinite pan/zoom board with alignment guides, ⌘D 0-credit duplication, and layer drawer',
          `${IMAGE_MODEL_COUNT} Text-to-Image models supporting 1K / 2K / 4K outputs and lineage tracing`,
          'Seedance 2.0 fast (720p), MiniMax H3 (768p / 2K), HappyWan (720p / 1080p) & Kling 4.5 Preview (480p / 1080p) Text-to-Video and Image-to-Video',
        ],
      },
      hero: {
        title: 'Explore Visual Directions & Launch AI Video on One Infinite Canvas',
        lead: `Compare outputs from ${IMAGE_MODEL_COUNT} image models side-by-side, drag in local product photography, and trigger Seedance 2.0 fast, MiniMax H3, HappyWan, or Kling 4.5 Preview video clips straight from any canvas frame.`,
        highlights: ['Source-to-output dashed lineage', 'Keyboard & layer management', '30-day My Assets retention'],
        secondaryLabel: 'Explore 720p Video Replication',
        secondaryHref: '/en/features/video-replication',
      },
      stepsTitle: 'Canvas Creation Workflow',
      steps: [
        { step: '01', title: 'Generate images or drop assets onto the board', detail: 'Aspect ratio choices control only the active generation — the board stays spacious for side-by-side layout.' },
        { step: '02', title: 'Select any image for Variations or Image-to-Video', detail: 'Use Seedance 2.0 fast (720p, optional audio), MiniMax H3 (768p/2K, native audio), HappyWan (720p/1080p, optional audio), or Kling 4.5 Preview (480p/1080p, native audio) for 5s or 10s clips.' },
        { step: '03', title: 'Organize layers, export, or reuse for Video Replication', detail: 'Generated videos remain in My Assets for 30 days and can serve directly as replication references.' },
      ],
      faqs: [
        {
          question: 'Which keyboard shortcuts and organization tools are built into Free Canvas?',
          answer: 'Pan with scroll or Space+drag, zoom with ⌘/Ctrl+scroll, duplicate locally at 0 credits with ⌘D, nudge with arrow keys, reorder z-index with ⌘]/⌘[, and inspect hidden items via the Layers drawer.',
        },
        {
          question: 'How does Image-to-Video handle aspect ratio and audio?',
          answer: 'Image-to-Video uses your selected canvas image as the opening frame while preserving its ratio. Seedance 2.0 fast and HappyWan offer an optional audio toggle; MiniMax H3 and Kling 4.5 Preview generate native audio.',
        },
        {
          question: 'What happens if a model is temporarily disabled in the live environment?',
          answer: 'Availability is displayed upfront before you submit so you can choose an active engine; already-submitted tasks continue on their original model.',
        },
      ],
      relatedHelp: [
        { slug: 'canvas', label: 'Free Canvas Guide', summary: 'Learn shortcuts, canvas vs output ratio rules, video modes, and replication.' },
        { slug: 'credits', label: 'Model & Video Credits', summary: 'Review exact 5s/10s rates across 480p, 720p, 768p, 1080p, and 2K video tiers.' },
      ],
      bottomCta: {
        title: 'Bring image ideation and video clips onto the same canvas',
        lead: `Register for ${MARKETING_CATALOG.initialCredits} welcome credits with clear upfront quotes and auto-refund protection.`,
      },
    },
    'video-replication': {
      slug: 'video-replication',
      eyebrow: 'VIDEO REPLICATION · /canvas/video-replication',
      navLabel: '720p Video Replication',
      cardTitle: '720p E-Commerce Video Replication',
      cardSummary: 'Pair a 2–15s reference MP4 with an optional product frame to generate 4–15s 720p output clips with live 3×3 tier pricing and 30-day asset retention.',
      cardBadge: '720p · 3×3 Matrix',
      cardHighlights: ['2–15s reference → 4–15s output', '9:16, 16:9 & 1:1 ratios', '30-day retention · auto-refund'],
      authedRoute: '/canvas/video-replication',
      authedCtaLabel: 'Open Video Replication Tab',
      guestCtaLabel: 'Sign Up for Video Replication',
      seo: {
        title: '720p E-Commerce Video Replication (3×3 Tier Matrix) · PixelsAI',
        description: 'Replicate proven product video pacing in PixelsAI Free Canvas: upload a 2–15s reference MP4 (≤50 MB) and optional source frame to render 4–15s 720p clips (9:16, 16:9, 1:1) with live 3×3 quotes, auto-refunds, and 30-day storage.',
        ogImageAlt: 'PixelsAI 720p E-Commerce Video Replication',
        appDescription: 'Seedance 2.0 Fast 720p video replication converting 2–15s reference clips + optional product frame into 4–15s output MP4s.',
        featureList: [
          'Accepts 2–15s MP4 references up to 50 MB (retained 7 days) plus optional product first frame',
          'Generates 4–15s 720p MP4s across 9:16, 16:9, and 1:1 (silent on Seedance / HappyWan; native audio on Kling 4.0 Flash), retained 30 days in My Assets',
          'Full 3×3 duration-tier matrix (≤5s / ≤10s / ≤15s) quoted upfront before reserve, auto-refunded on failure',
        ],
      },
      hero: {
        title: 'Replicate Winning Product Pacing at 720p Without Complex Camera Prompts',
        lead: 'Upload a 2–15s reference video and optionally anchor your own product image on the first frame. Seedance 2.0 Fast outputs a 4–15s 720p MP4 tailored to 9:16, 16:9, or 1:1 placements.',
        highlights: ['Ref MP4 kept 7 days', 'Output kept 30 days', 'Upfront 3×3 exact quote'],
        secondaryLabel: 'Inspect Pricing Matrix',
        secondaryHref: '/en/pricing#video-models',
      },
      stepsTitle: 'Video Replication Workflow',
      steps: [
        { step: '01', title: 'Upload 2–15s MP4 reference & optional product frame', detail: 'Upload up to 50 MB MP4 or click "Use as Replication Reference" on any existing canvas video node.' },
        { step: '02', title: 'Confirm ratio (9:16, 16:9, 1:1) & 4–15s duration', detail: 'Defaults match your reference video orientation and duration cleanly at fixed 720p resolution.' },
        { step: '03', title: 'Verify 3×3 tier quote & iterate on canvas', detail: 'Exact integer credits show before submit; completed clips drop back onto your canvas with Reuse Settings.' },
      ],
      faqs: [
        {
          question: 'How does the 3×3 Video Replication billing matrix work?',
          answer: 'Rows map reference video duration (≤5s, ≤10s, ≤15s) and columns map generated output duration (≤5s, ≤10s, ≤15s). Exact integer credits hydrate live from the backend environment and display beside the submit button before reserve.',
        },
        {
          question: 'Do replicated clips include audio and how long are files stored?',
          answer: 'Seedance 2.0 Fast and HappyWan produce silent 720p MP4s ready for clean voiceovers or music tracks, while Kling 4.0 Flash generates 720p MP4s with native audio (fresh audio matched to the scene rather than keeping original reference sound). Reference clips are retained 7 days and finished outputs stay in My Assets for 30 days.',
        },
        {
          question: 'What happens if a replication job fails or times out?',
          answer: 'Reserved credits are automatically returned in full to your account balance with a ledger record.',
        },
      ],
      relatedHelp: [
        { slug: 'canvas', label: 'Free Canvas & Replication Guide', summary: 'Full limits on MP4 upload size, canvas auto-insert, and Reuse Settings.' },
        { slug: 'credits', label: 'Credits & Refund Policy', summary: 'How upfront reserves, live quotes, and automatic refunds protect your balance.' },
      ],
      bottomCta: {
        title: 'Launch 720p Video Replication right inside Free Canvas',
        lead: 'Review exact per-tier credits upfront before running, with 30-day retention in My Assets.',
      },
    },
    'email-assistant': {
      slug: 'email-assistant',
      eyebrow: 'EMAIL ASSISTANT · /email',
      navLabel: 'Email Assistant',
      cardTitle: 'Cross-Border Email Assistant',
      cardSummary: `Reply, summarize, polish, or fix grammar across ${MARKETING_CATALOG.emailLanguageCount} languages with single-draft and 50-row CSV batch queues powered by 3 platform models.`,
      cardBadge: `${MARKETING_CATALOG.emailLanguageCount} Languages · CSV Batch`,
      cardHighlights: ['DeepSeek Flash (1 cr) / V4 Pro & Gemini 3.8 (3 cr)', 'Up to 10,000-char source input', '0-credit 7-day history edit & export'],
      authedRoute: '/email',
      authedCtaLabel: 'Open Email Assistant',
      guestCtaLabel: `Register for ${MARKETING_CATALOG.initialCredits} Credits for Email`,
      seo: {
        title: `Cross-Border Email Assistant (${MARKETING_CATALOG.emailLanguageCount} Languages + CSV) · PixelsAI`,
        description: `Draft, reply, summarize, polish, and fix grammar across ${MARKETING_CATALOG.emailLanguageCount} cross-border languages in PixelsAI. Supports single emails and 50-row CSV batches on DeepSeek Flash (1 cr), DeepSeek V4 Pro (3 cr), and Gemini 3.8 Flash (3 cr).`,
        ogImageAlt: 'PixelsAI Cross-Border Email Assistant',
        appDescription: '8-language cross-border email drafting, polishing, and CSV batch processing assistant powered by 3 transparent credit models.',
        featureList: [
          'Reply, Summarize, Polish, and Fix Grammar actions in 8 languages',
          'Single-message mode (up to 10,000 chars) and 4-column UTF-8 CSV batch queue (up to 50 rows / 5 MB)',
          'DeepSeek Flash (1 cr/msg), DeepSeek V4 Pro (3 cr/msg), and Gemini 3.8 Flash (3 cr/msg)',
        ],
      },
      hero: {
        title: 'Handle Global Buyer Threads & CSV Email Queues Across 8 Languages',
        lead: 'Paste incoming threads with brief instructions to reply, summarize, polish, or fix grammar — or upload a 4-column CSV to process up to 50 messages sequentially with full audit export.',
        highlights: ['8 cross-border languages', 'From 1 credit per message', '7-day history edit & export free'],
        secondaryLabel: 'Read Email Assistant Guide',
        secondaryHref: '/en/help/email-assistant',
      },
      stepsTitle: 'Single Draft & CSV Batch Workflow',
      steps: [
        { step: '01', title: 'Select action, target language & model', detail: 'DeepSeek Flash (1 cr) fits Chinese/Japanese and bulk batches; Gemini 3.8 Flash (3 cr) excels in English & European languages.' },
        { step: '02', title: 'Run single message or upload 4-column CSV', detail: 'Single inputs accept up to 10,000 source chars; CSV queues validate up to 50 rows (≤ 5 MB) and display exact budget upfront.' },
        { step: '03', title: 'Refine inline & export complete CSV results', detail: 'Only successful generations settle credits; viewing, editing, copying, and exporting 7-day history cost 0 credits.' },
      ],
      faqs: [
        {
          question: 'What are the exact limits for single and CSV batch runs?',
          answer: 'Single mode allows up to 10,000 source characters and 1,000 instruction characters. CSV batch mode uses a 4-column UTF-8 template with up to 50 rows (≤ 5 MB) and a rate cap of 60 submissions per hour.',
        },
        {
          question: 'Does PixelsAI ever silently swap the model I selected?',
          answer: 'No. We highlight a recommended model based on language, but your manual selection is always respected and locked across a running CSV batch.',
        },
        {
          question: 'Do inline edits or CSV downloads consume extra credits?',
          answer: 'No. Viewing 7-day history, editing drafts, copying text, and exporting CSV reports all cost 0 credits. Only launching a new generation consumes credits.',
        },
      ],
      relatedHelp: [
        { slug: 'email-assistant', label: 'Email Assistant & Billing Guide', summary: 'Download template specs, batch recovery tips, and retention rules.' },
        { slug: 'credits', label: 'Credits & Refund Policy', summary: 'How 30 starter credits work across models with automatic failure refunds.' },
      ],
      bottomCta: {
        title: `Process up to ${MARKETING_CATALOG.initialCredits} emails with your ${MARKETING_CATALOG.initialCredits} free welcome credits`,
        lead: 'Try single-thread replies or 50-row CSV batch workflows with clear per-message rates.',
      },
    },
  },
}
