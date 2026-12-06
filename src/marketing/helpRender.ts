import { MARKETING_CATALOG } from './catalog.js'
import type { MarketingLocale } from './copy.js'
import type { HelpArticleDoc, HelpLocaleCatalog } from './helpDocs.js'
import {
  arrowRightSvg,
  CANONICAL_ORIGIN,
  escapeHtml,
  renderSeoHead,
  renderSiteFooter,
  renderSiteHeader,
  type RenderAssetTags,
} from './layout.js'

function helpIndexMeta(locale: MarketingLocale) {
  const isZh = locale === 'zh-CN'
  return {
    title: isZh ? '帮助中心与使用指南 · AIGC 工作台 · PixelsAI' : 'Help Center & Guides · PixelsAI',
    description: isZh
      ? '查阅 AIGC 工作台 · PixelsAI 全套中文指南：快速上手、积分与计费说明、7 槽位电商套图、批量智能抠图、图片工作站 8 工具、工具箱、自由画布与视频复刻、外贸邮件助手与常见问题。'
      : 'Browse official PixelsAI guides: Quick Start, Credits & Billing, 7-slot E-Commerce Suite, Background Removal, Image Studio, Toolbox, Free Canvas & Video Replication, Email Assistant, and FAQ.',
    canonicalUrl: isZh ? `${CANONICAL_ORIGIN}/help` : `${CANONICAL_ORIGIN}/en/help`,
    zhUrl: `${CANONICAL_ORIGIN}/help`,
    enUrl: `${CANONICAL_ORIGIN}/en/help`,
    ogImageAlt: isZh ? 'AIGC 工作台 · PixelsAI 帮助中心' : 'PixelsAI Help Center',
  }
}

export function renderHelpIndexHead(
  locale: MarketingLocale,
  catalog: HelpLocaleCatalog,
  assetTags: RenderAssetTags = {},
): string {
  const meta = helpIndexMeta(locale)
  const isZh = locale === 'zh-CN'
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: meta.title,
        description: meta.description,
        url: meta.canonicalUrl,
        inLanguage: locale,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isZh ? '首页' : 'Home', item: isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en` },
          { '@type': 'ListItem', position: 2, name: isZh ? '帮助中心' : 'Help Center', item: meta.canonicalUrl },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: catalog.articles.map((article, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: article.h1Title,
          url: `${CANONICAL_ORIGIN}${isZh ? article.zhPath : article.enPath}`,
        })),
      },
    ],
  }

  return renderSeoHead({
    locale,
    title: meta.title,
    description: meta.description,
    canonicalUrl: meta.canonicalUrl,
    hreflangZhUrl: meta.zhUrl,
    hreflangEnUrl: meta.enUrl,
    hreflangDefaultUrl: meta.zhUrl,
    ogImageAlt: meta.ogImageAlt,
    ogType: 'website',
    jsonLd,
    assetTags,
  })
}

export function renderHelpIndexBody(
  locale: MarketingLocale,
  catalog: HelpLocaleCatalog,
  assetTags: RenderAssetTags = {},
): string {
  const isZh = locale === 'zh-CN'
  const switchLangHref = isZh ? '/en/help' : '/help'
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const featuresHref = isZh ? '/features' : '/en/features'
  const tryHref = isZh ? '/try' : '/en/try'
  const quickstartHref = isZh ? '/help/quickstart' : '/en/help/quickstart'
  const shellOpts = {
    locale,
    activeNav: 'help' as const,
    switchLangHref,
    assetTags,
  }

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1">
      <section class="help-index-hero">
        <div class="container">
          <p class="eyebrow">${isZh ? 'HELP CENTER · 公开文档中心' : 'HELP CENTER · DOCUMENTATION'}</p>
          <h1>${isZh ? '帮助中心与使用指南' : 'Help Center & User Guides'}</h1>
          <p class="pricing-lead">${isZh
            ? '覆盖从账号起步、积分规则到图片工作站、电商套图、自由画布与视频复刻、批量工具箱和外贸邮件助手的完整实操手册。'
            : 'Step-by-step documentation across Image Studio, 7-slot E-Commerce Suite, Free Canvas & Video Replication, Batch Toolbox, Email Assistant, and transparent credit rules.'}</p>

          <div class="help-index-toolbar">
            <label class="help-search-box">
              <span class="sr-only">${isZh ? '搜索帮助文章' : 'Search help articles'}</span>
              <input
                type="search"
                class="help-search-input"
                data-help-search
                placeholder="${isZh ? '搜索功能或关键词，例如：抠图、视频复刻、积分、Amazon…' : 'Search guides, e.g. cutout, replication, credits, Amazon...'}"
                aria-label="${isZh ? '搜索帮助文章' : 'Search help articles'}"
              />
            </label>
            <div class="help-index-quick">
              <a class="btn-primary" href="${quickstartHref}"><span>${isZh ? '从快速上手开始' : 'Start with Quick Start'}</span>${arrowRightSvg()}</a>
              <a class="btn-secondary" href="${featuresHref}">${isZh ? '场景专题' : 'Features'}</a>
              <a class="btn-secondary" href="${tryHref}" data-cta="help-index-try">${isZh ? '免费试玩' : 'Try Local'}</a>
              <a class="btn-secondary" href="${pricingHref}">${isZh ? '查看透明积分表' : 'Pricing & Calculator'}</a>
            </div>
          </div>
        </div>
      </section>

      <section class="section-band is-alt">
        <div class="container">
          <div class="help-groups-stack">
            ${catalog.groups.map(group => `
              <section class="help-group-block" data-help-group>
                <div class="help-group-head">
                  <h2>${escapeHtml(group.title)}</h2>
                  <span class="help-group-count tabular-num">${group.articles.length} ${isZh ? '篇指南' : (group.articles.length === 1 ? 'guide' : 'guides')}</span>
                </div>
                <div class="help-cards-grid">
                  ${group.articles.map((article) => {
                    const href = isZh ? article.zhPath : article.enPath
                    const searchText = `${article.navTitle} ${article.h1Title} ${article.summary} ${group.title}`.toLowerCase()
                    return `
                      <article class="help-card" data-help-card data-search-text="${escapeHtml(searchText)}">
                        <div class="help-card-meta">
                          <span class="vendor-tag">${escapeHtml(article.groupTitle)}</span>
                          <span class="help-read-time tabular-num">${article.readingMinutes} ${isZh ? '分钟阅读' : 'min read'}</span>
                        </div>
                        <h3><a href="${href}">${escapeHtml(article.h1Title)}</a></h3>
                        <p>${escapeHtml(article.summary)}</p>
                        <a class="help-card-link" href="${href}">${isZh ? '阅读全文' : 'Read guide'} ${arrowRightSvg()}</a>
                      </article>`
                  }).join('')}
                </div>
              </section>
            `).join('')}
          </div>
          <p class="help-search-empty" data-help-empty hidden>${isZh ? '未找到匹配的指南，请换个关键词试试。' : 'No matching guides found. Try another keyword.'}</p>
        </div>
      </section>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderHelpIndexDocument(
  locale: MarketingLocale,
  catalog: HelpLocaleCatalog,
  assetTags: RenderAssetTags = {},
): string {
  const htmlLang = locale === 'zh-CN' ? 'zh-CN' : 'en'
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderHelpIndexHead(locale, catalog, assetTags)}
  </head>
  <body>
${renderHelpIndexBody(locale, catalog, assetTags)}
  </body>
</html>
`
}

export function renderHelpArticleHead(
  locale: MarketingLocale,
  article: HelpArticleDoc,
  assetTags: RenderAssetTags = {},
): string {
  const isZh = locale === 'zh-CN'
  const canonicalUrl = `${CANONICAL_ORIGIN}${isZh ? article.zhPath : article.enPath}`
  const zhUrl = `${CANONICAL_ORIGIN}${article.zhPath}`
  const enUrl = `${CANONICAL_ORIGIN}${article.enPath}`
  const homeUrl = isZh ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}/en`
  const helpHomeUrl = isZh ? `${CANONICAL_ORIGIN}/help` : `${CANONICAL_ORIGIN}/en/help`
  const title = isZh
    ? `${article.h1Title} · 帮助中心 · PixelsAI`
    : `${article.h1Title} · Help Center · PixelsAI`
  const description = article.summary.slice(0, 158)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: article.h1Title,
        description,
        url: canonicalUrl,
        inLanguage: locale,
        publisher: {
          '@type': 'Organization',
          name: isZh ? 'AIGC 工作台 · PixelsAI' : 'PixelsAI',
          url: CANONICAL_ORIGIN,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isZh ? '首页' : 'Home', item: homeUrl },
          { '@type': 'ListItem', position: 2, name: isZh ? '帮助中心' : 'Help Center', item: helpHomeUrl },
          { '@type': 'ListItem', position: 3, name: article.h1Title, item: canonicalUrl },
        ],
      },
    ],
  }

  return renderSeoHead({
    locale,
    title,
    description,
    canonicalUrl,
    hreflangZhUrl: zhUrl,
    hreflangEnUrl: enUrl,
    hreflangDefaultUrl: zhUrl,
    ogImageAlt: title,
    ogType: 'article',
    jsonLd,
    assetTags,
  })
}

function relatedWorkflowLinksForHelp(slug: string, isZh: boolean): Array<{ label: string; href: string; cta?: string }> {
  const f = isZh ? '/features' : '/en/features'
  const t = isZh ? '/try' : '/en/try'
  switch (slug) {
    case 'workstation':
      return [{ label: isZh ? 'AI 商品图与棚拍精修专题' : 'AI Product Photo Workflow', href: `${f}/ai-product-photo` }]
    case 'ecommerce-suite':
      return [{ label: isZh ? '7 槽位电商套图工作台专题' : '7-Slot E-Commerce Suite Workflow', href: `${f}/ecommerce-suite` }]
    case 'bg-remove':
    case 'toolbox':
      return [
        { label: isZh ? '智能抠图与批量工具箱专题' : 'Cutout & Batch Toolbox Workflow', href: `${f}/bg-remove-toolbox` },
        { label: isZh ? '免登录本地试玩水印与转比例' : 'Try Local Watermark & Resize Free', href: t, cta: 'help-article-try' },
      ]
    case 'canvas':
      return [
        { label: isZh ? '自由画布生图生视频专题' : 'Free Canvas Workflow', href: `${f}/free-canvas` },
        { label: isZh ? '720p 短视频复刻专题' : 'Video Replication Workflow', href: `${f}/video-replication` },
      ]
    case 'email-assistant':
      return [{ label: isZh ? '跨境外贸邮件助手专题' : 'Email Assistant Workflow', href: `${f}/email-assistant` }]
    default:
      return [
        { label: isZh ? '浏览 6 大场景专题' : 'Explore 6 Workflows', href: f },
        { label: isZh ? '免登录本地试玩' : 'Try Local Tools', href: t, cta: 'help-article-try' },
      ]
  }
}

export function renderHelpArticleBody(
  locale: MarketingLocale,
  catalog: HelpLocaleCatalog,
  article: HelpArticleDoc,
  assetTags: RenderAssetTags = {},
): string {
  const isZh = locale === 'zh-CN'
  const switchLangHref = isZh ? article.enPath : article.zhPath
  const homeHref = isZh ? '/' : '/en'
  const helpHref = isZh ? '/help' : '/en/help'
  const pricingHref = isZh ? '/pricing' : '/en/pricing'
  const currentIdx = catalog.articles.findIndex(a => a.slug === article.slug)
  const prevArticle = currentIdx > 0 ? catalog.articles[currentIdx - 1] : undefined
  const nextArticle = currentIdx >= 0 && currentIdx < catalog.articles.length - 1 ? catalog.articles[currentIdx + 1] : undefined
  const workflowLinks = relatedWorkflowLinksForHelp(article.slug, isZh)

  const shellOpts = {
    locale,
    activeNav: 'help' as const,
    switchLangHref,
    assetTags,
  }

  const sidebarListHtml = catalog.groups.map(group => `
    <div class="help-nav-group">
      <h3>${escapeHtml(group.title)}</h3>
      <ul>
        ${group.articles.map((item) => {
          const href = isZh ? item.zhPath : item.enPath
          const current = item.slug === article.slug
          return `<li><a href="${href}"${current ? ' class="is-current" aria-current="page"' : ''}>${escapeHtml(item.navTitle)}</a></li>`
        }).join('')}
      </ul>
    </div>
  `).join('')

  return `
    ${renderSiteHeader(shellOpts)}

    <main id="main-content" tabindex="-1" class="help-article-main">
      <div class="container help-shell">
        <aside class="help-sidebar" aria-label="${isZh ? '帮助文档目录' : 'Documentation sidebar'}">
          <a class="help-back-index" href="${helpHref}">← ${isZh ? '全部指南 (10)' : 'All Guides (10)'}</a>
          ${sidebarListHtml}
        </aside>

        <div class="help-center-col">
          <details class="help-mobile-nav">
            <summary>${isZh ? `目录导航：${escapeHtml(article.navTitle)}` : `Guides Menu: ${escapeHtml(article.navTitle)}`}</summary>
            <div class="help-mobile-nav-body">
              <a class="help-back-index" href="${helpHref}">← ${isZh ? '全部指南 (10)' : 'All Guides (10)'}</a>
              ${sidebarListHtml}
            </div>
          </details>

          <nav class="help-breadcrumb" aria-label="${isZh ? '面包屑导航' : 'Breadcrumb'}">
            <a href="${homeHref}">${isZh ? '首页' : 'Home'}</a>
            <span aria-hidden="true">/</span>
            <a href="${helpHref}">${isZh ? '帮助中心' : 'Help Center'}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">${escapeHtml(article.navTitle)}</span>
          </nav>

          <article class="help-prose">
            <header class="help-prose-head">
              <div class="help-prose-badges">
                <span class="vendor-tag">${escapeHtml(article.groupTitle)}</span>
                <span class="help-read-time tabular-num">${article.readingMinutes} ${isZh ? '分钟阅读' : 'min read'}</span>
              </div>
              <h1>${escapeHtml(article.h1Title)}</h1>
            </header>

            <div class="help-prose-body">
              ${article.html}
            </div>
          </article>

          <nav class="help-pager" aria-label="${isZh ? '上一篇与下一篇' : 'Previous and next guide'}">
            ${prevArticle ? `
              <a class="help-pager-card" href="${isZh ? prevArticle.zhPath : prevArticle.enPath}">
                <span class="help-pager-label">← ${isZh ? '上一篇' : 'Previous'}</span>
                <strong>${escapeHtml(prevArticle.h1Title)}</strong>
              </a>
            ` : '<div></div>'}
            ${nextArticle ? `
              <a class="help-pager-card is-next" href="${isZh ? nextArticle.zhPath : nextArticle.enPath}">
                <span class="help-pager-label">${isZh ? '下一篇' : 'Next'} →</span>
                <strong>${escapeHtml(nextArticle.h1Title)}</strong>
              </a>
            ` : '<div></div>'}
          </nav>

          <div class="help-related-bar" aria-label="${isZh ? '相关场景专题' : 'Related workflow pages'}">
            <span class="help-related-label">${isZh ? '相关场景专题' : 'Related Workflows'}</span>
            <div class="help-related-links">
              ${workflowLinks.map(item => `<a class="jump-pill" href="${item.href}"${item.cta ? ` data-cta="${item.cta}"` : ''}>${escapeHtml(item.label)} →</a>`).join('')}
            </div>
          </div>

          <div class="help-cta-strip">
            <div>
              <strong>${isZh ? '准备开始实操？' : 'Ready to try this inside the studio?'}</strong>
              <p>${isZh ? `新账号注册即赠 ${MARKETING_CATALOG.initialCredits} 积分，智能抠图每月前 ${MARKETING_CATALOG.bgRemoveMonthlyFree} 张免费。` : `Start with ${MARKETING_CATALOG.initialCredits} welcome credits and ${MARKETING_CATALOG.bgRemoveMonthlyFree} free cutouts every month.`}</p>
            </div>
            <div class="help-cta-actions">
              <a
                class="btn-primary"
                href="/register"
                data-auth-cta
                data-cta="help-article-register"
                data-guest-href="/register"
                data-guest-label="${isZh ? '免费注册' : 'Get Started'}"
                data-authed-href="/dashboard"
                data-authed-label="${isZh ? '打开工作台' : 'Open Workbench'}"
              >${isZh ? '免费注册' : 'Get Started'}</a>
              <a class="btn-secondary" href="${pricingHref}">${isZh ? '透明积分表' : 'Pricing'}</a>
            </div>
          </div>
        </div>

        <aside class="help-toc" aria-label="${isZh ? '本页目录' : 'On this page'}">
          ${article.toc.length > 0 ? `
            <div class="help-toc-box">
              <h2>${isZh ? '本页目录' : 'On this page'}</h2>
              <ul>
                ${article.toc.map(item => `<li class="toc-l${item.level}"><a href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a></li>`).join('')}
              </ul>
            </div>
          ` : ''}
        </aside>
      </div>
    </main>

    ${renderSiteFooter(shellOpts)}`.trim()
}

export function renderHelpArticleDocument(
  locale: MarketingLocale,
  catalog: HelpLocaleCatalog,
  article: HelpArticleDoc,
  assetTags: RenderAssetTags = {},
): string {
  const htmlLang = locale === 'zh-CN' ? 'zh-CN' : 'en'
  return `<!doctype html>
<html lang="${htmlLang}" data-theme="dark">
  <head>
${renderHelpArticleHead(locale, article, assetTags)}
  </head>
  <body>
${renderHelpArticleBody(locale, catalog, article, assetTags)}
  </body>
</html>
`
}
