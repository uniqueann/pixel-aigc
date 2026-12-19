import { describe, expect, it } from 'vitest'
import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS, syncCreditPrice } from '../../shared/billing'
import { SUITE_SLOT_KEYS } from '../../shared/ecommerce-suite'
import { EMAIL_LANGUAGE_OPTIONS, EMAIL_MODELS } from '../../shared/email-models'
import { IMAGE_MODEL_PROFILES } from '../../shared/image-models'
import { PLATFORM_SIZE_PRESETS } from '../../shared/platform-sizes'
import { VIDEO_MODELS, VIDEO_REPLICATION_PROFILE } from '../../shared/video-models'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, OG_IMAGE_URLS } from './copy'
import { FEATURE_SLUGS, isFeatureSlug } from './featureSlugs'
import { renderFeatureDetailDocument, renderFeaturesIndexDocument } from './featuresRender'

function extractJsonLdGraph(html: string): Array<Record<string, unknown>> {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Missing JSON-LD block')
  const parsed = JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> }
  return parsed['@graph']
}

const FORBIDDEN_MARKERS = [
  '$2.99',
  '$6.99',
  '$19.99',
  'NotoSansSC.woff2',
  'NotoSans.woff2',
  'aigc.contentup.cc',
  '视频生成即将上线',
  '团队共享钱包',
  '多人实时协作',
  '月付订阅',
]

describe('P2 双语垂直场景专题页矩阵 (/features/* 14 页)', () => {
  it('FEATURE_SLUGS 精确涵盖 6 大垂直场景且 isFeatureSlug 校验准确', () => {
    expect(FEATURE_SLUGS).toEqual([
      'ai-product-photo',
      'ecommerce-suite',
      'bg-remove-toolbox',
      'free-canvas',
      'video-replication',
      'email-assistant',
    ])
    expect(isFeatureSlug('video-replication')).toBe(true)
    expect(isFeatureSlug('non-existent-slug')).toBe(false)
  })

  it.each([
    ['zh-CN', `${CANONICAL_ORIGIN}/features`, 'zh-CN'],
    ['en', `${CANONICAL_ORIGIN}/en/features`, 'en'],
  ] as const)('%s 专题索引页具备完整 SEO、JSON-LD、6 大场景入口与本地试玩引导', (locale, expectedCanonical, htmlLang) => {
    const html = renderFeaturesIndexDocument(locale)
    expect(html).toContain(`<html lang="${htmlLang}"`)
    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/features" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en/features" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/features" />`)
    expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')

    const graph = extractJsonLdGraph(html)
    expect(graph.some(n => n['@type'] === 'CollectionPage')).toBe(true)
    expect(graph.some(n => n['@type'] === 'SoftwareApplication')).toBe(true)
    expect(graph.some(n => n['@type'] === 'BreadcrumbList')).toBe(true)
    expect(graph.some(n => n['@type'] === 'ItemList')).toBe(true)
    expect(graph.some(n => n['@type'] === 'FAQPage')).toBe(true)

    const prefix = locale === 'zh-CN' ? '/features/' : '/en/features/'
    for (const slug of FEATURE_SLUGS) {
      expect(html).toContain(`href="${prefix}${slug}"`)
    }
    expect(html).toContain(`href="${locale === 'zh-CN' ? '/try' : '/en/try'}"`)

    for (const forbidden of FORBIDDEN_MARKERS) {
      expect(html).not.toContain(forbidden)
    }

    if (locale === 'en') {
      const cleaned = html.replaceAll('简体中文版', '').replaceAll('简体中文', '')
      expect(cleaned).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })

  it('全部 12 篇双语专题详情页具备独立 SEO、JSON-LD 完整图谱、合规边界与干净英文版', () => {
    const seenTitles = new Set<string>()
    for (const locale of ['zh-CN', 'en'] as const) {
      for (const slug of FEATURE_SLUGS) {
        const html = renderFeatureDetailDocument(locale, slug)
        const zhUrl = `${CANONICAL_ORIGIN}/features/${slug}`
        const enUrl = `${CANONICAL_ORIGIN}/en/features/${slug}`
        const expectedCanonical = locale === 'zh-CN' ? zhUrl : enUrl

        const titleMatch = html.match(/<title>([^<]+)<\/title>/)
        expect(titleMatch).toBeTruthy()
        seenTitles.add(titleMatch![1])

        expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${zhUrl}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="en" href="${enUrl}" />`)
        expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${zhUrl}" />`)
        expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
        expect(html).toContain('property="og:image:width" content="1200"')
        expect(html).toContain('property="og:image:height" content="630"')
        expect(html).toContain(`data-cta="feature-${slug}-hero-register"`)
        expect(html).toContain(`data-cta="feature-${slug}-bottom-register"`)

        const graph = extractJsonLdGraph(html)
        expect(graph.some(n => n['@type'] === 'SoftwareApplication'), `${locale}/${slug}`).toBe(true)
        expect(graph.some(n => n['@type'] === 'BreadcrumbList'), `${locale}/${slug}`).toBe(true)
        expect(graph.some(n => n['@type'] === 'FAQPage'), `${locale}/${slug}`).toBe(true)

        for (const forbidden of FORBIDDEN_MARKERS) {
          expect(html, `${locale}/${slug}`).not.toContain(forbidden)
        }

        if (locale === 'en') {
          const cleaned = html.replaceAll('简体中文版', '').replaceAll('简体中文', '')
          expect(cleaned, `en/features/${slug}`).not.toMatch(/[\u4e00-\u9fff]/)
        }
      }
    }
    expect(seenTitles.size).toBe(12)
  })

  it('各专题页面数据严格同步自 shared/* 真实配置', () => {
    const photoHtml = renderFeatureDetailDocument('zh-CN', 'ai-product-photo')
    expect(photoHtml).toContain('data-ba-compare')
    expect(photoHtml).toContain('studio-before.webp')
    expect(photoHtml).toContain('studio-after.webp')
    expect(photoHtml).toContain('data-authed-href="/image-workstation"')
    for (const model of IMAGE_MODEL_PROFILES.filter(m => m.provider !== 'mock')) {
      expect(photoHtml).toContain(model.label)
    }

    const suiteHtml = renderFeatureDetailDocument('zh-CN', 'ecommerce-suite')
    expect(suiteHtml).toContain(`data-authed-href="/ecommerce"`)
    expect(suiteHtml).toContain('suite-main.webp')
    expect(suiteHtml).toContain('suite-scene.webp')
    expect(suiteHtml).toContain('suite-detail.webp')
    expect(SUITE_SLOT_KEYS).toHaveLength(7)
    expect(suiteHtml).toContain('7 个标准槽位')

    const toolboxHtml = renderFeatureDetailDocument('zh-CN', 'bg-remove-toolbox')
    expect(toolboxHtml).toContain('data-ba-compare')
    expect(toolboxHtml).toContain('is-checkerboard')
    expect(toolboxHtml).toContain('cutout-before.webp')
    expect(toolboxHtml).toContain('cutout-after.webp')
    expect(toolboxHtml).toContain(String(BG_REMOVE_MONTHLY_FREE))
    expect(toolboxHtml).toContain(String(syncCreditPrice('bg-remove')))
    expect(toolboxHtml).toContain('href="/try"')
    for (const preset of PLATFORM_SIZE_PRESETS) {
      expect(toolboxHtml).toContain(`${preset.width} × ${preset.height}`)
    }

    expect(VIDEO_MODELS).toHaveLength(4)
    const canvasHtml = renderFeatureDetailDocument('zh-CN', 'free-canvas')
    expect(canvasHtml).toContain('data-authed-href="/canvas"')
    expect(canvasHtml).toContain(`${VIDEO_MODELS.length} 款视频生成引擎`)
    expect(canvasHtml).not.toContain('2 款视频生成引擎')
    for (const video of VIDEO_MODELS) {
      expect(canvasHtml).toContain(video.label)
    }

    const canvasEnHtml = renderFeatureDetailDocument('en', 'free-canvas')
    expect(canvasEnHtml).toContain('data-authed-href="/canvas"')
    expect(canvasEnHtml).toContain(`${VIDEO_MODELS.length} Video Generation Engines`)
    expect(canvasEnHtml).not.toContain('2 Video Generation Engines')
    for (const video of VIDEO_MODELS) {
      expect(canvasEnHtml).toContain(video.label)
    }

    const repHtml = renderFeatureDetailDocument('en', 'video-replication')
    expect(repHtml).toContain(VIDEO_REPLICATION_PROFILE.label)
    expect(repHtml).toContain('Kling 4.0 Flash')
    expect(repHtml).not.toContain('>fal<')
    expect(repHtml).toContain('data-authed-href="/canvas/video-replication"')
    expect(repHtml).toContain('data-live-pricing')
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        expect(repHtml).toContain(`data-rep-cell="${r}-${c}"`)
      }
    }

    const emailHtml = renderFeatureDetailDocument('zh-CN', 'email-assistant')
    expect(emailHtml).toContain('data-authed-href="/email"')
    expect(emailHtml).toContain(String(INITIAL_CREDITS))
    expect(EMAIL_LANGUAGE_OPTIONS).toHaveLength(8)
    for (const em of EMAIL_MODELS) {
      expect(emailHtml).toContain(em.label)
    }
  })
})
