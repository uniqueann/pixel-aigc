import { describe, expect, it } from 'vitest'
import { HELP_ARTICLE_SLUGS } from '../pages/Help/slugs'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, OG_IMAGE_URLS } from './copy'
import { loadHelpDocs } from './helpDocs'
import { renderHelpMarkdown } from './helpMarkdown'
import { renderHelpArticleDocument, renderHelpIndexDocument } from './helpRender'
import { escapeHtml } from './layout'

function extractAllJsonLd(html: string): Array<Record<string, unknown>> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  expect(blocks.length).toBeGreaterThan(0)
  return blocks.map(m => JSON.parse(m[1]) as Record<string, unknown>)
}

describe('公开帮助中心 Markdown 渲染器', () => {
  it('解析 H1/H2/H3 标题、TOC 锚点、代码块、引用块、嵌套列表、表格并重写英文站内链接', () => {
    const md = [
      '# Sample Guide',
      '',
      'Intro paragraph with **bold** and `inline`.',
      '',
      '## Step One',
      '',
      '1. Parent item',
      '   - Nested bullet [Credits](/help/credits)',
      '',
      '> Callout tip with [Pricing](/pricing)',
      '',
      '- [Try Local](/try)',
      '- [Features](/features/ecommerce-suite)',
      '',
      '### Sub Detail',
      '',
      '| Col A | Col B |',
      '|---|---|',
      '| 1 | [External](https://example.com) |',
      '',
      '```',
      'line 1',
      '```',
    ].join('\n')

    const parsed = renderHelpMarkdown(md, 'en')
    expect(parsed.title).toBe('Sample Guide')
    expect(parsed.summary).toBe('Intro paragraph with bold and inline.')
    expect(parsed.toc).toEqual([
      { id: 'step-one', level: 2, text: 'Step One' },
      { id: 'sub-detail', level: 3, text: 'Sub Detail' },
    ])
    expect(parsed.html).toContain('href="/en/help/credits"')
    expect(parsed.html).toContain('href="/en/pricing"')
    expect(parsed.html).toContain('href="/en/try"')
    expect(parsed.html).toContain('href="/en/features/ecommerce-suite"')
    expect(parsed.html).toContain('target="_blank" rel="noopener noreferrer"')
    expect(parsed.html).toContain('<blockquote class="help-callout">')
    expect(parsed.html).toContain('<table class="help-table">')
    expect(parsed.html).toContain('<pre class="help-pre">')
    expect(parsed.html).toContain('<ul><li>Nested bullet')
  })
})

describe('P1 公开双语帮助中心全量 22 页静态生成与文档纠偏', () => {
  const docs = loadHelpDocs()

  it('中英文各加载全部 10 篇文章并正确分组', () => {
    expect(docs['zh-CN'].articles).toHaveLength(HELP_ARTICLE_SLUGS.length)
    expect(docs.en.articles).toHaveLength(HELP_ARTICLE_SLUGS.length)
    expect(docs['zh-CN'].articles).toHaveLength(10)
    expect(docs.en.articles).toHaveLength(10)
  })

  it.each(['zh-CN', 'en'] as const)('%s 帮助索引页具备完整 SEO、搜索框、分类卡片与合规校验', (locale) => {
    const catalog = docs[locale]
    const html = renderHelpIndexDocument(locale, catalog)
    const canonical = locale === 'zh-CN' ? `${CANONICAL_ORIGIN}/help` : `${CANONICAL_ORIGIN}/en/help`

    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${canonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/help" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en/help" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/help" />`)
    expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
    expect(html).toContain('<meta property="og:image:width" content="1200" />')
    expect(html).toContain('<meta property="og:image:height" content="630" />')
    expect(html).toContain('data-help-search')

    for (const article of catalog.articles) {
      const expectedHref = locale === 'zh-CN' ? article.zhPath : article.enPath
      expect(html).toContain(`href="${expectedHref}"`)
      expect(html).toContain(escapeHtml(article.h1Title))
    }

    const ld = extractAllJsonLd(html)[0] as { '@graph': Array<Record<string, unknown>> }
    expect(ld['@graph'].some(n => n['@type'] === 'CollectionPage')).toBe(true)
    expect(ld['@graph'].some(n => n['@type'] === 'BreadcrumbList')).toBe(true)
    expect(ld['@graph'].some(n => n['@type'] === 'ItemList')).toBe(true)

    if (locale === 'en') {
      const cleaned = html.replaceAll('简体中文版', '').replaceAll('简体中文', '')
      expect(cleaned).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })

  it('全部 20 篇中英文文章静态 HTML 具备 TOC、上下篇导航、配对 hreflang 与纠偏内容', () => {
    for (const locale of ['zh-CN', 'en'] as const) {
      const catalog = docs[locale]
      for (const article of catalog.articles) {
        const html = renderHelpArticleDocument(locale, catalog, article)
        const expectedCanonical = `${CANONICAL_ORIGIN}${locale === 'zh-CN' ? article.zhPath : article.enPath}`
        expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}${article.zhPath}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}${article.enPath}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}${article.zhPath}" />`)
        expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
        expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')

        const ld = extractAllJsonLd(html)[0] as { '@graph': Array<Record<string, unknown>> }
        expect(ld['@graph'].some(n => n['@type'] === 'TechArticle')).toBe(true)
        expect(ld['@graph'].some(n => n['@type'] === 'BreadcrumbList')).toBe(true)

        for (const forbidden of [
          '$2.99',
          '$6.99',
          '$19.99',
          'NotoSansSC.woff2',
          'NotoSans.woff2',
          'aigc.contentup.cc',
          '视频生成即将上线',
          '比如视频生成，按钮暂时不可用',
        ]) {
          expect(html, `${locale}/${article.slug}`).not.toContain(forbidden)
        }

        if (locale === 'en') {
          const cleaned = html.replaceAll('简体中文版', '').replaceAll('简体中文', '')
          expect(cleaned, `en/${article.slug}`).not.toMatch(/[\u4e00-\u9fff]/)
        }
      }
    }

    // 关键纠偏内容检查
    const zhQuickstart = renderHelpArticleDocument('zh-CN', docs['zh-CN'], docs['zh-CN'].articles.find(a => a.slug === 'quickstart')!)
    expect(zhQuickstart).toContain('Seedance 2.0 fast')
    expect(zhQuickstart).toContain('Kling 4.5 Preview')
    expect(zhQuickstart).toContain('视频复刻')
    expect(zhQuickstart).not.toContain('6 款图像模型')
    expect(zhQuickstart).toContain('7 款图像模型')

    const enQuickstart = renderHelpArticleDocument('en', docs.en, docs.en.articles.find(a => a.slug === 'quickstart')!)
    expect(enQuickstart).not.toContain('6 Text-to-Image models')
    expect(enQuickstart).toContain('7 Text-to-Image models')
    expect(enQuickstart).toContain('Kling 4.5 Preview')

    const zhCredits = renderHelpArticleDocument('zh-CN', docs['zh-CN'], docs['zh-CN'].articles.find(a => a.slug === 'credits')!)
    expect(zhCredits).toContain('GPT Image 2.6')
    expect(zhCredits).toContain('Nano Banana 2.1')
    expect(zhCredits).toContain('Nano Banana 3')
    expect(zhCredits).toContain('MiniMax H3')
    expect(zhCredits).toContain('Kling 4.5 Preview')
    expect(zhCredits).toContain('Kling 4.0 Flash')
    expect(zhCredits).not.toMatch(/\bfal\b/i)
    expect(zhCredits).toContain('DeepSeek Flash')
    expect(zhCredits).toContain('href="/features"')
    expect(zhCredits).toContain('href="/try"')

    const enCredits = renderHelpArticleDocument('en', docs.en, docs.en.articles.find(a => a.slug === 'credits')!)
    expect(enCredits).toContain('Nano Banana 3')
    expect(enCredits).toContain('Kling 4.5 Preview')
    expect(enCredits).toContain('Kling 4.0 Flash')
    expect(enCredits).not.toMatch(/\bfal\b/i)

    const enCanvas = renderHelpArticleDocument('en', docs.en, docs.en.articles.find(a => a.slug === 'canvas')!)
    expect(enCanvas).toContain('Kling 4.5 Preview')
    expect(enCanvas).toContain('Kling 4.0 Flash')
    expect(enCanvas).not.toMatch(/\bfal\b/i)
    expect(enCanvas).toContain('href="/en/features/free-canvas"')
    expect(enCanvas).toContain('href="/en/features/video-replication"')
  })
})
