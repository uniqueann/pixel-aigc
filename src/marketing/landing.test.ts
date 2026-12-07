import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS } from '../../shared/billing'
import { EMAIL_LANGUAGE_OPTIONS, EMAIL_MODELS } from '../../shared/email-models'
import { IMAGE_MODEL_PROFILES } from '../../shared/image-models'
import { VIDEO_MODELS, VIDEO_REPLICATION_PROFILE } from '../../shared/video-models'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, LANDING_COPY, OG_IMAGE_URLS } from './copy'
import { renderLandingDocument, renderNotFoundDocument } from './render'
import { hasValidStoredSession, SUPABASE_AUTH_STORAGE_KEY } from './session'

function extractJsonLd(html: string): { '@graph': Array<Record<string, unknown>> } {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Missing JSON-LD script block')
  return JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> }
}

describe('公开落地页静态生成、视觉升级与内容合规', () => {
  it.each([
    ['zh-CN', `${CANONICAL_ORIGIN}/`, 'zh-CN', 'og-zh.png'],
    ['en', `${CANONICAL_ORIGIN}/en`, 'en', 'og-en.png'],
  ] as const)('%s 页面具备完整 SEO Head、1200×630 OG 图与 JSON-LD', (locale, expectedCanonical, expectedHtmlLang, expectedOgFile) => {
    const html = renderLandingDocument(locale)
    expect(html).toContain(`<html lang="${expectedHtmlLang}"`)
    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/" />`)
    expect(html).toContain(`<meta property="og:url" content="${expectedCanonical}" />`)
    expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
    expect(html).toContain('<meta property="og:image:width" content="1200" />')
    expect(html).toContain('<meta property="og:image:height" content="630" />')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(html).toContain(`<meta name="twitter:image" content="${OG_IMAGE_URLS[locale]}" />`)

    const ogBuf = readFileSync(resolve(process.cwd(), 'public/brand', expectedOgFile))
    expect(ogBuf.readUInt32BE(16)).toBe(1200)
    expect(ogBuf.readUInt32BE(20)).toBe(630)
    expect(ogBuf.length).toBeLessThan(150 * 1024)

    const jsonLd = extractJsonLd(html)
    const appNode = jsonLd['@graph'].find(node => node['@type'] === 'SoftwareApplication')
    const faqNode = jsonLd['@graph'].find(node => node['@type'] === 'FAQPage')
    expect(appNode).toBeTruthy()
    expect(appNode?.url).toBe(expectedCanonical)
    expect((appNode?.offers as Record<string, unknown>)?.price).toBe('0')
    expect(faqNode).toBeTruthy()
    expect(Array.isArray(faqNode?.mainEntity)).toBe(true)
    expect((faqNode?.mainEntity as unknown[]).length).toBe(LANDING_COPY[locale].faqSection.items.length)
  })

  it.each(['zh-CN', 'en'] as const)('%s 页面包含交互式 Before/After 对比组件、WebP 视觉素材与无障碍语义', (locale) => {
    const html = renderLandingDocument(locale)
    expect(html).toContain('data-ba-compare')
    expect(html).toContain('role="slider"')
    expect(html).toContain('aria-valuemin="0"')
    expect(html).toContain('aria-valuemax="100"')
    expect(html).toContain('/brand/showcase/studio-before.webp')
    expect(html).toContain('/brand/showcase/studio-after.webp')
    expect(html).toContain('/brand/showcase/cutout-before.webp')
    expect(html).toContain('/brand/showcase/cutout-after.webp')
    expect(html).toContain('/brand/showcase/suite-main.webp')
    expect(html).toContain('/brand/showcase/suite-scene.webp')
    expect(html).toContain('/brand/showcase/suite-detail.webp')
    expect(html).toContain('is-checkerboard')
    expect(html).toContain('loading="lazy"')

    for (const file of [
      'studio-before.webp',
      'studio-after.webp',
      'cutout-before.webp',
      'cutout-after.webp',
      'suite-main.webp',
      'suite-scene.webp',
      'suite-detail.webp',
    ]) {
      expect(existsSync(resolve(process.cwd(), 'public/brand/showcase', file))).toBe(true)
    }

    const expectedPricingHref = locale === 'zh-CN' ? '/pricing' : '/en/pricing'
    const expectedHelpHref = locale === 'zh-CN' ? '/help' : '/en/help'
    const expectedFeaturesHref = locale === 'zh-CN' ? '/features' : '/en/features'
    const expectedTryHref = locale === 'zh-CN' ? '/try' : '/en/try'
    expect(html).toContain(`href="${expectedPricingHref}"`)
    expect(html).toContain(`href="${expectedHelpHref}"`)
    expect(html).toContain(`href="${expectedFeaturesHref}"`)
    expect(html).toContain(`href="${expectedTryHref}"`)
    expect(html).toContain(`href="${expectedFeaturesHref}/video-replication"`)
  })

  it.each(['zh-CN', 'en'] as const)('%s 页面从 shared 目录渲染真实模型且不含禁止内容', (locale) => {
    const html = renderLandingDocument(locale)

    const realImageModels = IMAGE_MODEL_PROFILES.filter(profile => profile.provider !== 'mock')
    expect(realImageModels).toHaveLength(6)
    for (const model of realImageModels) {
      expect(html).toContain(model.label)
    }

    for (const video of [...VIDEO_MODELS, VIDEO_REPLICATION_PROFILE]) {
      expect(html).toContain(video.label)
    }

    for (const emailModel of EMAIL_MODELS) {
      expect(html).toContain(emailModel.label)
    }
    expect(EMAIL_LANGUAGE_OPTIONS).toHaveLength(8)
    expect(html).toContain(String(INITIAL_CREDITS))
    expect(html).toContain(String(BG_REMOVE_MONTHLY_FREE))

    for (const forbidden of ['$2.99', '$6.99', '$19.99', 'NotoSansSC.woff2', 'NotoSans.woff2', '团队共享钱包', '多人实时协作']) {
      expect(html).not.toContain(forbidden)
    }
  })

  it('根路径包含 OAuth ?code= 与支付 ?creditOrder= 回调转发兜底脚本', () => {
    const html = renderLandingDocument('zh-CN')
    expect(html).toContain("p.has('code')")
    expect(html).toContain("'/auth/callback'+s+h")
    expect(html).toContain("p.has('creditOrder')")
    expect(html).toContain("'/dashboard'+s+h")
  })

  it('404 页面声明 noindex 且包含首页、定价、帮助中心与工作台入口', () => {
    const html = renderNotFoundDocument()
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(html).toContain('404')
    expect(html).toContain('href="/"')
    expect(html).toContain('href="/en"')
    expect(html).toContain('href="/pricing"')
    expect(html).toContain('href="/help"')
    expect(html).toContain('href="/dashboard"')
  })
})

describe('落地页客户端轻量会话检测（无 Supabase SDK）', () => {
  function mockStorage(value: string | null) {
    return { getItem: (key: string) => (key === SUPABASE_AUTH_STORAGE_KEY ? value : null) }
  }

  it('缺失、损坏或已过期的 session 均判定为未登录', () => {
    const now = 1_800_000_000
    expect(hasValidStoredSession(mockStorage(null), now)).toBe(false)
    expect(hasValidStoredSession(mockStorage('{invalid'), now)).toBe(false)
    expect(hasValidStoredSession(mockStorage(JSON.stringify({ access_token: '', expires_at: now + 3600 })), now)).toBe(false)
    expect(hasValidStoredSession(mockStorage(JSON.stringify({ access_token: 'tok', expires_at: now - 10 })), now)).toBe(false)
    expect(hasValidStoredSession(mockStorage(JSON.stringify({ access_token: 'tok', expires_at: now + 15 })), now)).toBe(false)
  })

  it('支持扁平与 currentSession 结构的有效未过期 session', () => {
    const now = 1_800_000_000
    expect(hasValidStoredSession(mockStorage(JSON.stringify({ access_token: 'tok-1', expires_at: now + 3600 })), now)).toBe(true)
    expect(hasValidStoredSession(mockStorage(JSON.stringify({ currentSession: { access_token: 'tok-2', expires_at: now + 3600 } })), now)).toBe(true)
  })
})
