import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION } from './copy'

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
  // 将 Vercel path-to-regexp 风格片段转换为等价正则用于路由覆盖校验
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

  it('移除通配 index.html 重写，显式重写全部工作台与认证路由到 /app.html', () => {
    expect(rewrites.some(r => r.source.includes('?!api/') && r.destination === '/index.html')).toBe(false)

    // 从 src/App.tsx 提取所有 AUTH_PATHS，确保不漏任何认证路由
    const appSrc = readProjectFile('src/App.tsx')
    const authMatches = [...appSrc.matchAll(/'(\/[a-z-]+(?:\/[a-z-]+)*)'/g)].map(m => m[1])
    expect(authMatches.length).toBeGreaterThanOrEqual(7)

    // 校验所有工作台 SPA 路由与认证路由都能命中 /app.html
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
      '/help',
      '/help/quickstart',
    ]

    const appRewrites = rewrites.filter(r => r.destination === '/app.html').map(r => compileVercelSource(r.source))
    for (const sample of spaSamples) {
      expect(appRewrites.some(re => re.test(sample)), `Missing /app.html rewrite for ${sample}`).toBe(true)
    }

    // /assets/:file 静态产物绝不能被 /assets SPA 路由吞掉
    expect(appRewrites.some(re => re.test('/assets/index-abc123.js'))).toBe(false)

    // 未知路径不能命中任何 rewrite，以保证 Vercel 原生返回 HTTP 404
    const allRewriteRegexes = rewrites.map(r => compileVercelSource(r.source))
    for (const unknownPath of ['/pricing', '/not-found-test', '/does-not-exist/nested']) {
      expect(allRewriteRegexes.some(re => re.test(unknownPath)), `Unexpected rewrite match for ${unknownPath}`).toBe(false)
    }
  })

  it('静态页 /en、/about、/privacy、/local-export 与 /api 路由配置正确', () => {
    expect(rewrites).toContainEqual({ source: '/api/:path*', destination: '/api/entry?__route=:path*' })
    expect(rewrites).toContainEqual({ source: '/en', destination: '/en/index.html' })
    expect(rewrites).toContainEqual({ source: '/en/', destination: '/en/index.html' })
    expect(rewrites).toContainEqual({ source: '/about', destination: '/about.html' })
    expect(rewrites).toContainEqual({ source: '/privacy', destination: '/privacy.html' })
    expect(rewrites).toContainEqual({ source: '/local-export', destination: '/local-export.html' })
    expect(rewrites).toContainEqual({ source: '/local-export/', destination: '/local-export.html' })
  })

  it('旧域名与 vercel 默认域名 308 重定向到规范域名，并放行预览域名、恢复流程、旧域名导出与同源静态资源', () => {
    expect(redirects).toHaveLength(2)
    for (const host of ['aigc.contentup.cc', 'pixel-aigc.vercel.app']) {
      const rule = redirects.find(r => r.has?.some(h => h.type === 'host' && h.value === host))
      expect(rule).toBeTruthy()
      expect(rule?.destination).toBe(`${CANONICAL_ORIGIN}/$1`)
      expect(rule?.permanent).toBe(true)
      const re = compileVercelSource(rule!.source)
      expect(re.test('/')).toBe(true)
      expect(re.test('/en')).toBe(true)
      expect(re.test('/dashboard')).toBe(true)
      expect(re.test('/canvas')).toBe(true)
      expect(re.test('/assets')).toBe(true)
      expect(re.test('/login')).toBe(true)
      expect(re.test('/reset-password-other')).toBe(true)
      expect(re.test('/local-export-other')).toBe(true)

      expect(re.test('/api/me')).toBe(false)
      expect(re.test('/auth/callback')).toBe(false)
      expect(re.test('/reset-password')).toBe(false)
      expect(re.test('/reset-password/')).toBe(false)
      expect(re.test('/local-export')).toBe(false)
      expect(re.test('/local-export/')).toBe(false)
      expect(re.test('/local-export.html')).toBe(false)
      expect(re.test('/assets/app-abc123.js')).toBe(false)
      expect(re.test('/brand/pixel-aigc-icon.svg')).toBe(false)
      expect(re.test('/favicon.ico')).toBe(false)
      expect(re.test('/manifest.webmanifest')).toBe(false)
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
  it('public/robots.txt 允许公开页及 /assets/ 静态资源，屏蔽工作台与认证入口', () => {
    const robots = readProjectFile('public/robots.txt')
    expect(robots).toContain('Allow: /')
    expect(robots).toContain('Allow: /assets/')
    for (const path of ['/api/', '/auth/', '/local-export', '/dashboard', '/assets', '/login', '/register', '/canvas', '/image-workstation', '/toolbox', '/ecommerce', '/email']) {
      expect(robots).toContain(`Disallow: ${path}`)
    }
    expect(robots).toContain(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`)
  })

  it('public/sitemap.xml 仅收录规范公开地址并携带 hreflang 互指', () => {
    const sitemap = readProjectFile('public/sitemap.xml')
    for (const url of [`${CANONICAL_ORIGIN}/`, `${CANONICAL_ORIGIN}/en`, `${CANONICAL_ORIGIN}/about`, `${CANONICAL_ORIGIN}/privacy`]) {
      expect(sitemap).toContain(`<loc>${url}</loc>`)
    }
    expect(sitemap).toContain(`hreflang="zh-CN" href="${CANONICAL_ORIGIN}/"`)
    expect(sitemap).toContain(`hreflang="en" href="${CANONICAL_ORIGIN}/en"`)
    expect(sitemap).toContain(`hreflang="x-default" href="${CANONICAL_ORIGIN}/"`)
    expect(sitemap).not.toContain('aigc.contentup.cc')
  })

  it('public/about.html 与 public/privacy.html 对齐规范域名与 PixelsAI 品牌', () => {
    const about = readProjectFile('public/about.html')
    const privacy = readProjectFile('public/privacy.html')
    expect(about).toContain(`<link rel="canonical" href="${CANONICAL_ORIGIN}/about" />`)
    expect(about).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(about).toContain('PixelsAI')
    expect(about).toContain('href="/dashboard"')
    expect(about).not.toContain('aigc.contentup.cc')

    expect(privacy).toContain(`<link rel="canonical" href="${CANONICAL_ORIGIN}/privacy" />`)
    expect(privacy).toContain('PixelsAI')
    expect(privacy).not.toContain('aigc.contentup.cc')
  })
})
