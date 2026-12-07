import type { MarketingLocale } from './copy.js'

export const CANONICAL_ORIGIN = 'https://aigc.pixelsai.app'
export const GOOGLE_SITE_VERIFICATION = 'XI55njDX2gu9wrLq5PrFZczEwzv1jG_eaftykFcm1Zs'

export interface RenderAssetTags {
  headTags?: string
  bodyEndTags?: string
}

export type ActivePublicNav = 'home' | 'features' | 'try' | 'pricing' | 'help' | 'none'

export interface SeoHeadOptions {
  locale: MarketingLocale
  title: string
  description: string
  canonicalUrl: string
  hreflangZhUrl: string
  hreflangEnUrl: string
  hreflangDefaultUrl?: string
  ogImageAlt: string
  ogType?: 'website' | 'article'
  jsonLd: unknown
  includeCallbackFallback?: boolean
  assetTags?: RenderAssetTags
}

export interface SiteShellOptions {
  locale: MarketingLocale
  activeNav: ActivePublicNav
  switchLangHref: string
  homeHref?: string
  inPageAnchors?: boolean
  assetTags?: RenderAssetTags
}

export interface BeforeAfterCompareOpts {
  beforeSrc: string
  afterSrc: string
  beforeAlt: string
  afterAlt: string
  beforeLabel: string
  afterLabel: string
  sliderAria: string
  width: number
  height: number
  checkerboard?: boolean
  lazy?: boolean
  initialPercent?: number
}

export function ogImageUrl(locale: MarketingLocale): string {
  return locale === 'zh-CN'
    ? `${CANONICAL_ORIGIN}/brand/og-zh.png`
    : `${CANONICAL_ORIGIN}/brand/og-en.png`
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function escapeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
}

export function brandMarkSvg(gradId: string): string {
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

export function sunIconSvg(): string {
  return `<svg class="icon-sun" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
}

export function moonIconSvg(): string {
  return `<svg class="icon-moon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`
}

export function menuIconSvg(): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`
}

export function arrowRightSvg(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`
}

export function checkCircleSvg(): string {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>`
}

export function chevronDownSvg(): string {
  return `<svg class="faq-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`
}

export function renderBeforeAfterCompare(opts: BeforeAfterCompareOpts): string {
  const pct = opts.initialPercent ?? 52
  const loadingAttr = opts.lazy ? ' loading="lazy" decoding="async"' : ' decoding="async"'
  return `
    <div class="ba-compare${opts.checkerboard ? ' is-checkerboard' : ''}" data-ba-compare style="--ba-pos: ${pct}%;">
      <img class="ba-img-after" src="${escapeHtml(opts.afterSrc)}" alt="${escapeHtml(opts.afterAlt)}" width="${opts.width}" height="${opts.height}"${loadingAttr} />
      <div class="ba-before-layer">
        <img class="ba-img-before" src="${escapeHtml(opts.beforeSrc)}" alt="${escapeHtml(opts.beforeAlt)}" width="${opts.width}" height="${opts.height}"${loadingAttr} />
      </div>
      <span class="artboard-badge ba-label-before">${escapeHtml(opts.beforeLabel)}</span>
      <span class="artboard-badge is-accent ba-label-after">${escapeHtml(opts.afterLabel)}</span>
      <div class="ba-divider" aria-hidden="true"></div>
      <button
        type="button"
        class="ba-handle"
        data-ba-handle
        role="slider"
        aria-label="${escapeHtml(opts.sliderAria)}"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="${pct}"
        aria-valuetext="${escapeHtml(`${opts.beforeLabel} ${pct}%`)}"
        data-ba-valuetext-prefix="${escapeHtml(opts.beforeLabel)}"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9-4 3 4 3"/><path d="m16 9 4 3-4 3"/></svg>
      </button>
    </div>`.trim()
}

export function bootScript(includeCallbackFallback: boolean): string {
  const redirectLines = includeCallbackFallback
    ? `var s=window.location.search||'';var h=window.location.hash||'';if(s){var p=new URLSearchParams(s);if(p.has('code')){window.location.replace('/auth/callback'+s+h);return;}if(p.has('creditOrder')){window.location.replace('/dashboard'+s+h);return;}}`
    : ''
  return `<script>(function(){try{${redirectLines}var m=localStorage.getItem('pixel:theme-mode')||'system';var d=m==='dark'||(m==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);var t=d?'dark':'light';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();</script>`
}

export function renderSeoHead(opts: SeoHeadOptions): string {
  const brandSiteName = opts.locale === 'zh-CN' ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI'
  const ogLocale = opts.locale === 'zh-CN' ? 'zh_CN' : 'en_US'
  const ogImage = ogImageUrl(opts.locale)
  const title = escapeHtml(opts.title)
  const description = escapeHtml(opts.description)
  const canonical = escapeHtml(opts.canonicalUrl)
  const ogAlt = escapeHtml(opts.ogImageAlt)
  const defaultHref = escapeHtml(opts.hreflangDefaultUrl ?? opts.hreflangZhUrl)

  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" hreflang="zh-CN" href="${escapeHtml(opts.hreflangZhUrl)}" />
    <link rel="alternate" hreflang="en" href="${escapeHtml(opts.hreflangEnUrl)}" />
    <link rel="alternate" hreflang="x-default" href="${defaultHref}" />
    <meta property="og:type" content="${opts.ogType ?? 'website'}" />
    <meta property="og:site_name" content="${escapeHtml(brandSiteName)}" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:image" content="${ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${ogAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${ogImage}" />
    <meta name="twitter:image:alt" content="${ogAlt}" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" href="/brand/pixel-aigc-icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <script type="application/ld+json">${escapeJsonLd(opts.jsonLd)}</script>
    ${bootScript(Boolean(opts.includeCallbackFallback))}
    ${opts.assetTags?.headTags ?? ''}`.trim()
}

export function renderSiteHeader(opts: SiteShellOptions): string {
  const isZh = opts.locale === 'zh-CN'
  const homeHref = opts.homeHref ?? (isZh ? '/' : '/en')
  const featuresHref = isZh ? '/features' : '/en/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const helpHref = isZh ? '/help' : '/en/help'
  const aboutHref = isZh ? '/about' : '/about?lang=en-US'
  const switchTarget = isZh ? 'en-US' : 'zh-CN'
  const switchLabel = isZh ? 'English' : '简体中文'
  const brandLabel = isZh ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI'
  const brandSub = isZh ? 'AIGC 工作台' : 'Workbench'
  const toLight = isZh ? '切换到浅色模式' : 'Switch to light mode'
  const toDark = isZh ? '切换到深色模式' : 'Switch to dark mode'
  const loginLabel = isZh ? '登录' : 'Sign in'
  const ctaGuest = isZh ? '免费开始' : 'Get Started'
  const ctaAuthed = isZh ? '进入工作台' : 'Open Workbench'
  const menuOpen = isZh ? '打开导航菜单' : 'Open navigation menu'
  const menuClose = isZh ? '关闭导航菜单' : 'Close navigation menu'

  const navItems: Array<{ id: ActivePublicNav; label: string; href: string }> = [
    { id: 'features', label: isZh ? '场景专题' : 'Features', href: featuresHref },
    { id: 'try', label: isZh ? '免费试玩' : 'Try Local', href: tryHref },
    { id: 'pricing', label: isZh ? '计费与积分' : 'Pricing', href: pricingHref },
    { id: 'help', label: isZh ? '帮助中心' : 'Help Center', href: helpHref },
    { id: 'none', label: isZh ? '产品介绍' : 'About', href: aboutHref },
  ]

  return `
    <a class="skip-link" href="#main-content">${isZh ? '跳到主要内容' : 'Skip to main content'}</a>
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand-link" href="${escapeHtml(homeHref)}" aria-label="${escapeHtml(brandLabel)}">
          ${brandMarkSvg('pa-nav-bg')}
          <span class="brand-text">
            <strong>Pixels<span class="brand-accent">AI</span></strong>
            <span class="brand-sub">${escapeHtml(brandSub)}</span>
          </span>
        </a>
        <nav class="header-nav" aria-label="${isZh ? '主导航' : 'Primary navigation'}">
          ${navItems.map(item => {
            const active = item.id !== 'none' && opts.activeNav === item.id
            return `<a href="${escapeHtml(item.href)}"${active ? ' class="is-active" aria-current="page"' : ''}>${escapeHtml(item.label)}</a>`
          }).join('')}
        </nav>
        <div class="header-actions">
          <a class="icon-pill lang-switch" href="${escapeHtml(opts.switchLangHref)}" data-lang-switch="${switchTarget}">${escapeHtml(switchLabel)}</a>
          <button
            type="button"
            class="icon-btn theme-toggle"
            data-theme-toggle
            data-label-light="${escapeHtml(toLight)}"
            data-label-dark="${escapeHtml(toDark)}"
            aria-label="${escapeHtml(toLight)}"
            title="${escapeHtml(toLight)}"
          >${sunIconSvg()}${moonIconSvg()}</button>
          <a class="ghost-link" href="/login" data-auth-guest-only data-cta="header-login">${escapeHtml(loginLabel)}</a>
          <a
            class="btn-primary header-cta"
            href="/register"
            data-auth-cta
            data-cta="header-register"
            data-guest-href="/register"
            data-guest-label="${escapeHtml(ctaGuest)}"
            data-authed-href="/dashboard"
            data-authed-label="${escapeHtml(ctaAuthed)}"
          >${escapeHtml(ctaGuest)}</a>
          <button
            type="button"
            class="icon-btn mobile-menu-btn"
            data-mobile-menu-toggle
            aria-expanded="false"
            aria-controls="mobile-nav-drawer"
            aria-label="${escapeHtml(menuOpen)}"
            data-label-open="${escapeHtml(menuOpen)}"
            data-label-close="${escapeHtml(menuClose)}"
          >${menuIconSvg()}</button>
        </div>
      </div>
      <div class="mobile-nav-drawer" id="mobile-nav-drawer" hidden>
        <nav class="container mobile-nav-list" aria-label="${isZh ? '移动端导航' : 'Mobile navigation'}">
          ${navItems.map(item => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`).join('')}
          <a href="${escapeHtml(opts.switchLangHref)}" data-lang-switch="${switchTarget}">${escapeHtml(switchLabel)}</a>
          <a href="/login" data-auth-guest-only data-cta="mobile-login">${escapeHtml(loginLabel)}</a>
        </nav>
      </div>
    </header>`.trim()
}

export function renderSiteFooter(opts: SiteShellOptions): string {
  const isZh = opts.locale === 'zh-CN'
  const homeHref = opts.homeHref ?? (isZh ? '/' : '/en')
  const featuresPrefix = isZh ? '/features' : '/en/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const helpHref = isZh ? '/help' : '/en/help'
  const aboutHref = isZh ? '/about' : '/about?lang=en-US'
  const privacyHref = isZh ? '/privacy' : '/privacy?lang=en-US'
  const switchTarget = isZh ? 'en-US' : 'zh-CN'
  const switchLabel = isZh ? 'English Version' : '简体中文版'
  const brandSub = isZh ? 'AIGC 工作台' : 'Workbench'

  const summary = isZh
    ? 'AIGC 工作台 · PixelsAI — 集成图片编辑、自由画布与视频复刻、电商套图、批量处理工具与外贸邮件助手的在线创作工作台。'
    : 'PixelsAI — AI Visual & E-Commerce Creative Workbench for product photo retouching, infinite canvas & video replication, 7-slot e-commerce suites, batch utilities, and cross-border emails.'

  const columns: Array<{ heading: string; links: Array<{ label: string; href: string; targetLocale?: string; cta?: string }> }> = isZh
    ? [
        {
          heading: '工作台与试玩',
          links: [
            { label: '注册账号', href: '/register', cta: 'footer-register' },
            { label: '账号登录', href: '/login', cta: 'footer-login' },
            { label: '打开工作台', href: '/dashboard', cta: 'footer-dashboard' },
            { label: '免登录本地试玩', href: tryHref, cta: 'footer-try' },
          ],
        },
        {
          heading: '垂直场景专题',
          links: [
            { label: 'AI 商品图精修', href: `${featuresPrefix}/ai-product-photo` },
            { label: '7 槽位电商套图', href: `${featuresPrefix}/ecommerce-suite` },
            { label: '智能抠图与工具箱', href: `${featuresPrefix}/bg-remove-toolbox` },
            { label: '自由画布生图生视频', href: `${featuresPrefix}/free-canvas` },
            { label: '720p 短视频复刻', href: `${featuresPrefix}/video-replication` },
            { label: '外贸邮件助手', href: `${featuresPrefix}/email-assistant` },
          ],
        },
        {
          heading: '产品与文档',
          links: [
            { label: '首页概览', href: homeHref },
            { label: '全部专题', href: featuresPrefix },
            { label: '计费与积分', href: pricingHref },
            { label: '帮助中心', href: helpHref },
            { label: '产品介绍', href: aboutHref },
            { label: '隐私政策', href: privacyHref },
            { label: switchLabel, href: opts.switchLangHref, targetLocale: switchTarget },
          ],
        },
      ]
    : [
        {
          heading: 'Workbench & Trial',
          links: [
            { label: 'Get Started', href: '/register', cta: 'footer-register' },
            { label: 'Sign in', href: '/login', cta: 'footer-login' },
            { label: 'Open Workbench', href: '/dashboard', cta: 'footer-dashboard' },
            { label: 'Try Local Tools', href: tryHref, cta: 'footer-try' },
          ],
        },
        {
          heading: 'Workflows',
          links: [
            { label: 'AI Product Photo', href: `${featuresPrefix}/ai-product-photo` },
            { label: '7-Slot E-Commerce Suite', href: `${featuresPrefix}/ecommerce-suite` },
            { label: 'Cutout & Batch Toolbox', href: `${featuresPrefix}/bg-remove-toolbox` },
            { label: 'Free Canvas & Video', href: `${featuresPrefix}/free-canvas` },
            { label: '720p Video Replication', href: `${featuresPrefix}/video-replication` },
            { label: 'Email Assistant', href: `${featuresPrefix}/email-assistant` },
          ],
        },
        {
          heading: 'Product & Docs',
          links: [
            { label: 'Overview', href: homeHref },
            { label: 'All Features', href: featuresPrefix },
            { label: 'Pricing & Credits', href: pricingHref },
            { label: 'Help Center', href: helpHref },
            { label: 'About', href: aboutHref },
            { label: 'Privacy Policy', href: privacyHref },
            { label: switchLabel, href: opts.switchLangHref, targetLocale: switchTarget },
          ],
        },
      ]

  const copyright = isZh
    ? 'AIGC 工作台 · PixelsAI'
    : 'PixelsAI · AI Visual & E-Commerce Creative Workbench'

  return `
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-brand">
          <a class="brand-link" href="${escapeHtml(homeHref)}">
            ${brandMarkSvg('pa-foot-bg')}
            <span class="brand-text">
              <strong>Pixels<span class="brand-accent">AI</span></strong>
              <span class="brand-sub">${escapeHtml(brandSub)}</span>
            </span>
          </a>
          <p>${escapeHtml(summary)}</p>
        </div>
        ${columns.map(col => `
          <div class="footer-col">
            <h3>${escapeHtml(col.heading)}</h3>
            <ul>
              ${col.links.map(link => `<li><a href="${escapeHtml(link.href)}"${link.targetLocale ? ` data-lang-switch="${link.targetLocale}"` : ''}${link.cta ? ` data-cta="${link.cta}"` : ''}>${escapeHtml(link.label)}</a></li>`).join('')}
            </ul>
          </div>
        `).join('')}
      </div>
      <div class="container footer-bottom">
        <span>${escapeHtml(copyright)}</span>
        <span class="tabular-num">${CANONICAL_ORIGIN}</span>
      </div>
    </footer>
    ${opts.assetTags?.bodyEndTags ?? ''}`.trim()
}
