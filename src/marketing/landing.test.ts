import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS } from '../../shared/billing'
import { EMAIL_LANGUAGE_OPTIONS, EMAIL_MODELS } from '../../shared/email-models'
import { IMAGE_MODEL_PROFILES } from '../../shared/image-models'
import { VIDEO_MODELS, VIDEO_REPLICATION_PROFILE } from '../../shared/video-models'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, LANDING_COPY } from './copy'
import { renderLandingDocument, renderNotFoundDocument } from './render'
import { hasValidStoredSession, SUPABASE_AUTH_STORAGE_KEY } from './session'

function extractJsonLd(html: string): { '@graph': Array<Record<string, unknown>> } {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Missing JSON-LD script block')
  return JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> }
}

describe('P0 公开落地页静态生成与内容合规', () => {
  it.each([
    ['zh-CN', `${CANONICAL_ORIGIN}/`, 'zh-CN'],
    ['en', `${CANONICAL_ORIGIN}/en`, 'en'],
  ] as const)('%s 页面具备完整 SEO Head、JSON-LD 与规范链接', (locale, expectedCanonical, expectedHtmlLang) => {
    const html = renderLandingDocument(locale)
    expect(html).toContain(`<html lang="${expectedHtmlLang}"`)
    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/" />`)
    expect(html).toContain(`<meta property="og:url" content="${expectedCanonical}" />`)
    expect(html).toContain(`<meta property="og:image" content="${CANONICAL_ORIGIN}/brand/icon-512.png" />`)
    expect(html).toContain(`<meta name="twitter:image" content="${CANONICAL_ORIGIN}/brand/icon-512.png" />`)
    expect(existsSync(resolve(process.cwd(), 'public/brand/icon-512.png'))).toBe(true)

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

  it.each(['zh-CN', 'en'] as const)('%s 页面从 shared 目录渲染真实模型且不含禁止内容', (locale) => {
    const html = renderLandingDocument(locale)

    // 6 个真实图像模型（排除 mock）
    const realImageModels = IMAGE_MODEL_PROFILES.filter(profile => profile.provider !== 'mock')
    expect(realImageModels).toHaveLength(6)
    for (const model of realImageModels) {
      expect(html).toContain(model.label)
    }

    // 3 个视频与复刻能力
    for (const video of [...VIDEO_MODELS, VIDEO_REPLICATION_PROFILE]) {
      expect(html).toContain(video.label)
    }

    // 3 个邮件模型与 8 语种
    for (const emailModel of EMAIL_MODELS) {
      expect(html).toContain(emailModel.label)
    }
    expect(EMAIL_LANGUAGE_OPTIONS).toHaveLength(8)
    expect(html).toContain(String(INITIAL_CREDITS))
    expect(html).toContain(String(BG_REMOVE_MONTHLY_FREE))

    // 禁止 USD 充值价格、字体加载与重型工作台框架特征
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

  it('404 页面声明 noindex 且包含中英文导航入口', () => {
    const html = renderNotFoundDocument()
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(html).toContain('404')
    expect(html).toContain('href="/"')
    expect(html).toContain('href="/en"')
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
