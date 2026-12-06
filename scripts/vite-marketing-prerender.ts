import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { FEATURE_SLUGS } from '../src/marketing/featureSlugs.js'
import {
  renderFeatureDetailDocument,
  renderFeaturesIndexDocument,
} from '../src/marketing/featuresRender.js'
import { isHelpSlug, loadHelpDocs } from '../src/marketing/helpDocs.js'
import { renderHelpArticleDocument, renderHelpIndexDocument } from '../src/marketing/helpRender.js'
import type { RenderAssetTags } from '../src/marketing/layout.js'
import { renderPricingBody, renderPricingHead } from '../src/marketing/pricingRender.js'
import {
  renderLandingBody,
  renderLandingHead,
  renderNotFoundBody,
  renderNotFoundDocument,
  renderNotFoundHead,
} from '../src/marketing/render.js'
import { renderTryBody, renderTryHead } from '../src/marketing/tryRender.js'
import { HELP_ARTICLE_SLUGS } from '../src/pages/Help/slugs.js'

const EXACT_APP_ROUTES = new Set([
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/account-disabled',
  '/dashboard',
  '/email',
  '/ecommerce',
  '/image-workstation',
  '/toolbox',
  '/canvas',
  '/assets',
])

const PREFIX_APP_ROUTES = [
  '/auth/',
  '/ecommerce/',
  '/image-workstation/',
  '/toolbox/',
  '/canvas/',
]

function isFeatureSlugValue(slug: string): slug is (typeof FEATURE_SLUGS)[number] {
  return (FEATURE_SLUGS as readonly string[]).includes(slug)
}

function rewriteDevUrl(rawUrl: string): string | undefined {
  const [pathname, search = ''] = rawUrl.split('?')
  const qs = search ? `?${search}` : ''
  if (pathname === '/en' || pathname === '/en/') return `/en/index.html${qs}`
  if (pathname === '/pricing' || pathname === '/pricing/') return `/pricing/index.html${qs}`
  if (pathname === '/en/pricing' || pathname === '/en/pricing/') return `/en/pricing/index.html${qs}`
  if (pathname === '/try' || pathname === '/try/') return `/try/index.html${qs}`
  if (pathname === '/en/try' || pathname === '/en/try/') return `/en/try/index.html${qs}`
  if (pathname === '/about') return `/about.html${qs}`
  if (pathname === '/privacy') return `/privacy.html${qs}`
  if (pathname === '/local-export' || pathname === '/local-export/') return `/local-export.html${qs}`
  if (EXACT_APP_ROUTES.has(pathname) || PREFIX_APP_ROUTES.some(prefix => pathname.startsWith(prefix))) {
    return `/app.html${qs}`
  }
  return undefined
}

function extractAssetTagsFromBuiltHtml(html: string): RenderAssetTags {
  const headMatches = [
    ...(html.match(/<link[^>]+rel="stylesheet"[^>]*>/g) ?? []),
    ...(html.match(/<link[^>]+rel="modulepreload"[^>]*>/g) ?? []),
  ]
  const scriptMatches = html.match(/<script[^>]+type="module"[^>]+src="[^"]+"[^>]*><\/script>/g) ?? []
  return {
    headTags: [...new Set(headMatches)].join('\n    '),
    bodyEndTags: [...new Set(scriptMatches)].join('\n    '),
  }
}

function resolvePreviewHtmlPath(distDir: string, pathname: string): string | undefined {
  const staticExact = new Map<string, string>([
    ['/', 'index.html'],
    ['/en', 'en/index.html'],
    ['/en/', 'en/index.html'],
    ['/pricing', 'pricing/index.html'],
    ['/pricing/', 'pricing/index.html'],
    ['/en/pricing', 'en/pricing/index.html'],
    ['/en/pricing/', 'en/pricing/index.html'],
    ['/try', 'try/index.html'],
    ['/try/', 'try/index.html'],
    ['/en/try', 'en/try/index.html'],
    ['/en/try/', 'en/try/index.html'],
    ['/features', 'features/index.html'],
    ['/features/', 'features/index.html'],
    ['/en/features', 'en/features/index.html'],
    ['/en/features/', 'en/features/index.html'],
    ['/help', 'help/index.html'],
    ['/help/', 'help/index.html'],
    ['/en/help', 'en/help/index.html'],
    ['/en/help/', 'en/help/index.html'],
    ['/about', 'about.html'],
    ['/privacy', 'privacy.html'],
    ['/local-export', 'local-export.html'],
    ['/local-export/', 'local-export.html'],
  ])
  for (const slug of FEATURE_SLUGS) {
    staticExact.set(`/features/${slug}`, `features/${slug}/index.html`)
    staticExact.set(`/features/${slug}/`, `features/${slug}/index.html`)
    staticExact.set(`/en/features/${slug}`, `en/features/${slug}/index.html`)
    staticExact.set(`/en/features/${slug}/`, `en/features/${slug}/index.html`)
  }
  for (const slug of HELP_ARTICLE_SLUGS) {
    staticExact.set(`/help/${slug}`, `help/${slug}/index.html`)
    staticExact.set(`/help/${slug}/`, `help/${slug}/index.html`)
    staticExact.set(`/en/help/${slug}`, `en/help/${slug}/index.html`)
    staticExact.set(`/en/help/${slug}/`, `en/help/${slug}/index.html`)
  }
  const exactRel = staticExact.get(pathname)
  if (exactRel) return path.join(distDir, exactRel)
  if (EXACT_APP_ROUTES.has(pathname) || PREFIX_APP_ROUTES.some(prefix => pathname.startsWith(prefix))) {
    return path.join(distDir, 'app.html')
  }
  return undefined
}

export function marketingPrerenderPlugin(): Plugin {
  return {
    name: 'pixel-marketing-prerender',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (html.includes('<!-- MARKETING_HEAD:zh-CN -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:zh-CN -->', renderLandingHead('zh-CN'))
            .replace('<!-- MARKETING_BODY:zh-CN -->', renderLandingBody('zh-CN'))
        }
        if (html.includes('<!-- MARKETING_HEAD:en -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:en -->', renderLandingHead('en'))
            .replace('<!-- MARKETING_BODY:en -->', renderLandingBody('en'))
        }
        if (html.includes('<!-- MARKETING_HEAD:pricing:zh-CN -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:pricing:zh-CN -->', renderPricingHead('zh-CN'))
            .replace('<!-- MARKETING_BODY:pricing:zh-CN -->', renderPricingBody('zh-CN'))
        }
        if (html.includes('<!-- MARKETING_HEAD:pricing:en -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:pricing:en -->', renderPricingHead('en'))
            .replace('<!-- MARKETING_BODY:pricing:en -->', renderPricingBody('en'))
        }
        if (html.includes('<!-- MARKETING_HEAD:try:zh-CN -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:try:zh-CN -->', renderTryHead('zh-CN'))
            .replace('<!-- MARKETING_BODY:try:zh-CN -->', renderTryBody('zh-CN'))
        }
        if (html.includes('<!-- MARKETING_HEAD:try:en -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:try:en -->', renderTryHead('en'))
            .replace('<!-- MARKETING_BODY:try:en -->', renderTryBody('en'))
        }
        if (html.includes('<!-- MARKETING_HEAD:404 -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:404 -->', renderNotFoundHead())
            .replace('<!-- MARKETING_BODY:404 -->', renderNotFoundBody())
        }
        return html
      },
    },
    writeBundle(outputOptions) {
      const outDir = outputOptions.dir ?? path.resolve(process.cwd(), 'dist')
      const indexHtmlPath = path.join(outDir, 'index.html')
      if (!fs.existsSync(indexHtmlPath)) {
        throw new Error('Expected built dist/index.html to extract marketing asset tags')
      }
      const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8')
      const assetTags = extractAssetTagsFromBuiltHtml(indexHtml)
      if (!assetTags.headTags || !assetTags.bodyEndTags) {
        throw new Error('Could not extract hashed CSS/JS tags from built index.html')
      }

      const docs = loadHelpDocs()
      for (const locale of ['zh-CN', 'en'] as const) {
        const helpPrefix = locale === 'zh-CN' ? 'help' : path.join('en', 'help')
        const catalog = docs[locale]

        const helpOutDir = path.join(outDir, helpPrefix)
        fs.mkdirSync(helpOutDir, { recursive: true })
        fs.writeFileSync(
          path.join(helpOutDir, 'index.html'),
          renderHelpIndexDocument(locale, catalog, assetTags),
          'utf8',
        )

        for (const article of catalog.articles) {
          const articleOutDir = path.join(helpOutDir, article.slug)
          fs.mkdirSync(articleOutDir, { recursive: true })
          fs.writeFileSync(
            path.join(articleOutDir, 'index.html'),
            renderHelpArticleDocument(locale, catalog, article, assetTags),
            'utf8',
          )
        }

        const featuresPrefix = locale === 'zh-CN' ? 'features' : path.join('en', 'features')
        const featuresOutDir = path.join(outDir, featuresPrefix)
        fs.mkdirSync(featuresOutDir, { recursive: true })
        fs.writeFileSync(
          path.join(featuresOutDir, 'index.html'),
          renderFeaturesIndexDocument(locale, assetTags),
          'utf8',
        )

        for (const slug of FEATURE_SLUGS) {
          const slugOutDir = path.join(featuresOutDir, slug)
          fs.mkdirSync(slugOutDir, { recursive: true })
          fs.writeFileSync(
            path.join(slugOutDir, 'index.html'),
            renderFeatureDetailDocument(locale, slug, assetTags),
            'utf8',
          )
        }
      }
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || req.method !== 'GET') {
          next()
          return
        }
        const [pathname] = req.url.split('?')
        const cleanPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname

        // 1. Dev dynamic rendering for /help, /en/help, /help/:slug, /en/help/:slug
        if (cleanPath === '/help' || cleanPath === '/en/help' || cleanPath.startsWith('/help/') || cleanPath.startsWith('/en/help/')) {
          const devTags: RenderAssetTags = {
            headTags: '<link rel="stylesheet" href="/src/marketing/styles.css" />',
            bodyEndTags: '<script type="module" src="/src/marketing/main.ts"></script>',
          }
          const isEn = cleanPath === '/en/help' || cleanPath.startsWith('/en/help/')
          const locale = isEn ? 'en' : 'zh-CN'
          const docs = loadHelpDocs()
          const catalog = docs[locale]

          if (cleanPath === '/help' || cleanPath === '/en/help') {
            const rawHtml = renderHelpIndexDocument(locale, catalog, devTags)
            const html = await server.transformIndexHtml(req.url, rawHtml)
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
            return
          }

          const slug = cleanPath.replace(/^\/(?:en\/)?help\//, '')
          if (isHelpSlug(slug)) {
            const article = catalog.articles.find(a => a.slug === slug)!
            const rawHtml = renderHelpArticleDocument(locale, catalog, article, devTags)
            const html = await server.transformIndexHtml(req.url, rawHtml)
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
            return
          }

          const notFoundRaw = renderNotFoundDocument({ headTags: devTags.headTags })
          const html = await server.transformIndexHtml(req.url, notFoundRaw)
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(html)
          return
        }

        // 2. Dev dynamic rendering for /features, /en/features, /features/:slug, /en/features/:slug
        if (cleanPath === '/features' || cleanPath === '/en/features' || cleanPath.startsWith('/features/') || cleanPath.startsWith('/en/features/')) {
          const devTags: RenderAssetTags = {
            headTags: '<link rel="stylesheet" href="/src/marketing/styles.css" />',
            bodyEndTags: '<script type="module" src="/src/marketing/main.ts"></script>',
          }
          const isEn = cleanPath === '/en/features' || cleanPath.startsWith('/en/features/')
          const locale = isEn ? 'en' : 'zh-CN'

          if (cleanPath === '/features' || cleanPath === '/en/features') {
            const rawHtml = renderFeaturesIndexDocument(locale, devTags)
            const html = await server.transformIndexHtml(req.url, rawHtml)
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
            return
          }

          const slug = cleanPath.replace(/^\/(?:en\/)?features\//, '')
          if (isFeatureSlugValue(slug)) {
            const rawHtml = renderFeatureDetailDocument(locale, slug, devTags)
            const html = await server.transformIndexHtml(req.url, rawHtml)
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(html)
            return
          }

          const notFoundRaw = renderNotFoundDocument({ headTags: devTags.headTags })
          const html = await server.transformIndexHtml(req.url, notFoundRaw)
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(html)
          return
        }

        const rewritten = rewriteDevUrl(req.url)
        if (rewritten) req.url = rewritten
        next()
      })
    },
    configurePreviewServer(server) {
      const distDir = path.resolve(process.cwd(), 'dist')
      server.middlewares.use((req, res, next) => {
        if (!req.url || req.method !== 'GET') {
          next()
          return
        }
        const [pathname] = req.url.split('?')
        const htmlPath = resolvePreviewHtmlPath(distDir, pathname)
        if (htmlPath && fs.existsSync(htmlPath)) {
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(fs.readFileSync(htmlPath))
          return
        }

        // Let static files in dist/ (assets, brand, robots.txt, sitemap.xml, etc.) pass through
        const candidateFile = path.join(distDir, pathname.replace(/^\/+/, ''))
        if (pathname !== '/' && fs.existsSync(candidateFile) && fs.statSync(candidateFile).isFile()) {
          next()
          return
        }

        const notFoundPath = path.join(distDir, '404.html')
        if (fs.existsSync(notFoundPath)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(fs.readFileSync(notFoundPath))
          return
        }
        next()
      })
    },
  }
}
