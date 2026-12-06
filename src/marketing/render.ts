import { MARKETING_CATALOG } from './catalog.js'
import {
  CANONICAL_ORIGIN,
  LANDING_COPY,
  type LandingLocaleCopy,
  type MarketingLocale,
} from './copy.js'
import {
  arrowRightSvg,
  bootScript,
  brandMarkSvg,
  checkCircleSvg,
  chevronDownSvg,
  escapeHtml,
  renderBeforeAfterCompare,
  renderSeoHead,
  renderSiteFooter,
  renderSiteHeader,
  type RenderAssetTags,
} from './layout.js'

export type { RenderAssetTags }

function buildLandingJsonLd(locale: MarketingLocale, copy: LandingLocaleCopy) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: locale === 'zh-CN' ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI',
        alternateName: 'Pixel AIGC',
        url: copy.seo.canonicalUrl,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web',
        inLanguage: locale === 'zh-CN' ? 'zh-CN' : 'en',
        description: copy.seo.appDescription,
        featureList: copy.seo.featureList,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          description: locale === 'zh-CN'
            ? `新用户注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，智能抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费，纯本地工具 0 积分`
            : `${MARKETING_CATALOG.initialCredits} starter credits on registration, ${MARKETING_CATALOG.bgRemoveMonthlyFree} free cutouts/month, and 0-credit local tools`,
        },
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

export function renderLandingHead(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const copy = LANDING_COPY[locale]
  return renderSeoHead({
    locale,
    title: copy.seo.title,
    description: copy.seo.description,
    canonicalUrl: copy.seo.canonicalUrl,
    hreflangZhUrl: `${CANONICAL_ORIGIN}/`,
    hreflangEnUrl: `${CANONICAL_ORIGIN}/en`,
    hreflangDefaultUrl: `${CANONICAL_ORIGIN}/`,
    ogImageAlt: copy.seo.ogImageAlt,
    ogType: 'website',
    jsonLd: buildLandingJsonLd(locale, copy),
    includeCallbackFallback: true,
    assetTags,
  })
}

function renderPreviewWorkstation(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const ws = copy.hero.workstationPreview
  const defaultModel = MARKETING_CATALOG.imageModels.find(m => m.id === 'dragoncode:gpt-image-2') ?? MARKETING_CATALOG.imageModels[0]
  const c1k = defaultModel.creditsPerImage['1k'] ?? 4
  const c2k = defaultModel.creditsPerImage['2k'] ?? 6
  const c4k = defaultModel.creditsPerImage['4k'] ?? 14
  const resButtons = [
    { key: '1k', label: '1K', credits: c1k, active: false },
    { key: '2k', label: '2K', credits: c2k, active: true },
    { key: '4k', label: '4K', credits: c4k, active: false },
  ]

  return `
    <div class="preview-pane is-active" role="tabpanel" id="panel-workstation" aria-labelledby="tab-workstation" data-preview-panel="workstation">
      <div class="studio-split">
        <div class="studio-stage">
          <div class="studio-tool-strip" aria-label="${escapeHtml(copy.hero.previewTabs[0].label)}">
            ${ws.tools.map((tool, index) => `<span class="studio-tool-pill${index === 0 ? ' is-current' : ''}">${escapeHtml(tool)}</span>`).join('')}
          </div>
          <div class="studio-artboard-frame">
            ${renderBeforeAfterCompare({
              beforeSrc: '/brand/showcase/studio-before.webp',
              afterSrc: '/brand/showcase/studio-after.webp',
              beforeAlt: locale === 'zh-CN' ? '木桌日常光实拍原图示例' : 'Original tabletop product snapshot example',
              afterAlt: locale === 'zh-CN' ? '棚拍石材台面与侧光重打光效果示例' : 'Studio stone plinth directional relighting example',
              beforeLabel: copy.showcaseSection.studioBeforeLabel,
              afterLabel: copy.showcaseSection.studioAfterLabel,
              sliderAria: copy.showcaseSection.studioSliderAria,
              width: 800,
              height: 533,
              initialPercent: 52,
            })}
          </div>
        </div>
        <div class="studio-inspector">
          <div class="inspector-field">
            <span class="inspector-label">${escapeHtml(ws.promptLabel)}</span>
            <p class="inspector-prompt">${escapeHtml(ws.promptText)}</p>
          </div>
          <div class="inspector-field">
            <span class="inspector-label">${escapeHtml(ws.resolutionLabel)}</span>
            <div class="inspector-seg" role="group" aria-label="${escapeHtml(ws.resolutionLabel)}">
              ${resButtons.map(btn => `<button type="button" class="seg-btn${btn.active ? ' is-selected' : ''}" data-res-choice="${btn.key}" data-res-credits="${btn.credits}" aria-pressed="${btn.active ? 'true' : 'false'}">${btn.label}</button>`).join('')}
            </div>
          </div>
          <div class="inspector-meta-row">
            <span>${escapeHtml(ws.modelLabel)}</span>
            <span class="tabular-num">${escapeHtml(ws.outputLabel)} · <span data-res-credits-value>${c2k}</span> ${escapeHtml(ws.costSuffix)}</span>
          </div>
          <div class="inspector-submit-bar">
            <span class="inspector-submit-btn">${escapeHtml(ws.actionLabel)} · <strong class="tabular-num" data-res-credits-value>${c2k}</strong> ${escapeHtml(ws.costSuffix)}</span>
          </div>
        </div>
      </div>
    </div>`.trim()
}

function renderPreviewCanvas(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const cv = copy.hero.canvasPreview
  return `
    <div class="preview-pane" role="tabpanel" id="panel-canvas" aria-labelledby="tab-canvas" data-preview-panel="canvas" hidden>
      <div class="canvas-board">
        <div class="canvas-mode-bar">
          ${cv.modeLabels.map((m, i) => `<span class="canvas-mode-chip${i === 2 ? ' is-accent' : ''}">${escapeHtml(m)}</span>`).join('')}
        </div>
        <div class="canvas-nodes-row">
          ${cv.nodes.map((node, i) => `
            <div class="canvas-node">
              <div class="canvas-node-thumb">
                <span class="canvas-node-kind">${i === 0 ? 'IMG' : i === 1 ? 'VID' : 'REP'}</span>
              </div>
              <strong>${escapeHtml(node.title)}</strong>
              <span>${escapeHtml(node.meta)}</span>
            </div>
          `).join('<div class="canvas-connector" aria-hidden="true"></div>')}
        </div>
        <div class="canvas-video-strip">
          <div class="canvas-video-strip-head">
            <span>${escapeHtml(cv.videoModelsHeading)}</span>
            <span>${escapeHtml(cv.replicationNote)}</span>
          </div>
          <div class="canvas-video-chips">
            ${MARKETING_CATALOG.videoCapabilities.map(v => `
              <div class="canvas-video-chip">
                <strong>${escapeHtml(v.label)}</strong>
                <span class="tabular-num">${escapeHtml(locale === 'zh-CN' ? v.pricingSummaryZh : v.pricingSummaryEn)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>`.trim()
}

function renderPreviewEcommerce(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const ec = copy.hero.ecommercePreview
  return `
    <div class="preview-pane" role="tabpanel" id="panel-ecommerce" aria-labelledby="tab-ecommerce" data-preview-panel="ecommerce" hidden>
      <div class="suite-preview">
        <div class="suite-header">
          <div>
            <strong>${escapeHtml(ec.projectTitle)}</strong>
            <span>${escapeHtml(ec.marketplace)}</span>
          </div>
          <span class="suite-export-pill">${escapeHtml(ec.exportBadge)}</span>
        </div>
        <div class="suite-main-grid">
          <div class="suite-artboard">
            <div class="suite-artboard-paper">
              <span class="suite-slot-active-label" data-suite-active-label>${escapeHtml(ec.slots[0].name)}</span>
              <div class="suite-photo-stage">
                <img
                  src="/brand/showcase/suite-main.webp"
                  alt="${escapeHtml(copy.showcaseSection.suitePhotos[0].alt)}"
                  width="600"
                  height="600"
                  loading="lazy"
                  decoding="async"
                />
                <span class="suite-spec-tag">${locale === 'zh-CN' ? '30 ml · 磨砂玻璃 · 尺寸校准' : '30 ml · Frosted Glass · Spec Layer'}</span>
              </div>
            </div>
            <div class="suite-slot-strip" role="group" aria-label="${escapeHtml(ec.marketplace)}">
              ${ec.slots.map((slot, index) => `
                <button type="button" class="suite-slot-chip${index === 0 ? ' is-selected' : ''}" data-suite-slot="${escapeHtml(slot.name)}" aria-pressed="${index === 0 ? 'true' : 'false'}">
                  <span class="slot-dot"></span>
                  <span>${escapeHtml(slot.name)}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="suite-precheck-panel">
            <strong>${escapeHtml(ec.precheckTitle)}</strong>
            <ul>
              ${ec.precheckItems.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    </div>`.trim()
}

function renderPreviewToolbox(copy: LandingLocaleCopy): string {
  const tb = copy.hero.toolboxPreview
  return `
    <div class="preview-pane" role="tabpanel" id="panel-toolbox" aria-labelledby="tab-toolbox" data-preview-panel="toolbox" hidden>
      <div class="toolbox-preview">
        <div class="toolbox-grid">
          ${tb.tools.map(tool => `
            <div class="toolbox-tile">
              <div class="toolbox-tile-head">
                <strong>${escapeHtml(tool.name)}</strong>
                <span class="toolbox-cost-tag tabular-num">${escapeHtml(tool.cost)}</span>
              </div>
              <p>${escapeHtml(tool.detail)}</p>
            </div>
          `).join('')}
        </div>
        <p class="toolbox-preview-foot">${escapeHtml(tb.quotaNote)}</p>
      </div>
    </div>`.trim()
}

function renderPreviewEmail(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const em = copy.hero.emailPreview
  return `
    <div class="preview-pane" role="tabpanel" id="panel-email" aria-labelledby="tab-email" data-preview-panel="email" hidden>
      <div class="email-preview">
        <div class="email-top-row">
          <div class="email-mode-pills">
            ${em.modes.map((m, i) => `<span class="canvas-mode-chip${i === 0 ? ' is-accent' : ''}">${escapeHtml(m)}</span>`).join('')}
          </div>
          <span class="email-lang-count">${escapeHtml(em.languagesHeading)}</span>
        </div>
        <div class="email-lang-chips">
          ${em.languages.map(lang => `<span class="lang-chip">${escapeHtml(lang)}</span>`).join('')}
        </div>
        <div class="email-draft-box">
          <strong>${escapeHtml(em.sampleSubject)}</strong>
          <p>${escapeHtml(em.sampleBody)}</p>
        </div>
        <div class="email-models-row">
          <span class="email-models-label">${escapeHtml(em.modelsHeading)}</span>
          <div class="email-model-tags">
            ${MARKETING_CATALOG.emailModels.map(m => `<span class="tabular-num">${escapeHtml(m.label)} · ${m.credits} ${locale === 'zh-CN' ? '积分' : 'cr'}</span>`).join('')}
          </div>
        </div>
      </div>
    </div>`.trim()
}

function renderShowcaseSection(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const sc = copy.showcaseSection
  const pricingHref = locale === 'zh-CN' ? '/pricing' : '/en/pricing'
  const suiteGuideHref = locale === 'zh-CN' ? '/help/ecommerce-suite' : '/en/help/ecommerce-suite'
  return `
    <section class="section-band is-alt" id="showcase">
      <div class="container">
        <div class="section-head-row">
          <div class="section-head">
            <h2>${escapeHtml(sc.title)}</h2>
            <p>${escapeHtml(sc.lead)}</p>
          </div>
          <span class="showcase-disclaimer">${escapeHtml(sc.disclaimer)}</span>
        </div>
        <div class="showcase-grid">
          <article class="showcase-card">
            <div class="showcase-stage">
              ${renderBeforeAfterCompare({
                beforeSrc: '/brand/showcase/studio-before.webp',
                afterSrc: '/brand/showcase/studio-after.webp',
                beforeAlt: locale === 'zh-CN' ? '木桌桌面拍摄原图示例' : 'Original casual desk snapshot example',
                afterAlt: locale === 'zh-CN' ? '棚拍石材台面重打光效果示例' : 'Studio stone plinth directional relight example',
                beforeLabel: sc.studioBeforeLabel,
                afterLabel: sc.studioAfterLabel,
                sliderAria: sc.studioSliderAria,
                width: 800,
                height: 533,
                lazy: true,
                initialPercent: 50,
              })}
            </div>
            <div class="showcase-meta">
              <h3>${escapeHtml(sc.studioTitle)}</h3>
              <p>${escapeHtml(sc.studioCaption)}</p>
            </div>
          </article>
          <article class="showcase-card">
            <div class="showcase-stage">
              ${renderBeforeAfterCompare({
                beforeSrc: '/brand/showcase/cutout-before.webp',
                afterSrc: '/brand/showcase/cutout-after.webp',
                beforeAlt: locale === 'zh-CN' ? '厨房亚麻台面原图示例' : 'Original kitchen linen countertop tumbler photo example',
                afterAlt: locale === 'zh-CN' ? '透明背景商品抠图效果示例' : 'Transparent background product cutout result example',
                beforeLabel: sc.cutoutBeforeLabel,
                afterLabel: sc.cutoutAfterLabel,
                sliderAria: sc.cutoutSliderAria,
                width: 800,
                height: 533,
                checkerboard: true,
                lazy: true,
                initialPercent: 48,
              })}
            </div>
            <div class="showcase-meta">
              <h3>${escapeHtml(sc.cutoutTitle)}</h3>
              <p>${escapeHtml(sc.cutoutCaption)}</p>
            </div>
          </article>
        </div>

        <div class="showcase-suite-bar">
          <div class="showcase-suite-copy">
            <h3>${escapeHtml(sc.suiteTitle)}</h3>
            <p>${escapeHtml(sc.suiteLead)}</p>
            <div class="showcase-slot-chips" aria-label="${escapeHtml(sc.suiteTitle)}">
              ${sc.suiteSlots.map(slot => `<span class="showcase-slot-pill"><strong class="tabular-num">${escapeHtml(slot.code)}</strong><span>${escapeHtml(slot.label)}</span></span>`).join('')}
            </div>
            <div class="showcase-suite-links">
              <a class="btn-secondary" href="${locale === 'zh-CN' ? '/features/ecommerce-suite' : '/en/features/ecommerce-suite'}">${locale === 'zh-CN' ? '查看 7 槽位电商套图专题' : 'Explore 7-Slot Suite Workflow'}</a>
              <a class="btn-secondary" href="${pricingHref}">${escapeHtml(sc.pricingLinkLabel)}</a>
              <a class="ghost-link" href="${suiteGuideHref}">${escapeHtml(sc.guideLinkLabel)} →</a>
            </div>
          </div>
          <div class="showcase-suite-thumbs">
            ${sc.suitePhotos.map(photo => `
              <figure class="suite-thumb-card">
                <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.alt)}" width="600" height="600" loading="lazy" decoding="async" />
                <figcaption>${escapeHtml(photo.badge)}</figcaption>
              </figure>
            `).join('')}
          </div>
        </div>
      </div>
    </section>`.trim()
}

function renderImageModelsTable(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const cols = copy.modelsSection.imageColumns
  const unit = copy.modelsSection.perImageUnit
  return `
    <div class="model-block" data-model-group="image">
      <div class="model-block-head">
        <h3>${escapeHtml(copy.modelsSection.imageHeading)}</h3>
      </div>
      <div class="table-scroll">
        <table class="model-table">
          <thead>
            <tr>
              <th scope="col">${escapeHtml(cols.model)}</th>
              <th scope="col">${escapeHtml(cols.vendor)}</th>
              <th scope="col">${escapeHtml(cols.resolutions)}</th>
              <th scope="col">${escapeHtml(cols.credits)}</th>
              <th scope="col">${escapeHtml(cols.maxRefs)}</th>
              <th scope="col">${escapeHtml(cols.note)}</th>
            </tr>
          </thead>
          <tbody>
            ${MARKETING_CATALOG.imageModels.map((model) => {
              const resLabel = model.resolutions.map(r => r.toUpperCase()).join(' / ')
              const c1 = model.creditsPerImage['1k']
              const c2 = model.creditsPerImage['2k']
              const c4 = model.creditsPerImage['4k']
              const priceText = `${c1 ?? '—'} / ${c2 ?? '—'} / ${c4 ?? '—'} ${unit}`
              const hint = locale === 'zh-CN' ? model.hintZh : model.hintEn
              const refText = locale === 'zh-CN' ? `最多 ${model.maxRefImages} 张` : `Up to ${model.maxRefImages}`
              return `
                <tr>
                  <td><strong>${escapeHtml(model.label)}</strong></td>
                  <td><span class="vendor-tag">${escapeHtml(model.vendorLabel)}</span></td>
                  <td class="tabular-num">${escapeHtml(resLabel)}</td>
                  <td class="tabular-num price-cell">${escapeHtml(priceText)}</td>
                  <td class="tabular-num">${escapeHtml(refText)}</td>
                  <td>${escapeHtml(hint)}</td>
                </tr>`
            }).join('')}
          </tbody>
        </table>
      </div>
      <p class="model-footnote">${escapeHtml(copy.modelsSection.imageCreditsNote)}</p>
    </div>`.trim()
}

function renderVideoAndEmailBlocks(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  return `
    <div class="model-block" data-model-group="video">
      <div class="model-block-head">
        <h3>${escapeHtml(copy.modelsSection.videoHeading)}</h3>
      </div>
      <div class="video-grid">
        ${MARKETING_CATALOG.videoCapabilities.map((item) => {
          const modes = locale === 'zh-CN' ? item.modesZh : item.modesEn
          const audio = locale === 'zh-CN' ? item.audioZh : item.audioEn
          const price = locale === 'zh-CN' ? item.pricingSummaryZh : item.pricingSummaryEn
          return `
            <article class="video-card">
              <div class="video-card-top">
                <div>
                  <span class="vendor-tag">${escapeHtml(item.vendorLabel)}</span>
                  <h4>${escapeHtml(item.label)}</h4>
                </div>
                <span class="res-pill tabular-num">${escapeHtml(item.resolutions.join(' / '))}</span>
              </div>
              <p class="video-modes">${escapeHtml(modes)}</p>
              <dl class="video-specs">
                <div>
                  <dt>${locale === 'zh-CN' ? '画幅比例' : 'Ratios'}</dt>
                  <dd class="tabular-num">${escapeHtml(item.ratios.join(' · '))}</dd>
                </div>
                <div>
                  <dt>${locale === 'zh-CN' ? '音频 / 输入' : 'Audio / Input'}</dt>
                  <dd>${escapeHtml(audio)}</dd>
                </div>
                <div>
                  <dt>${locale === 'zh-CN' ? '积分说明' : 'Credits'}</dt>
                  <dd class="tabular-num">${escapeHtml(price)}</dd>
                </div>
              </dl>
            </article>`
        }).join('')}
      </div>
      <div class="email-models-bar">
        <div>
          <strong>${escapeHtml(copy.modelsSection.emailHeading)}</strong>
          <span>${escapeHtml(copy.modelsSection.emailNote)}</span>
        </div>
        <div class="email-models-pills">
          ${MARKETING_CATALOG.emailModels.map(m => `<span class="email-pill tabular-num">${escapeHtml(m.label)} · ${m.credits} ${locale === 'zh-CN' ? '积分/封' : 'cr/msg'}</span>`).join('')}
        </div>
      </div>
    </div>`.trim()
}

export function renderLandingBody(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const isZh = locale === 'zh-CN'
  const copy = LANDING_COPY[locale]
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const featuresPrefix = isZh ? '/features' : '/en/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const capLinks: Record<string, Array<{ label: string; href: string; cta?: string }>> = {
    workstation: [
      { label: isZh ? '商品图专题' : 'Product Photo Workflow', href: `${featuresPrefix}/ai-product-photo` },
    ],
    ecommerce: [
      { label: isZh ? '7 槽位套图专题' : '7-Slot Suite Workflow', href: `${featuresPrefix}/ecommerce-suite` },
    ],
    canvas: [
      { label: isZh ? '自由画布专题' : 'Free Canvas Workflow', href: `${featuresPrefix}/free-canvas` },
      { label: isZh ? '视频复刻专题' : 'Video Replication', href: `${featuresPrefix}/video-replication` },
    ],
    toolbox: [
      { label: isZh ? '抠图与工具箱专题' : 'Cutout & Toolbox', href: `${featuresPrefix}/bg-remove-toolbox` },
      { label: isZh ? '免登录本地试玩' : 'Try Local Tools', href: tryHref, cta: 'landing-cap-try' },
    ],
    email: [
      { label: isZh ? '外贸邮件专题' : 'Email Assistant Workflow', href: `${featuresPrefix}/email-assistant` },
    ],
  }
  const shellOpts = {
    locale,
    activeNav: 'home' as const,
    switchLangHref: copy.nav.switchLangHref,
    inPageAnchors: true,
    assetTags,
  }

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1">
      <section class="hero-section">
        <div class="container hero-grid">
          <div class="hero-copy">
            <h1>${escapeHtml(copy.hero.title)}</h1>
            <p class="hero-lead">${escapeHtml(copy.hero.lead)}</p>
            <div class="hero-actions">
              <a
                class="btn-primary btn-lg"
                href="/register"
                data-auth-cta
                data-cta="landing-hero-register"
                data-guest-href="/register"
                data-guest-label="${escapeHtml(copy.hero.primaryCtaGuest)}"
                data-authed-href="/dashboard"
                data-authed-label="${escapeHtml(copy.hero.primaryCtaAuthed)}"
              ><span>${escapeHtml(copy.hero.primaryCtaGuest)}</span>${arrowRightSvg()}</a>
              <a class="btn-secondary btn-lg" href="${tryHref}" data-cta="landing-hero-try">${isZh ? '免登录试玩本地工具' : 'Try Local Tools Free'}</a>
              <a class="btn-secondary btn-lg" href="${pricingHref}">${escapeHtml(copy.hero.secondaryCta)}</a>
            </div>
            <ul class="hero-guarantees">
              ${copy.hero.guarantees.map(item => `<li>${checkCircleSvg()}<span>${escapeHtml(item)}</span></li>`).join('')}
            </ul>
          </div>

          <div class="hero-workbench" aria-label="${escapeHtml(copy.hero.previewTitle)}">
            <div class="workbench-chrome">
              <div class="chrome-dots" aria-hidden="true"><span></span><span></span><span></span></div>
              <span class="chrome-title">${escapeHtml(copy.hero.previewTitle)}</span>
              <span class="chrome-route" data-preview-route>/image-workstation</span>
            </div>
            <div class="workbench-tabs" role="tablist" aria-label="${escapeHtml(copy.hero.previewTabsAria)}">
              ${copy.hero.previewTabs.map((tab, index) => `
                <button
                  type="button"
                  role="tab"
                  id="tab-${tab.id}"
                  aria-controls="panel-${tab.id}"
                  aria-selected="${index === 0 ? 'true' : 'false'}"
                  tabindex="${index === 0 ? '0' : '-1'}"
                  data-preview-tab="${tab.id}"
                  data-preview-route-value="${tab.route}"
                  data-preview-summary="${escapeHtml(tab.summary)}"
                  class="wb-tab${index === 0 ? ' is-active' : ''}"
                >${escapeHtml(tab.shortLabel)}</button>
              `).join('')}
            </div>
            <p class="workbench-summary" data-preview-summary-text>${escapeHtml(copy.hero.previewTabs[0].summary)}</p>
            <div class="workbench-stage">
              ${renderPreviewWorkstation(locale, copy)}
              ${renderPreviewCanvas(locale, copy)}
              ${renderPreviewEcommerce(locale, copy)}
              ${renderPreviewToolbox(copy)}
              ${renderPreviewEmail(locale, copy)}
            </div>
          </div>
        </div>
      </section>

      ${renderShowcaseSection(locale, copy)}

      <section class="section-band" id="capabilities">
        <div class="container">
          <div class="section-head-row">
            <div class="section-head">
              <h2>${escapeHtml(copy.capabilitiesSection.title)}</h2>
              <p>${escapeHtml(copy.capabilitiesSection.lead)}</p>
            </div>
            <div class="cap-head-actions">
              <a class="btn-secondary" href="${featuresPrefix}">${isZh ? '全部 6 大场景专题' : 'All 6 Feature Guides'} ${arrowRightSvg()}</a>
            </div>
          </div>
          <div class="cap-bento">
            ${copy.capabilitiesSection.items.map(cap => `
              <article class="cap-card${cap.span === 'wide' ? ' is-wide' : ''}">
                <div class="cap-card-head">
                  <h3>${escapeHtml(cap.title)}</h3>
                  <code class="route-pill">${escapeHtml(cap.routeTag)}</code>
                </div>
                <p class="cap-desc">${escapeHtml(cap.description)}</p>
                <ul class="cap-chips">
                  ${cap.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
                <div class="cap-foot-row">
                  <p class="cap-foot">${escapeHtml(cap.footnote)}</p>
                  <div class="cap-links">
                    ${(capLinks[cap.id] ?? []).map(link => `<a class="cap-feature-link" href="${link.href}"${link.cta ? ` data-cta="${link.cta}"` : ''}>${escapeHtml(link.label)} ${arrowRightSvg()}</a>`).join('')}
                  </div>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="models">
        <div class="container">
          <div class="section-head-row">
            <div class="section-head">
              <h2>${escapeHtml(copy.modelsSection.title)}</h2>
              <p>${escapeHtml(copy.modelsSection.lead)}</p>
            </div>
            <div class="filter-group" role="group" aria-label="${escapeHtml(copy.modelsSection.title)}">
              <button type="button" class="filter-btn is-active" data-model-filter="all" aria-pressed="true">${escapeHtml(copy.modelsSection.filters.all)}</button>
              <button type="button" class="filter-btn" data-model-filter="image" aria-pressed="false">${escapeHtml(copy.modelsSection.filters.image)}</button>
              <button type="button" class="filter-btn" data-model-filter="video" aria-pressed="false">${escapeHtml(copy.modelsSection.filters.video)}</button>
            </div>
          </div>
          <div class="models-stack">
            ${renderImageModelsTable(locale, copy)}
            ${renderVideoAndEmailBlocks(locale, copy)}
          </div>
        </div>
      </section>

      <section class="section-band" id="credits">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.creditsSection.title)}</h2>
            <p>${escapeHtml(copy.creditsSection.lead)}</p>
          </div>
          <div class="credits-layout">
            <div class="credits-col">
              <h3>${escapeHtml(copy.creditsSection.freeColumnTitle)}</h3>
              <div class="quota-list">
                ${copy.creditsSection.freeItems.map(item => `
                  <article class="quota-item">
                    <span class="quota-badge tabular-num">${escapeHtml(item.badge)}</span>
                    <div>
                      <h4>${escapeHtml(item.title)}</h4>
                      <p>${escapeHtml(item.description)}</p>
                    </div>
                  </article>
                `).join('')}
              </div>
            </div>
            <div class="credits-col">
              <h3>${escapeHtml(copy.creditsSection.rulesColumnTitle)}</h3>
              <div class="rules-panel">
                ${copy.creditsSection.rulesList.map(rule => `
                  <div class="rule-row">
                    <div class="rule-top">
                      <strong>${escapeHtml(rule.label)}</strong>
                      <span class="rule-value tabular-num">${escapeHtml(rule.value)}</span>
                    </div>
                    <p>${escapeHtml(rule.detail)}</p>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="section-band is-alt" id="faq">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.faqSection.title)}</h2>
            <p>${escapeHtml(copy.faqSection.lead)}</p>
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
              data-cta="landing-bottom-register"
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.bottomCta.primaryGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.bottomCta.primaryAuthed)}"
            >${escapeHtml(copy.bottomCta.primaryGuest)}</a>
            <a class="btn-secondary btn-lg" href="${tryHref}" data-cta="landing-bottom-try">${isZh ? '免费试用本地工具' : 'Try Local Tools'}</a>
            <a class="btn-secondary btn-lg" href="${pricingHref}">${escapeHtml(copy.hero.secondaryCta)}</a>
            <a class="btn-secondary btn-lg" href="/login" data-auth-guest-only data-cta="landing-bottom-login">${escapeHtml(copy.bottomCta.secondary)}</a>
          </div>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderNotFoundHead(assetTags: RenderAssetTags = {}): string {
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>页面未找到 · Page Not Found | PixelsAI</title>
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/brand/pixel-aigc-icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
    ${bootScript(false)}
    ${assetTags.headTags ?? ''}`.trim()
}

export function renderNotFoundBody(assetTags: RenderAssetTags = {}): string {
  return `
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand-link" href="/" aria-label="AIGC 工作台 · PixelsAI">
          ${brandMarkSvg('pa-404-bg')}
          <span class="brand-text">
            <strong>Pixels<span class="brand-accent">AI</span></strong>
            <span class="brand-sub">AIGC 工作台</span>
          </span>
        </a>
        <div class="header-actions">
          <a class="icon-pill" href="/">中文首页</a>
          <a class="icon-pill" href="/en">English</a>
        </div>
      </div>
    </header>
    <main class="not-found-main">
      <div class="container not-found-box">
        <p class="not-found-code tabular-num">404</p>
        <h1>页面未找到 · Page Not Found</h1>
        <p class="not-found-desc">你访问的地址不存在或已迁移。工作台入口位于 <code>/dashboard</code>，计费说明位于 <code>/pricing</code>，帮助中心位于 <code>/help</code>。</p>
        <p class="not-found-desc">The requested page does not exist or has moved. Visit the homepage, pricing, help center, or open your workbench directly.</p>
        <div class="not-found-actions">
          <a class="btn-primary btn-lg" href="/">返回中文首页</a>
          <a class="btn-secondary btn-lg" href="/en">English Home</a>
          <a class="btn-secondary btn-lg" href="/features">场景专题</a>
          <a class="btn-secondary btn-lg" href="/try">免登录本地试玩</a>
          <a class="btn-secondary btn-lg" href="/pricing">计费与积分</a>
          <a class="btn-secondary btn-lg" href="/help">帮助中心</a>
          <a class="btn-secondary btn-lg" href="/dashboard">进入工作台</a>
        </div>
      </div>
    </main>
    ${assetTags.bodyEndTags ?? ''}`.trim()
}

export function renderLandingDocument(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const htmlLang = LANDING_COPY[locale].htmlLang
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderLandingHead(locale, assetTags)}
  </head>
  <body>
${renderLandingBody(locale, assetTags)}
  </body>
</html>
`
}

export function renderNotFoundDocument(assetTags: RenderAssetTags = {}): string {
  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
  <head>
${renderNotFoundHead(assetTags)}
  </head>
  <body>
${renderNotFoundBody(assetTags)}
  </body>
</html>
`
}
