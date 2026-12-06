import { MARKETING_CATALOG } from './catalog.js'
import {
  CANONICAL_ORIGIN,
  GOOGLE_SITE_VERIFICATION,
  LANDING_COPY,
  OG_IMAGE_URL,
  type LandingLocaleCopy,
  type MarketingLocale,
} from './copy.js'

export interface RenderAssetTags {
  headTags?: string
  bodyEndTags?: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function escapeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
}

function brandMarkSvg(gradId: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="32" height="32" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#3CE8BA"/>
        <stop offset="1" stop-color="#12A67F"/>
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="11" fill="url(#${gradId})"/>
    <g fill="#0E1A16">
      <rect x="11" y="7" width="5.5" height="5.5" rx="1.2"/>
      <rect x="18" y="7" width="5.5" height="5.5" rx="1.2"/>
      <rect x="25" y="7" width="5.5" height="5.5" rx="1.2"/>
      <rect x="11" y="14" width="5.5" height="5.5" rx="1.2"/>
      <rect x="32" y="14" width="5.5" height="5.5" rx="1.2"/>
      <rect x="11" y="21" width="5.5" height="5.5" rx="1.2"/>
      <rect x="18" y="21" width="5.5" height="5.5" rx="1.2"/>
      <rect x="25" y="21" width="5.5" height="5.5" rx="1.2"/>
      <rect x="11" y="28" width="5.5" height="5.5" rx="1.2"/>
      <rect x="11" y="35" width="5.5" height="5.5" rx="1.2"/>
    </g>
    <rect x="32" y="35" width="5.5" height="5.5" rx="1.2" fill="#FFFFFF"/>
  </svg>`
}

function sunIconSvg(): string {
  return `<svg class="icon-sun" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
}

function moonIconSvg(): string {
  return `<svg class="icon-moon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
}

function menuIconSvg(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`
}

function arrowRightSvg(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`
}

function checkCircleSvg(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>`
}

function chevronDownSvg(): string {
  return `<svg class="faq-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`
}

function bootScript(includeCallbackFallback: boolean): string {
  const redirectLines = includeCallbackFallback
    ? `var s=window.location.search||'';var h=window.location.hash||'';if(s){var p=new URLSearchParams(s);if(p.has('code')){window.location.replace('/auth/callback'+s+h);return;}if(p.has('creditOrder')){window.location.replace('/dashboard'+s+h);return;}}`
    : ''
  return `<script>(function(){try{${redirectLines}var m=localStorage.getItem('pixel:theme-mode')||'system';var d=m==='dark'||(m==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var t=d?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();</script>`
}

function buildJsonLd(locale: MarketingLocale, copy: LandingLocaleCopy): string {
  const doc = {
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
  return `<script type="application/ld+json">${escapeJsonLd(doc)}</script>`
}

export function renderLandingHead(locale: MarketingLocale, assetTags: RenderAssetTags = {}): string {
  const copy = LANDING_COPY[locale]
  const canonical = escapeHtml(copy.seo.canonicalUrl)
  const title = escapeHtml(copy.seo.title)
  const description = escapeHtml(copy.seo.description)
  const ogImageAlt = escapeHtml(copy.seo.ogImageAlt)
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/" />
    <link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en" />
    <link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${escapeHtml(copy.brandLabel)}" />
    <meta property="og:locale" content="${copy.seo.ogLocale}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${OG_IMAGE_URL}" />
    <meta property="og:image:width" content="512" />
    <meta property="og:image:height" content="512" />
    <meta property="og:image:alt" content="${ogImageAlt}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${OG_IMAGE_URL}" />
    <meta name="twitter:image:alt" content="${ogImageAlt}" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/brand/pixel-aigc-icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    ${buildJsonLd(locale, copy)}
    ${bootScript(true)}
    ${assetTags.headTags ?? ''}`.trim()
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
          <div class="studio-artboard-frame" aria-hidden="true">
            <div class="artboard-before">
              <span class="artboard-badge">${locale === 'zh-CN' ? '原图' : 'Original'}</span>
              <svg viewBox="0 0 120 120" class="product-vector">
                <rect x="44" y="20" width="32" height="12" rx="3" fill="currentColor" opacity="0.22"/>
                <rect x="34" y="34" width="52" height="66" rx="10" fill="currentColor" opacity="0.14" stroke="currentColor" stroke-opacity="0.38" stroke-width="2"/>
                <rect x="44" y="54" width="32" height="22" rx="4" fill="currentColor" opacity="0.18"/>
              </svg>
            </div>
            <div class="artboard-divider"></div>
            <div class="artboard-after">
              <span class="artboard-badge is-accent">${locale === 'zh-CN' ? '效果' : 'Result'}</span>
              <svg viewBox="0 0 120 120" class="product-vector is-lit">
                <ellipse cx="60" cy="102" rx="34" ry="6" fill="var(--accent)" opacity="0.22"/>
                <rect x="44" y="20" width="32" height="12" rx="3" fill="var(--accent)" opacity="0.85"/>
                <rect x="34" y="34" width="52" height="66" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
                <rect x="44" y="54" width="32" height="22" rx="4" fill="var(--accent)" opacity="0.24"/>
                <path d="M40 38v54" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </div>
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
              <svg viewBox="0 0 180 120" class="suite-diagram" aria-hidden="true">
                <rect x="52" y="20" width="76" height="68" rx="8" fill="#17171a" fill-opacity="0.08" stroke="#12a67f" stroke-width="2"/>
                <line x1="36" y1="20" x2="36" y2="88" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="32" y1="20" x2="40" y2="20" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="32" y1="88" x2="40" y2="88" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="52" y1="102" x2="128" y2="102" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="52" y1="98" x2="52" y2="106" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="128" y1="98" x2="128" y2="106" stroke="#111827" stroke-opacity="0.55" stroke-width="1.5"/>
                <text x="90" y="58" text-anchor="middle" font-size="11" font-weight="600" fill="#111827">${locale === 'zh-CN' ? '规格标注图层' : 'Spec Layer'}</text>
              </svg>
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
  const copy = LANDING_COPY[locale]
  const canonicalPath = locale === 'zh-CN' ? '/' : '/en'

  return `
    <a class="skip-link" href="#main-content">${escapeHtml(copy.skipToMain)}</a>
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand-link" href="${canonicalPath}" aria-label="${escapeHtml(copy.brandLabel)}">
          ${brandMarkSvg('pa-nav-bg')}
          <span class="brand-text">
            <strong>Pixels<span class="brand-accent">AI</span></strong>
            <span class="brand-sub">${locale === 'zh-CN' ? 'AIGC 工作台' : 'Workbench'}</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="${locale === 'zh-CN' ? '主导航' : 'Primary navigation'}">
          <a href="#capabilities">${escapeHtml(copy.nav.capabilities)}</a>
          <a href="#models">${escapeHtml(copy.nav.models)}</a>
          <a href="#credits">${escapeHtml(copy.nav.credits)}</a>
          <a href="#faq">${escapeHtml(copy.nav.faq)}</a>
          <a href="/about">${escapeHtml(copy.nav.about)}</a>
        </nav>
        <div class="header-actions">
          <a class="icon-pill lang-switch" href="${copy.nav.switchLangHref}" data-lang-switch="${copy.nav.switchLangTargetLocale}">${escapeHtml(copy.nav.switchLangLabel)}</a>
          <button
            type="button"
            class="icon-btn theme-toggle"
            data-theme-toggle
            data-label-light="${escapeHtml(copy.nav.themeToggleToLight)}"
            data-label-dark="${escapeHtml(copy.nav.themeToggleToDark)}"
            aria-label="${escapeHtml(copy.nav.themeToggleToLight)}"
            title="${escapeHtml(copy.nav.themeToggleToLight)}"
          >${sunIconSvg()}${moonIconSvg()}</button>
          <a class="ghost-link" href="/login" data-auth-guest-only>${escapeHtml(copy.nav.login)}</a>
          <a
            class="btn-primary header-cta"
            href="/register"
            data-auth-cta
            data-guest-href="/register"
            data-guest-label="${escapeHtml(copy.nav.ctaGuest)}"
            data-authed-href="/dashboard"
            data-authed-label="${escapeHtml(copy.nav.ctaAuthed)}"
          >${escapeHtml(copy.nav.ctaGuest)}</a>
          <button
            type="button"
            class="icon-btn mobile-menu-btn"
            data-mobile-menu-toggle
            aria-expanded="false"
            aria-controls="mobile-nav-drawer"
            aria-label="${escapeHtml(copy.nav.mobileMenuOpen)}"
            data-label-open="${escapeHtml(copy.nav.mobileMenuOpen)}"
            data-label-close="${escapeHtml(copy.nav.mobileMenuClose)}"
          >${menuIconSvg()}</button>
        </div>
      </div>
      <div class="mobile-nav-drawer" id="mobile-nav-drawer" hidden>
        <nav class="container mobile-nav-list" aria-label="${locale === 'zh-CN' ? '移动端导航' : 'Mobile navigation'}">
          <a href="#capabilities">${escapeHtml(copy.nav.capabilities)}</a>
          <a href="#models">${escapeHtml(copy.nav.models)}</a>
          <a href="#credits">${escapeHtml(copy.nav.credits)}</a>
          <a href="#faq">${escapeHtml(copy.nav.faq)}</a>
          <a href="/about">${escapeHtml(copy.nav.about)}</a>
          <a href="${copy.nav.switchLangHref}" data-lang-switch="${copy.nav.switchLangTargetLocale}">${escapeHtml(copy.nav.switchLangLabel)}</a>
          <a href="/login" data-auth-guest-only>${escapeHtml(copy.nav.login)}</a>
        </nav>
      </div>
    </header>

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
                data-guest-href="/register"
                data-guest-label="${escapeHtml(copy.hero.primaryCtaGuest)}"
                data-authed-href="/dashboard"
                data-authed-label="${escapeHtml(copy.hero.primaryCtaAuthed)}"
              ><span>${escapeHtml(copy.hero.primaryCtaGuest)}</span>${arrowRightSvg()}</a>
              <a class="btn-secondary btn-lg" href="#models">${escapeHtml(copy.hero.secondaryCta)}</a>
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

      <section class="section-band" id="capabilities">
        <div class="container">
          <div class="section-head">
            <h2>${escapeHtml(copy.capabilitiesSection.title)}</h2>
            <p>${escapeHtml(copy.capabilitiesSection.lead)}</p>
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
                <p class="cap-foot">${escapeHtml(cap.footnote)}</p>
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
              data-guest-href="/register"
              data-guest-label="${escapeHtml(copy.bottomCta.primaryGuest)}"
              data-authed-href="/dashboard"
              data-authed-label="${escapeHtml(copy.bottomCta.primaryAuthed)}"
            >${escapeHtml(copy.bottomCta.primaryGuest)}</a>
            <a class="btn-secondary btn-lg" href="/login" data-auth-guest-only>${escapeHtml(copy.bottomCta.secondary)}</a>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <a class="brand-link" href="${canonicalPath}">
            ${brandMarkSvg('pa-foot-bg')}
            <span class="brand-text">
              <strong>Pixels<span class="brand-accent">AI</span></strong>
              <span class="brand-sub">${locale === 'zh-CN' ? 'AIGC 工作台' : 'Workbench'}</span>
            </span>
          </a>
          <p>${escapeHtml(copy.footer.summary)}</p>
        </div>
        ${copy.footer.columns.map(col => `
          <div class="footer-col">
            <h3>${escapeHtml(col.heading)}</h3>
            <ul>
              ${col.links.map(link => `<li><a href="${escapeHtml(link.href)}"${link.targetLocale ? ` data-lang-switch="${link.targetLocale}"` : ''}>${escapeHtml(link.label)}</a></li>`).join('')}
            </ul>
          </div>
        `).join('')}
      </div>
      <div class="container footer-bottom">
        <span>${escapeHtml(copy.footer.copyright)}</span>
        <span class="tabular-num">${CANONICAL_ORIGIN}</span>
      </div>
    </footer>
    ${assetTags.bodyEndTags ?? ''}`.trim()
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
        <p class="not-found-desc">你访问的地址不存在或已迁移。工作台入口已迁至 <code>/dashboard</code>，公开介绍页位于首页与 <code>/en</code>。</p>
        <p class="not-found-desc">The requested page does not exist or has moved. Visit the homepage or open your workbench directly.</p>
        <div class="not-found-actions">
          <a class="btn-primary btn-lg" href="/">返回中文首页</a>
          <a class="btn-secondary btn-lg" href="/en">English Home</a>
          <a class="btn-secondary btn-lg" href="/dashboard">进入工作台 / Workbench</a>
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
