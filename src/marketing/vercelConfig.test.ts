import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HELP_ARTICLE_SLUGS } from '../pages/Help/slugs'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION } from './copy'
import { FEATURE_SLUGS } from './featureSlugs'

interface VercelRedirect {
  source: string
  has?: Array<{ type: string; value: string }>
  destination: string
  permanent?: boolean
}

interface VercelRewrite {
  source: string
  destination: string
}

interface VercelHeader {
  source: string
  headers: Array<{ key: string; value: string }>
}

interface VercelConfig {
  redirects?: VercelRedirect[]
  headers?: VercelHeader[]
  rewrites?: VercelRewrite[]
}

function readProjectFile(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8')
}

function compileVercelSource(source: string): RegExp {
  if (source.includes('(?')) {
    return new RegExp(`^${source}$`)
  }
  const regexStr = source
    .replace(/:[^/]+\*/g, '.*')
    .replace(/:[^/]+/g, '[^/]+')
  return new RegExp(`^${regexStr}$`)
}

describe('vercel.json 路由、重定向与缓存配置', () => {
  const vercel = JSON.parse(readProjectFile('vercel.json')) as VercelConfig
  const rewrites = vercel.rewrites ?? []
  const redirects = vercel.redirects ?? []
  const headers = vercel.headers ?? []

  it('已解除 /help 登录墙，静态重写 /features*、/try、/pricing 与全量帮助页，且未知 slug 原生 404', () => {
    expect(rewrites.some(r => r.source.includes('?!api/') && r.destination === '/index.html')).toBe(false)
    expect(rewrites.some(r => (r.source === '/help' || r.source === '/help/:path*') && r.destination === '/app.html')).toBe(false)

    // 确认全部 42 个静态路由（含 /features* 与 /try）均配置了静态 rewrite
    expect(rewrites).toContainEqual({ source: '/en', destination: '/en/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/', destination: '/en/index.html' })
    expect(rewrites).toContainEqual({ source: '/features', destination: '/features/index.html' })
    expect(rewrites).toContainEqual({ source: '/features/', destination: '/features/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/features', destination: '/en/features/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/features/', destination: '/en/features/index.html' })
    expect(rewrites).toContainEqual({ source: '/try', destination: '/try/index.html' })
    expect(rewrites).toContainEqual({ source: '/try/', destination: '/try/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/try', destination: '/en/try/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/try/', destination: '/en/try/index.html' })
    expect(rewrites).toContainEqual({ source: '/pricing', destination: '/pricing/index.html' })
    expect(rewrites).toContainEqual({ source: '/pricing/', destination: '/pricing/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/pricing', destination: '/en/pricing/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/pricing/', destination: '/en/pricing/index.html' })
    expect(rewrites).toContainEqual({ source: '/help', destination: '/help/index.html' })
    expect(rewrites).toContainEqual({ source: '/help/', destination: '/help/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/help', destination: '/en/help/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/help/', destination: '/en/help/index.html' })

    for (const slug of FEATURE_SLUGS) {
      expect(rewrites).toContainEqual({ source: `/features/${slug}`, destination: `/features/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/features/${slug}/`, destination: `/features/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/en/features/${slug}`, destination: `/en/features/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/en/features/${slug}/`, destination: `/en/features/${slug}/index.html` })
    }

    for (const slug of HELP_ARTICLE_SLUGS) {
      expect(rewrites).toContainEqual({ source: `/help/${slug}`, destination: `/help/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/help/${slug}/`, destination: `/help/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/en/help/${slug}`, destination: `/en/help/${slug}/index.html` })
      expect(rewrites).toContainEqual({ source: `/en/help/${slug}/`, destination: `/en/help/${slug}/index.html` })
    }

    // 校验所有工作台 SPA 路由与认证路由都能命中 /app.html
    const appSrc = readProjectFile('src/App.tsx')
    const authMatches = [...appSrc.matchAll(/'(\/[a-z-]+(?:\/[a-z-]+)*)'/g)].map(m => m[1])
    expect(authMatches.length).toBeGreaterThanOrEqual(7)

    const spaSamples = [
      ...authMatches,
      '/auth/callback',
      '/dashboard',
      '/email',
      '/ecommerce',
      '/ecommerce/suite-123',
      '/image-workstation',
      '/image-workstation/smart-edit',
      '/toolbox',
      '/toolbox/bg-remove',
      '/canvas',
      '/canvas/text-to-image',
      '/assets',
    ]

    const appRewrites = rewrites.filter(r => r.destination === '/app.html').map(r => compileVercelSource(r.source))
    for (const sample of spaSamples) {
      expect(appRewrites.some(re => re.test(sample)), `Missing /app.html rewrite for ${sample}`).toBe(true)
    }

    expect(appRewrites.some(re => re.test('/assets/index-abc123.js'))).toBe(false)

    // 未知路径与未知专题/帮助 slug 不能命中任何 rewrite，以保证 Vercel 原生返回 HTTP 404
    const allRewriteRegexes = rewrites.map(r => compileVercelSource(r.source))
    for (const unknownPath of [
      '/not-found-test',
      '/non-existent-p2-check',
      '/does-not-exist/nested',
      '/features/non-existent-slug',
      '/en/features/non-existent-slug',
      '/try/non-existent',
      '/help/non-existent-slug',
      '/en/help/non-existent-slug',
    ]) {
      expect(allRewriteRegexes.some(re => re.test(unknownPath)), `Unexpected rewrite match for ${unknownPath}`).toBe(false)
    }
  })

  it('静态页 /about、/privacy、/local-export 与 /api 路由配置正确', () => {
    expect(rewrites).toContainEqual({ source: '/api/:path*', destination: '/api/entry?__route=:path*' })
    expect(rewrites).toContainEqual({ source: '/about', destination: '/about.html' })
    expect(rewrites).toContainEqual({ source: '/privacy', destination: '/privacy.html' })
    expect(rewrites).toContainEqual({ source: '/local-export', destination: '/local-export.html' })
    expect(rewrites).toContainEqual({ source: '/local-export/', destination: '/local-export.html' })
  })

  it('旧域名与 vercel 默认域名 308 重定向到规范域名，并放行恢复流程与同源资源', () => {
    expect(redirects).toHaveLength(2)
    for (const host of ['aigc.contentup.cc', 'pixel-aigc.vercel.app']) {
      const rule = redirects.find(r => r.has?.some(h => h.type === 'host' && h.value === host))
      expect(rule).toBeTruthy()
      expect(rule?.destination).toBe(`${CANONICAL_ORIGIN}/$1`)
      expect(rule?.permanent).toBe(true)
      const re = compileVercelSource(rule!.source)
      expect(re.test('/')).toBe(true)
      expect(re.test('/en')).toBe(true)
      expect(re.test('/pricing')).toBe(true)
      expect(re.test('/help')).toBe(true)
      expect(re.test('/dashboard')).toBe(true)
      expect(re.test('/reset-password')).toBe(false)
      expect(re.test('/local-export')).toBe(false)
      expect(re.test('/assets/app-abc123.js')).toBe(false)
      expect(re.test('/brand/og-zh.png')).toBe(false)
    }
    expect(redirects.some(r => r.has?.some(h => h.value.includes('*-git-*')))).toBe(false)
  })

  it('为 /assets/(.*) 配置长期 immutable 缓存头', () => {
    const assetHeader = headers.find(h => h.source === '/assets/(.*)')
    expect(assetHeader).toBeTruthy()
    expect(assetHeader?.headers).toContainEqual({
      key: 'Cache-Control',
      value: 'public, max-age=31536000, immutable',
    })
  })
})

describe('SEO 静态文件（robots.txt、sitemap.xml、about.html、privacy.html）', () => {
  it('public/robots.txt 允许公开页、/features/、/try、/pricing、/help 及 /assets/，屏蔽工作台与认证入口', () => {
    const robots = readProjectFile('public/robots.txt')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Allow: /assets/')
    expect(robots).not.toContain('Disallow: /features')
    expect(robots).not.toContain('Disallow: /try')
    expect(robots).not.toContain('Disallow: /pricing')
    expect(robots).not.toContain('Disallow: /help')
    for (const path of ['/api/', '/auth/', '/local-export', '/dashboard', '/assets', '/login', '/register', '/canvas', '/image-workstation', '/toolbox', '/ecommerce', '/email']) {
      expect(robots).toContain(`Disallow: ${path}`)
    }
    expect(robots).toContain(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`)
  })

  it('public/sitemap.xml 收录全站 44 个规范公开地址并携带 hreflang 互指', () => {
    const sitemap = readProjectFile('public/sitemap.xml')
    const expectedUrls = [
      `${CANONICAL_ORIGIN}/`,
      `${CANONICAL_ORIGIN}/en`,
      `${CANONICAL_ORIGIN}/features`,
      `${CANONICAL_ORIGIN}/en/features`,
      ...FEATURE_SLUGS.flatMap(slug => [`${CANONICAL_ORIGIN}/features/${slug}`, `${CANONICAL_ORIGIN}/en/features/${slug}`]),
      `${CANONICAL_ORIGIN}/try`,
      `${CANONICAL_ORIGIN}/en/try`,
      `${CANONICAL_ORIGIN}/pricing`,
      `${CANONICAL_ORIGIN}/en/pricing`,
      `${CANONICAL_ORIGIN}/help`,
      `${CANONICAL_ORIGIN}/en/help`,
      `${CANONICAL_ORIGIN}/about`,
      `${CANONICAL_ORIGIN}/privacy`,
      ...HELP_ARTICLE_SLUGS.flatMap(slug => [`${CANONICAL_ORIGIN}/help/${slug}`, `${CANONICAL_ORIGIN}/en/help/${slug}`]),
    ]
    expect(expectedUrls).toHaveLength(44)
    for (const url of expectedUrls) {
      expect(sitemap).toContain(`<loc>${url}</loc>`)
    }
    expect(sitemap).toContain(`hreflang="zh-CN" href="${CANONICAL_ORIGIN}/features/video-replication"`)
    expect(sitemap).toContain(`hreflang="en" href="${CANONICAL_ORIGIN}/en/features/video-replication"`)
    expect(sitemap).toContain(`hreflang="zh-CN" href="${CANONICAL_ORIGIN}/try"`)
    expect(sitemap).toContain(`hreflang="en" href="${CANONICAL_ORIGIN}/en/try"`)
    expect(sitemap).toContain(`hreflang="zh-CN" href="${CANONICAL_ORIGIN}/pricing"`)
    expect(sitemap).toContain(`hreflang="en" href="${CANONICAL_ORIGIN}/en/pricing"`)
    expect(sitemap).toContain(`hreflang="zh-CN" href="${CANONICAL_ORIGIN}/help/quickstart"`)
    expect(sitemap).toContain(`hreflang="en" href="${CANONICAL_ORIGIN}/en/help/quickstart"`)
    expect(sitemap).not.toContain('aigc.contentup.cc')
  })

  it('public/about.html 与 public/privacy.html 对齐规范域名、OG 大图与全站导航', () => {
    const about = readProjectFile('public/about.html')
    const privacy = readProjectFile('public/privacy.html')
    for (const [name, html, canonical] of [
      ['about.html', about, `${CANONICAL_ORIGIN}/about`],
      ['privacy.html', privacy, `${CANONICAL_ORIGIN}/privacy`],
    ] as const) {
      expect(html, name).toContain(`<link rel="canonical" href="${canonical}" />`)
      expect(html, name).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
      expect(html, name).toContain(`<meta property="og:image" content="${CANONICAL_ORIGIN}/brand/og-zh.png" />`)
      expect(html, name).toContain('<meta property="og:image:width" content="1200" />')
      expect(html, name).toContain('<meta property="og:image:height" content="630" />')
      expect(html, name).toContain('<meta name="twitter:card" content="summary_large_image" />')
      expect(html, name).toContain('href="/features"')
      expect(html, name).toContain('href="/try"')
      expect(html, name).toContain('href="/pricing"')
      expect(html, name).toContain('href="/help"')
      expect(html, name).toContain('PixelsAI')
      expect(html, name).not.toContain('aigc.contentup.cc')
      expect(html, name).not.toContain('$2.99')
      expect(html, name).not.toContain('$6.99')
      expect(html, name).not.toContain('$19.99')
    }

    // 防回归：about.html 中英文文案均应展示 7 款图像模型，不得回退为旧的 6 款
    expect(about).not.toContain('6 款图像模型')
    expect(about).not.toContain('6 image models')
    expect(about).toContain('7 款图像模型')
    expect(about).toContain('7 image models')
  })
})
