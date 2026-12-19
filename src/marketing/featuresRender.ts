import { MARKETING_CATALOG } from './catalog.js'
import type { MarketingLocale } from './copy.js'
import { FEATURE_SLUGS, type FeatureSlug } from './featureSlugs.js'
import {
  EMAIL_LANG_EN_LABELS,
  FEATURES_DETAIL_COPY,
  FEATURES_INDEX_COPY,
  STUDIO_TOOLS_COPY,
  SUITE_SLOTS_COPY,
  type FeatureDetailContent,
} from './featuresData.js'
import {
  arrowRightSvg,
  CANONICAL_ORIGIN,
  checkCircleSvg,
  chevronDownSvg,
  escapeHtml,
  renderBeforeAfterCompare,
  renderSeoHead,
  renderSiteFooter,
  renderSiteHeader,
  type RenderAssetTags,
} from './layout.js'

function featurePath(locale: MarketingLocale, slug: FeatureSlug): string {
  return locale === 'zh-CN' ? `/features/${slug}` : `/en/features/${slug}`
}

function featuresIndexPath(locale: MarketingLocale): string {
  return locale === 'zh-CN' ? '/features' : '/en/features'
}

function renderFaqSection(title: string, faqs: Array<{ question: string; answer: string }>): string {
  return `
      <section class="section-band is-alt" id="feature-faq">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(title)}</h2>
          </div>
          <div class="faq-list">
            ${faqs.map((item, idx) => `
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
      </section>`.trim()
}

function renderImageModelsMatrix(locale: MarketingLocale): string {
  const isZh = locale === 'zh-CN'
  const unit = isZh ? '积分/张' : 'cr / image'
  return `
    <div class="table-scroll">
      <table class="model-table">
        <thead>
          <tr>
            <th scope="col">${isZh ? '模型名称' : 'Model'}</th>
            <th scope="col">${isZh ? '模型系列' : 'Family'}</th>
            <th scope="col">${isZh ? '支持分辨率' : 'Resolutions'}</th>
            <th scope="col">${isZh ? '单张积分 (1K / 2K / 4K)' : 'Credits / Image (1K / 2K / 4K)'}</th>
            <th scope="col">${isZh ? '参考图上限' : 'Max Refs'}</th>
            <th scope="col">${isZh ? '目录状态' : 'Catalog Status'}</th>
          </tr>
        </thead>
        <tbody>
          ${MARKETING_CATALOG.imageModels.map((model) => {
            const resLabel = model.resolutions.map(r => r.toUpperCase()).join(' / ')
            const c1 = model.creditsPerImage['1k']
            const c2 = model.creditsPerImage['2k']
            const c4 = model.creditsPerImage['4k']
            const priceText = `${c1 ?? '—'} / ${c2 ?? '—'} / ${c4 ?? '—'} ${unit}`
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
                <td><span class="live-status-pill" data-live-model-id="${escapeHtml(model.id)}">${isZh ? '标准目录单价' : 'Catalog Rate'}</span></td>
              </tr>`
          }).join('')}
        </tbody>
      </table>
    </div>
    <p class="model-footnote">${isZh
      ? '注：GPT Image 2 的 4K 档位支持 16:9、9:16、2:1、1:2、21:9、9:21，其余画幅自动按 2K（6 积分）生成与结算。'
      : 'Note: GPT Image 2 4K supports 16:9, 9:16, 2:1, 1:2, 21:9, and 9:21 ratios; other ratios generate and settle at 2K (6 credits).'}</p>`.trim()
}

function renderVideoGenerationTable(locale: MarketingLocale): string {
  const isZh = locale === 'zh-CN'
  return `
    <div class="table-scroll">
      <table class="model-table">
        <thead>
          <tr>
            <th scope="col">${isZh ? '视频模型' : 'Model'}</th>
            <th scope="col">${isZh ? '支持模式' : 'Modes'}</th>
            <th scope="col">${isZh ? '分辨率' : 'Resolution'}</th>
            <th scope="col">${isZh ? '5 秒成片' : '5s Clip'}</th>
            <th scope="col">${isZh ? '10 秒成片' : '10s Clip'}</th>
            <th scope="col">${isZh ? '音频支持' : 'Audio'}</th>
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
    </div>`.trim()
}

function renderReplicationMatrixPanel(locale: MarketingLocale): string {
  const isZh = locale === 'zh-CN'
  const rep = MARKETING_CATALOG.videoReplication
  const specs = isZh
    ? [
        `参考视频：2–15 秒 MP4，≤ ${rep.maxBytesMb} MB（保留 ${rep.refRetentionDays} 天）`,
        `输出成片：4–15 秒 ${rep.resolution} MP4（Seedance / HappyWan 无声，Kling 4.0 Flash 原生有声；在「我的资产」保留 ${rep.outputRetentionDays} 天）`,
        `支持画幅：${rep.ratios.map(r => `${r} (${rep.sizes[r].width}×${rep.sizes[r].height})`).join(' · ')}`,
      ]
    : [
        `Reference MP4: 2–15s, ≤ ${rep.maxBytesMb} MB (retained ${rep.refRetentionDays} days)`,
        `Output MP4: 4–15s at ${rep.resolution} (silent on Seedance / HappyWan; native audio on Kling 4.0 Flash; retained ${rep.outputRetentionDays} days in My Assets)`,
        `Supported Ratios: ${rep.ratios.map(r => `${r} (${rep.sizes[r].width}×${rep.sizes[r].height})`).join(' · ')}`,
      ]

  return `
    <div class="rep-matrix-panel">
      <div class="rep-matrix-head">
        <div>
          <h3>${isZh ? '视频复刻 3×3 时长档位计费矩阵' : 'Video Replication 3×3 Duration-Tier Matrix'}</h3>
          <p>${isZh
            ? '费用由「参考视频时长档位 × 成片输出时长档位」决定，提交按钮旁实时展示精确整数积分报价，失败自动退还。'
            : 'Credits scale across Reference Duration Tier × Output Duration Tier. Exact integer credits show before reserve and auto-refund on failures.'}</p>
        </div>
        <span class="live-status-pill" data-live-video-id="${escapeHtml(rep.id)}">${escapeHtml(rep.label)} · ${rep.resolution}</span>
      </div>
      <ul class="rep-spec-list">
        ${specs.map(spec => `<li>${checkCircleSvg()}<span>${escapeHtml(spec)}</span></li>`).join('')}
      </ul>
      <div class="table-scroll">
        <table class="model-table rep-matrix-table">
          <thead>
            <tr>
              <th scope="col">${isZh ? '参考时长 \\ 成片时长' : 'Reference \\ Output'}</th>
              ${rep.outTiers.map(col => `<th scope="col">${escapeHtml(isZh ? `成片 ${col.labelZh}` : `Output ${col.labelEn}`)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rep.refTiers.map(row => `
              <tr>
                <th scope="row">${escapeHtml(isZh ? `参考片 ${row.labelZh}` : `Reference ${row.labelEn}`)}</th>
                ${rep.outTiers.map(col => `
                  <td class="tabular-num" data-rep-cell="${row.index}-${col.index}" data-rep-tier="T${row.index + 1}×T${col.index + 1}">
                    <span class="rep-tier-badge">T${row.index + 1} × T${col.index + 1}</span>
                    <span class="rep-tier-note">${isZh ? '按当期矩阵报价' : 'Quoted live by tier'}</span>
                  </td>
                `).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <p class="model-footnote">${isZh
        ? '注：当前环境若已开放视频复刻并公开矩阵配置，上表将自动水合展示精确积分数；始终以提交前弹窗与按钮旁实时报价为准。'
        : 'Note: When live Video Replication pricing is configured on the connected backend, the 3×3 matrix hydrates automatically with exact credits.'}</p>
    </div>`.trim()
}

function renderFeatureShowcaseBlock(locale: MarketingLocale, slug: FeatureSlug): string {
  const isZh = locale === 'zh-CN'

  if (slug === 'ai-product-photo') {
    const tools = STUDIO_TOOLS_COPY[locale]
    return `
      <section class="section-band is-alt" id="workflow-spec">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? '棚拍重打光对比与 8 大专业修图工具' : 'Studio Relight Comparison & 8 Editing Tools'}</h2>
            <p>${isZh ? `拖动对比滑块检查实拍原图与棚拍重打光效果，下面同步工作站全部 8 项能力与 ${MARKETING_CATALOG.imageModels.length} 款模型单价。` : `Drag the slider to compare real snapshot vs studio relighting, and review all 8 tools plus live ${MARKETING_CATALOG.imageModels.length}-model credit pricing.`}</p>
          </div>
          <div class="feature-split-showcase">
            <div class="showcase-card">
              <div class="showcase-stage">
                ${renderBeforeAfterCompare({
                  beforeSrc: '/brand/showcase/studio-before.webp',
                  afterSrc: '/brand/showcase/studio-after.webp',
                  beforeAlt: isZh ? '木桌桌面实拍商品原图示例' : 'Original wooden table product snapshot example',
                  afterAlt: isZh ? '浅灰洞石台面棚拍侧光精修示例' : 'Studio stone plinth directional relight example',
                  beforeLabel: isZh ? '原图 · 示例' : 'Original · Example',
                  afterLabel: isZh ? '棚拍效果 · 示例' : 'Studio Relight · Example',
                  sliderAria: isZh ? '拖动对比原图与棚拍重打光效果' : 'Compare original photo and studio relight output',
                  width: 800,
                  height: 533,
                  initialPercent: 52,
                })}
              </div>
            </div>
            <div class="feature-tools-grid">
              ${tools.map(tool => `
                <article class="feature-tool-card">
                  <div class="feature-tool-head">
                    <strong>${escapeHtml(tool.name)}</strong>
                    <span class="toolbox-cost-tag tabular-num">${escapeHtml(tool.billing)}</span>
                  </div>
                  <p>${escapeHtml(tool.detail)}</p>
                </article>
              `).join('')}
            </div>
          </div>
        </div>
      </section>
      <section class="section-band" id="model-pricing" data-live-pricing>
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? `图像模型与同步工具积分单价（${MARKETING_CATALOG.imageModels.length} 款模型）` : `Image Models & Sync Tool Credit Rates (${MARKETING_CATALOG.imageModels.length} Models)`}</h2>
            <p>${isZh ? '直接同步自工作台模型目录（shared/image-models.ts 与 shared/billing.ts）。' : 'Synced directly from workbench catalog (shared/image-models.ts & shared/billing.ts).'}</p>
          </div>
          ${renderImageModelsMatrix(locale)}
        </div>
      </section>`.trim()
  }

  if (slug === 'ecommerce-suite') {
    const slotMap = SUITE_SLOTS_COPY[locale]
    const photos = isZh
      ? [
          { src: '/brand/showcase/suite-main.webp', badge: '01 主图白底 · 示例', alt: '纯白底无品牌磨砂琥珀玻璃滴管精华瓶电商主图示例' },
          { src: '/brand/showcase/suite-scene.webp', badge: '02 场景图 · 示例', alt: '浅色洗漱台自然光场景下的琥珀玻璃精华瓶示例' },
          { src: '/brand/showcase/suite-detail.webp', badge: '06 材质细节 · 示例', alt: '磨砂琥珀玻璃瓶肩部与哑光罗纹泵头微距特写示例' },
        ]
      : [
          { src: '/brand/showcase/suite-main.webp', badge: '01 Main White · Example', alt: 'Pure white background unbranded frosted amber serum bottle example' },
          { src: '/brand/showcase/suite-scene.webp', badge: '02 Lifestyle · Example', alt: 'Minimal sunlit bathroom vanity tray lifestyle scene example' },
          { src: '/brand/showcase/suite-detail.webp', badge: '06 Details · Example', alt: 'Macro close-up of matte ribbed pump collar and frosted glass shoulder example' },
        ]
    const precheckAuto = isZh
      ? [
          '最长边像素范围校验（Amazon 公开要求 500–10000px，双边 > 1000px 放大查看提醒）',
          '首期输出格式校验（JPEG / PNG）与主图零文字叠加图层检查',
          '主图不透明纯白背景（#FFFFFF）铺底验证与编码文件 SHA-256 核对',
        ]
      : [
          'Longest-edge pixel check (500–10000px Amazon technical requirement + >1000px zoom recommendation)',
          'Format check (JPEG / PNG) and strict zero-overlay lock on Main White slot',
          'Opaque pure white (#FFFFFF) background export check and encoded SHA-256 verification',
        ]
    const precheckManual = isZh
      ? [
          '主图主体占比与白底纯度视觉复核（无可靠前景蒙版时不伪造自动通过）',
          'Amazon 美国站具体二级类目规范与商品底图水印/配件核对',
        ]
      : [
          'Main image subject fill ratio & white background edge inspection (never auto-passed without proof)',
          'Amazon US Seller Central subcategory rules and source watermark / prop review',
        ]

    return `
      <section class="section-band is-alt" id="workflow-spec">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? `${MARKETING_CATALOG.ecommerceSlots} 个标准槽位规划与成品预览` : `${MARKETING_CATALOG.ecommerceSlots} Standard Suite Slots & Output Preview`}</h2>
            <p>${isZh ? '统一使用一套已确认尺寸、材质与卖点生成整套图文，任意槽位可独立重新生成或发送至工作站精修回填。' : 'One confirmed spec sheet drives all 7 slots; regenerate single slots anytime or refine in Image Studio non-destructively.'}</p>
          </div>
          <div class="suite-slots-grid">
            ${MARKETING_CATALOG.ecommerceSlotKeys.map((key) => {
              const slot = slotMap[key]
              return `
                <article class="suite-slot-card">
                  <span class="quota-badge tabular-num">${escapeHtml(slot.code)}</span>
                  <h3>${escapeHtml(slot.label)}</h3>
                  <p>${escapeHtml(slot.desc)}</p>
                </article>`
            }).join('')}
          </div>
          <div class="feature-suite-gallery">
            ${photos.map(photo => `
              <figure class="suite-thumb-card">
                <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt)}" width="600" height="600" loading="lazy" decoding="async" />
                <figcaption>${escapeHtml(photo.badge)}</figcaption>
              </figure>
            `).join('')}
          </div>
        </div>
      </section>
      <section class="section-band" id="precheck-spec">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? 'Amazon 美国站合规预检与 0 积分交付保障' : 'Amazon US Compliance Precheck & 0-Credit Delivery'}</h2>
            <p>${isZh ? '诚实区分可程序验证项与需人工核对项，图层编辑、合规预检与全套 ZIP 打包均为 0 积分。' : 'Honest separation between verifiable technical checks and manual reviews — editing, precheck, and ZIP export cost 0 credits.'}</p>
          </div>
          <div class="credits-layout">
            <article class="pricing-panel-card">
              <h3>${isZh ? '自动技术校验项' : 'Automated Technical Checks'}</h3>
              <ul class="pricing-bullet-list">
                ${precheckAuto.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
              </ul>
            </article>
            <article class="pricing-panel-card">
              <h3>${isZh ? '显式人工复核提醒（不冒充自动通过）' : 'Explicit Manual Review Prompts'}</h3>
              <ul class="pricing-bullet-list">
                ${precheckManual.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
              </ul>
            </article>
          </div>
        </div>
      </section>`.trim()
  }

  if (slug === 'bg-remove-toolbox') {
    const tryHref = isZh ? '/try' : '/en/try'
    const toolboxItems = isZh
      ? [
          {
            name: '批量智能抠图',
            badge: `每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费 · 超出 ${MARKETING_CATALOG.syncPrices.bgRemove} 积分/张`,
            detail: '按上海时间（Asia/Shanghai）每月 1 日重置免费额度；每批最多 20 张 / 150 MB，透明 PNG 与纯色背景在本地 0 积分切换。',
          },
          {
            name: '纯本地加水印',
            badge: '0 积分 · 不上传服务器',
            detail: '支持文字与透明 Logo 单点或平铺水印，浏览器画布直接输出高清成品；单图现可直接在 /try 免登录试玩。',
          },
          {
            name: '电商尺寸转比例',
            badge: '留白/裁剪 0 积分 · AI 扩图按次',
            detail: '内置 Amazon、Temu、Shopee、抖音主图尺寸预设，留白填充与智能裁剪均 0 积分，也可一键进入 /try 试用。',
          },
          {
            name: '批处理流水线',
            badge: '0 积分 · 本地串联',
            detail: '一次配置「转比例 → 加水印」，自动化处理整批商品图并打包下载，全程浏览器本地完成。',
          },
        ]
      : [
          {
            name: 'Batch Background Removal',
            badge: `${MARKETING_CATALOG.bgRemoveMonthlyFree} free/mo · ${MARKETING_CATALOG.syncPrices.bgRemove} cr/img after`,
            detail: 'Monthly quota resets in Asia/Shanghai time. Batch up to 20 images / 150 MB; switching transparent vs solid bg runs locally for 0 credits.',
          },
          {
            name: 'Browser-Local Watermark',
            badge: '0 Credits · Zero Uploads',
            detail: 'Single-spot or tiled text & transparent logo watermarks rendered in Canvas 2D. Try single images right now at /en/try.',
          },
          {
            name: 'Marketplace Aspect Ratio',
            badge: 'Pad/Crop 0 cr · Optional Outpaint',
            detail: 'One-click presets for Amazon, Temu, Shopee, and TikTok; Pad and Crop run locally at 0 credits.',
          },
          {
            name: 'Resize → Watermark Pipeline',
            badge: '0 Credits · Automated',
            detail: 'Configure Resize → Watermark once and process an entire batch locally without uploading files.',
          },
        ]

    return `
      <section class="section-band is-alt" id="workflow-spec">
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? '精准透明抠图对比与 4 大工具箱能力' : 'Transparent Cutout Precision & 4 Toolbox Utilities'}</h2>
            <p>${isZh ? '拖动查看复杂背景商品抠图后的透明边缘表现；纯本地加水印与转比例现已开放免登录试玩。' : 'Drag to inspect transparent cutout edges. Try local Watermark and Aspect Ratio right in your browser without logging in.'}</p>
          </div>
          <div class="feature-split-showcase">
            <div class="showcase-card">
              <div class="showcase-stage">
                ${renderBeforeAfterCompare({
                  beforeSrc: '/brand/showcase/cutout-before.webp',
                  afterSrc: '/brand/showcase/cutout-after.webp',
                  beforeAlt: isZh ? '厨房亚麻台面实拍原图示例' : 'Original kitchen countertop tumbler photo example',
                  afterAlt: isZh ? '透明背景智能抠图结果示例' : 'Transparent background product cutout example',
                  beforeLabel: isZh ? '原图 · 示例' : 'Original · Example',
                  afterLabel: isZh ? '透明抠图 · 示例' : 'Transparent Cutout · Example',
                  sliderAria: isZh ? '拖动对比原图与透明抠图效果' : 'Compare original photo and transparent cutout',
                  width: 800,
                  height: 533,
                  checkerboard: true,
                  initialPercent: 48,
                })}
              </div>
            </div>
            <div class="feature-tools-grid">
              ${toolboxItems.map(item => `
                <article class="feature-tool-card">
                  <div class="feature-tool-head">
                    <strong>${escapeHtml(item.name)}</strong>
                    <span class="toolbox-cost-tag tabular-num">${escapeHtml(item.badge)}</span>
                  </div>
                  <p>${escapeHtml(item.detail)}</p>
                </article>
              `).join('')}
            </div>
          </div>
        </div>
      </section>
      <section class="section-band" id="platform-presets">
        <div class="container">
          <div class="section-head-row">
            <div class="section-head">
              <h2>${isZh ? '内置电商平台主图尺寸预设' : 'Built-In Marketplace Size Presets'}</h2>
              <p>${isZh ? '同步自工作台尺寸目录（shared/platform-sizes.ts），免登录试玩页同样支持常用比例转换。' : 'Synced with shared/platform-sizes.ts — test aspect ratios locally at no cost.'}</p>
            </div>
            <a class="btn-primary" href="${tryHref}" data-cta="feature-bg-remove-try"><span>${isZh ? '免登录试玩本地水印与转比例' : 'Launch Local Playground'}</span>${arrowRightSvg()}</a>
          </div>
          <div class="pricing-cards-grid">
            ${MARKETING_CATALOG.platformPresets.map(preset => `
              <article class="pricing-card">
                <span class="quota-badge tabular-num">${preset.width} × ${preset.height}</span>
                <h3>${escapeHtml(isZh ? preset.label : `${preset.platform.toUpperCase()} (${preset.width}×${preset.height})`)}</h3>
                <p>${isZh ? `留白填充或居中智能裁剪模式均 0 积分本地输出。` : `Local Padding Fill & Smart Crop export at 0 credits.`}</p>
              </article>
            `).join('')}
          </div>
        </div>
      </section>`.trim()
  }

  if (slug === 'free-canvas') {
    return `
      <section class="section-band is-alt" id="model-pricing" data-live-pricing>
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? `画布接入的 ${MARKETING_CATALOG.imageModels.length} 款图像模型与 ${MARKETING_CATALOG.videoGenerationModels.length} 款视频生成引擎` : `${MARKETING_CATALOG.imageModels.length} Image Models & ${MARKETING_CATALOG.videoGenerationModels.length} Video Generation Engines on Canvas`}</h2>
            <p>${isZh ? '全部价格直接同步自 shared/image-models.ts 与 shared/video-models.ts，视频成品在「我的资产」保留 30 天。' : 'All rates derive from shared/image-models.ts & shared/video-models.ts with 30-day video retention in My Assets.'}</p>
          </div>
          <div class="models-stack">
            <div class="model-block">
              <div class="model-block-head"><h3>${isZh ? `文生图模型单价（${MARKETING_CATALOG.imageModels.length} 款）` : `Text-to-Image Rates (${MARKETING_CATALOG.imageModels.length} Models)`}</h3></div>
              ${renderImageModelsMatrix(locale)}
            </div>
            <div class="model-block">
              <div class="model-block-head"><h3>${isZh ? '文生视频 / 图生视频模型单价' : 'Text-to-Video & Image-to-Video Rates'}</h3></div>
              ${renderVideoGenerationTable(locale)}
            </div>
          </div>
        </div>
      </section>`.trim()
  }

  if (slug === 'video-replication') {
    return `
      <section class="section-band is-alt" id="replication-matrix" data-live-pricing>
        <div class="container">
          <div class="section-head">
            <h2>${isZh ? 'Seedance 2.0 Fast 720p 视频复刻规格与 3×3 计费矩阵' : 'Seedance 2.0 Fast 720p Specs & 3×3 Tier Matrix'}</h2>
            <p>${isZh ? '直连 shared/video-replication.ts，支持 2–15 秒参考视频生成 4–15 秒 720p 成片，提交前展示当期精确报价。' : 'Synced with shared/video-replication.ts for 2–15s reference → 4–15s 720p outputs with live upfront matrix quotes.'}</p>
          </div>
          ${renderReplicationMatrixPanel(locale)}
        </div>
      </section>`.trim()
  }

  // email-assistant
  const langs = MARKETING_CATALOG.emailLanguages.map(lang => (
    isZh ? lang.label : (EMAIL_LANG_EN_LABELS[lang.value] ?? lang.value.toUpperCase())
  ))
  const emailRecs = isZh
    ? {
        'deepseek:deepseek-flash': '中文开发信、日语回复与大批量 CSV 高性价比之选',
        'deepseek:deepseek-v4-pro': '复杂商务谈判条款、长文结构推理润色',
        'ai-gateway:gemini-3.8-flash': '英语及法/德/西/葡/意等欧洲语种地道润色推荐',
      }
    : {
        'deepseek:deepseek-flash': 'Best value for Chinese & Japanese outreach and large CSV queues',
        'deepseek:deepseek-v4-pro': 'Complex commercial terms and upgraded reasoning',
        'ai-gateway:gemini-3.8-flash': 'Recommended for English and FR/DE/ES/PT/IT European outreach',
      }

  return `
    <section class="section-band is-alt" id="workflow-spec">
      <div class="container">
        <div class="section-head">
          <h2>${isZh ? `支持 ${MARKETING_CATALOG.emailLanguageCount} 大语种与 3 款平台模型透明单价` : `${MARKETING_CATALOG.emailLanguageCount} Languages & 3 Platform Language Models`}</h2>
          <p>${isZh ? '覆盖回复、总结、润色与语法检查 4 种任务，支持单封与最多 50 条 CSV 批量队列，历史保留 7 天。' : 'Reply, Summarize, Polish, and Fix Grammar across 8 languages with single & 50-row CSV batch queues (7-day retention).'}</p>
        </div>
        <div class="email-lang-chips feature-lang-strip">
          ${langs.map(label => `<span class="lang-chip">${escapeHtml(label)}</span>`).join('')}
        </div>
        <div class="table-scroll">
          <table class="model-table">
            <thead>
              <tr>
                <th scope="col">${isZh ? '平台模型' : 'Platform Model'}</th>
                <th scope="col">${isZh ? '每次成功生成' : 'Per Succeeded Message'}</th>
                <th scope="col">${isZh ? '适用场景' : 'Recommended Use'}</th>
              </tr>
            </thead>
            <tbody>
              ${MARKETING_CATALOG.emailModels.map(m => `
                <tr>
                  <td><strong>${escapeHtml(m.label)}</strong></td>
                  <td class="tabular-num price-cell">${m.credits} ${isZh ? '积分/封' : 'cr / msg'}</td>
                  <td>${escapeHtml(emailRecs[m.id as keyof typeof emailRecs] ?? '')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </section>`.trim()
}

export function renderFeaturesIndexHead(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const copy = FEATURES_INDEX_COPY[locale]
  const canonicalUrl = `${CANONICAL_ORIGIN}${featuresIndexPath(locale)}`
  const zhUrl = `${CANONICAL_ORIGIN}/features`
  const enUrl = `${CANONICAL_ORIGIN}/en/features`
  const homeUrl = isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: copy.seo.title,
        description: copy.seo.description,
        url: canonicalUrl,
        inLanguage: isZh ? 'zh-CN' : 'en',
      },
      {
        '@type': 'SoftwareApplication',
        name: isZh ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI',
        url: homeUrl,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        inLanguage: isZh ? 'zh-CN' : 'en',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: isZh
            ? `注册赠 ${MARKETING_CATALOG.initialCredits} 积分，抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费，本地试玩 0 积分`
            : `${MARKETING_CATALOG.initialCredits} welcome credits, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly cutouts, 0-credit local tools`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isZh ? '首页' : 'Home', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: isZh ? '场景专题' : 'Features', item: canonicalUrl },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: FEATURE_SLUGS.map((slug, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: FEATURES_DETAIL_COPY[locale][slug].cardTitle,
          url: `${CANONICAL_ORIGIN}${featurePath(locale, slug)}`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: copy.faqs.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  }

  return renderSeoHead({
    locale,
    title: copy.seo.title,
    description: copy.seo.description,
    canonicalUrl,
    hreflangZhUrl: zhUrl,
    hreflangEnUrl: enUrl,
    hreflangDefaultUrl: zhUrl,
    ogImageAlt: copy.seo.ogImageAlt,
    ogType: 'website',
    jsonLd,
    assetTags,
  })
}

export function renderFeaturesIndexBody(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const copy = FEATURES_INDEX_COPY[locale]
  const switchLangHref = isZh ? '/en/features' : '/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const shellOpts = {
    locale,
    activeNav: 'features' as const,
    switchLangHref,
    assetTags,
  }

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1">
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
              data-cta="features-index-hero-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.hero.primaryGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.hero.primaryAuthed)}"
            ><span>${escapeHtml(copy.hero.primaryGuest)}</span>${arrowRightSvg()}</a>
            <a class="btn-secondary btn-lg" href="${tryHref}" data-cta="features-index-hero-try">${escapeHtml(copy.hero.tryCta)}</a>
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="workflows">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.gridTitle)}</h2>
            <p>${escapeHtml(copy.gridLead)}</p>
          </div>
          <div class="features-hub-grid">
            ${FEATURE_SLUGS.map((slug) => {
              const item = FEATURES_DETAIL_COPY[locale][slug]
              const href = featurePath(locale, slug)
              return `
                <article class="feature-hub-card">
                  <div class="feature-hub-top">
                    <span class="vendor-tag">${escapeHtml(item.cardBadge)}</span>
                    <code class="route-pill">${escapeHtml(item.authedRoute)}</code>
                  </div>
                  <h3><a href="${href}">${escapeHtml(item.cardTitle)}</a></h3>
                  <p>${escapeHtml(item.cardSummary)}</p>
                  <ul class="cap-chips">
                    ${item.cardHighlights.map(h => `<li>${escapeHtml(h)}</li>`).join('')}
                  </ul>
                  <div class="feature-hub-foot">
                    <a class="help-card-link" href="${href}">${isZh ? '进入场景专题' : 'Explore workflow'} ${arrowRightSvg()}</a>
                  </div>
                </article>`
            }).join('')}
          </div>
        </div>
      </section>

      <section class="section-band" id="local-trial-callout">
        <div class="container">
          <div class="try-callout-box">
            <div class="try-callout-copy">
              <span class="quota-badge">${escapeHtml(copy.tryBanner.badge)}</span>
              <h2>${escapeHtml(copy.tryBanner.title)}</h2>
              <p>${escapeHtml(copy.tryBanner.lead)}</p>
              <ul class="pricing-bullet-list">
                ${copy.tryBanner.bullets.map(b => `<li>${checkCircleSvg()}<span>${escapeHtml(b)}</span></li>`).join('')}
              </ul>
            </div>
            <div class="try-callout-action">
              <a class="btn-primary btn-lg" href="${tryHref}" data-cta="features-index-banner-try"><span>${escapeHtml(copy.tryBanner.ctaLabel)}</span>${arrowRightSvg()}</a>
            </div>
          </div>
        </div>
      </section>

      ${renderFaqSection(copy.faqTitle, copy.faqs)}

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
              data-cta="features-index-bottom-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.bottomCta.primaryGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.bottomCta.primaryAuthed)}"
            >${escapeHtml(copy.bottomCta.primaryGuest)}</a>
            <a class="btn-secondary btn-lg" href="${pricingHref}">${escapeHtml(copy.bottomCta.pricingLabel)}</a>
          </div>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderFeaturesIndexDocument(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const htmlLang = locale === 'zh-CN' ? 'zh-CN' : 'en'
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderFeaturesIndexHead(locale, assetTags)}
  </head>
  <body>
${renderFeaturesIndexBody(locale, assetTags)}
  </body>
</html>
`
}

export function renderFeatureDetailHead(
  locale: MarketingLocale,
  slug: FeatureSlug,
  assetTags: RenderAssetTags = {},
): string {
  const isZh = locale === 'zh-CN'
  const content: FeatureDetailContent = FEATURES_DETAIL_COPY[locale][slug]
  const zhUrl = `${CANONICAL_ORIGIN}/features/${slug}`
  const enUrl = `${CANONICAL_ORIGIN}/en/features/${slug}`
  const canonicalUrl = isZh ? zhUrl : enUrl
  const homeUrl = isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en`
  const indexUrl = isZh ? `${CANONICAL_ORIGIN}/features` : `${CANONICAL_ORIGIN}/en/features`

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: `${content.cardTitle} · ${isZh ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI'}`,
        url: canonicalUrl,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        inLanguage: isZh ? 'zh-CN' : 'en',
        description: content.seo.appDescription,
        featureList: content.seo.featureList,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: isZh
            ? `注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张智能抠图免费，纯本地工具 0 积分`
            : `${MARKETING_CATALOG.initialCredits} welcome credits, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free monthly cutouts, 0-credit local tools`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isZh ? '首页' : 'Home', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: isZh ? '场景专题' : 'Features', item: indexUrl },
          { '@type': 'ListItem', position: 3, name: content.navLabel, item: canonicalUrl },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: content.faqs.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  }

  return renderSeoHead({
    locale,
    title: content.seo.title,
    description: content.seo.description,
    canonicalUrl,
    hreflangZhUrl: zhUrl,
    hreflangEnUrl: enUrl,
    hreflangDefaultUrl: zhUrl,
    ogImageAlt: content.seo.ogImageAlt,
    ogType: 'website',
    jsonLd,
    assetTags,
  })
}

export function renderFeatureDetailBody(
  locale: MarketingLocale,
  slug: FeatureSlug,
  assetTags: RenderAssetTags = {},
): string {
  const isZh = locale === 'zh-CN'
  const content = FEATURES_DETAIL_COPY[locale][slug]
  const switchLangHref = isZh ? `/en/features/${slug}` : `/features/${slug}`
  const homeHref = isZh ? '/' : '/en'
  const indexHref = featuresIndexPath(locale)
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const currentIdx = FEATURE_SLUGS.indexOf(slug)
  const prevSlug = FEATURE_SLUGS[(currentIdx - 1 + FEATURE_SLUGS.length) % FEATURE_SLUGS.length]
  const nextSlug = FEATURE_SLUGS[(currentIdx + 1) % FEATURE_SLUGS.length]
  const prevFeature = FEATURES_DETAIL_COPY[locale][prevSlug]
  const nextFeature = FEATURES_DETAIL_COPY[locale][nextSlug]

  const shellOpts = {
    locale,
    activeNav: 'features' as const,
    switchLangHref,
    assetTags,
  }

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1" data-locale="${locale}">
      <section class="pricing-hero">
        <div class="container">
          <nav class="help-breadcrumb" aria-label="${isZh ? '面包屑导航' : 'Breadcrumb'}">
            <a href="${homeHref}">${isZh ? '首页' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <a href="${indexHref}">${isZh ? '场景专题' : 'Features'}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">${escapeHtml(content.navLabel)}</span>
          </nav>
          <p class="eyebrow">${escapeHtml(content.eyebrow)}</p>
          <h1>${escapeHtml(content.hero.title)}</h1>
          <p class="pricing-lead">${escapeHtml(content.hero.lead)}</p>
          <div class="hero-actions">
            <a
              class="btn-primary btn-lg"
              href="/register"
              data-auth-cta
              data-cta="feature-${slug}-hero-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(content.guestCtaLabel)}"
              data-authed-href="${escapeHtml(content.authedRoute)}"
              data-authed-label="${escapeHtml(content.authedCtaLabel)}"
            ><span>${escapeHtml(content.guestCtaLabel)}</span>${arrowRightSvg()}</a>
            <a class="btn-secondary btn-lg" href="${escapeHtml(content.hero.secondaryHref)}"${content.hero.secondaryIsTry ? ` data-cta="feature-${slug}-hero-try"` : ''}>${escapeHtml(content.hero.secondaryLabel)}</a>
          </div>
          <ul class="feature-hero-pills">
            ${content.hero.highlights.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
        </div>
      </section>

      ${renderFeatureShowcaseBlock(locale, slug)}

      <section class="section-band" id="workflow-steps">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(content.stepsTitle)}</h2>
          </div>
          <div class="feature-steps-grid">
            ${content.steps.map(s => `
              <article class="feature-step-card">
                <span class="quota-badge tabular-num">${escapeHtml(s.step)}</span>
                <h3>${escapeHtml(s.title)}</h3>
                <p>${escapeHtml(s.detail)}</p>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      ${renderFaqSection(isZh ? '专题常见问题' : 'Workflow FAQ', content.faqs)}

      <section class="section-band" id="related-resources">
        <div class="container">
          <div class="credits-layout">
            <div class="feature-related-block">
              <h2>${isZh ? '相关帮助文档' : 'Related Help Articles'}</h2>
              <div class="feature-related-list">
                ${content.relatedHelp.map(help => {
                  const href = isZh ? `/help/${help.slug}` : `/en/help/${help.slug}`
                  return `
                    <a class="help-card" href="${href}">
                      <h3>${escapeHtml(help.label)}</h3>
                      <p>${escapeHtml(help.summary)}</p>
                      <span class="help-card-link">${isZh ? '阅读文档' : 'Read guide'} ${arrowRightSvg()}</span>
                    </a>`
                }).join('')}
              </div>
            </div>
            <div class="feature-related-block">
              <h2>${isZh ? '探索相邻工作流' : 'Explore Adjacent Workflows'}</h2>
              <div class="feature-related-list">
                <a class="help-card" href="${featurePath(locale, prevSlug)}">
                  <span class="help-pager-label">← ${isZh ? '上一专题' : 'Previous Workflow'}</span>
                  <h3>${escapeHtml(prevFeature.cardTitle)}</h3>
                  <p>${escapeHtml(prevFeature.cardSummary)}</p>
                </a>
                <a class="help-card" href="${featurePath(locale, nextSlug)}">
                  <span class="help-pager-label">${isZh ? '下一专题' : 'Next Workflow'} →</span>
                  <h3>${escapeHtml(nextFeature.cardTitle)}</h3>
                  <p>${escapeHtml(nextFeature.cardSummary)}</p>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="cta-band">
        <div class="container cta-box">
          <div>
            <h2>${escapeHtml(content.bottomCta.title)}</h2>
            <p>${escapeHtml(content.bottomCta.lead)}</p>
          </div>
          <div class="cta-actions">
            <a
              class="btn-primary btn-lg"
              href="/register"
              data-auth-cta
              data-cta="feature-${slug}-bottom-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(content.guestCtaLabel)}"
              data-authed-href="${escapeHtml(content.authedRoute)}"
              data-authed-label="${escapeHtml(content.authedCtaLabel)}"
            >${escapeHtml(content.guestCtaLabel)}</a>
            <a class="btn-secondary btn-lg" href="${indexHref}">${isZh ? '全部 6 大专题' : 'All 6 Workflows'}</a>
            <a class="btn-secondary btn-lg" href="${pricingHref}">${isZh ? '透明积分表' : 'Pricing'}</a>
          </div>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderFeatureDetailDocument(
  locale: MarketingLocale,
  slug: FeatureSlug,
  assetTags: RenderAssetTags = {},
): string {
  const htmlLang = locale === 'zh-CN' ? 'zh-CN' : 'en'
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderFeatureDetailHead(locale, slug, assetTags)}
  </head>
  <body>
${renderFeatureDetailBody(locale, slug, assetTags)}
  </body>
</html>
`
}
