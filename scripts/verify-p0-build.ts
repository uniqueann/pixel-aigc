import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { HELP_ARTICLE_SLUGS } from '../src/pages/Help/slugs.js'

const DIST_DIR = path.resolve(process.cwd(), 'dist')
const MAX_MARKETING_JS_GZIP_BYTES = 50 * 1024 // 50 KB
const MAX_OG_IMAGE_BYTES = 150 * 1024 // 150 KB
const MAX_SHOWCASE_WEBP_BYTES = 120 * 1024 // 120 KB
const CANONICAL_ORIGIN = 'https://aigc.pixelsai.app'
const GOOGLE_SITE_VERIFICATION = 'XI55njDX2gu9wrLq5PrFZczEwzv1jG_eaftykFcm1Zs'

interface PublicPageSpec {
  relPath: string
  canonical: string
  locale: 'zh-CN' | 'en'
  pairedZh?: string
  pairedEn?: string
  pairedDefault?: string
  expectedOgImage: string
}

interface VercelConfig {
  redirects?: Array<{ source: string; destination: string }>
  rewrites?: Array<{ source: string; destination: string }>
}

function readDist(relPath: string): string {
  const fullPath = path.join(DIST_DIR, relPath)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing expected build artifact: dist/${relPath}`)
  }
  return fs.readFileSync(fullPath, 'utf8')
}

function assertExists(relPath: string): void {
  const fullPath = path.join(DIST_DIR, relPath)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing expected build artifact: dist/${relPath}`)
  }
}

function measureFile(relPath: string): { raw: number; gzip: number } {
  const buf = fs.readFileSync(path.join(DIST_DIR, relPath))
  return {
    raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
  }
}

function readPngDimensions(relPath: string): { width: number; height: number } {
  const buf = fs.readFileSync(path.join(DIST_DIR, relPath))
  // PNG signature (8B) + IHDR length (4B) + "IHDR" (4B) + width (4B BE) + height (4B BE)
  if (buf.length < 24 || buf.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error(`dist/${relPath} is not a valid PNG file`)
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  }
}

function extractAssetRefs(html: string, tagPattern: RegExp): string[] {
  const refs: string[] = []
  for (const match of html.matchAll(tagPattern)) {
    const ref = match[1]
    if (ref && ref.startsWith('/')) refs.push(ref.slice(1))
  }
  return [...new Set(refs)]
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KB (${bytes} B)`
}

function compileVercelSource(source: string): RegExp {
  if (source.includes('(?')) return new RegExp(`^${source}$`)
  const regexStr = source.replace(/:[^/]+\*/g, '.*').replace(/:[^/]+/g, '[^/]+')
  return new RegExp(`^${regexStr}$`)
}

function buildPublicPagesList(): PublicPageSpec[] {
  const pages: PublicPageSpec[] = [
    {
      relPath: 'index.html',
      canonical: `${CANONICAL_ORIGIN}/`,
      locale: 'zh-CN',
      pairedZh: `${CANONICAL_ORIGIN}/`,
      pairedEn: `${CANONICAL_ORIGIN}/en`,
      pairedDefault: `${CANONICAL_ORIGIN}/`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
    },
    {
      relPath: 'en/index.html',
      canonical: `${CANONICAL_ORIGIN}/en`,
      locale: 'en',
      pairedZh: `${CANONICAL_ORIGIN}/`,
      pairedEn: `${CANONICAL_ORIGIN}/en`,
      pairedDefault: `${CANONICAL_ORIGIN}/`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-en.png`,
    },
    {
      relPath: 'pricing/index.html',
      canonical: `${CANONICAL_ORIGIN}/pricing`,
      locale: 'zh-CN',
      pairedZh: `${CANONICAL_ORIGIN}/pricing`,
      pairedEn: `${CANONICAL_ORIGIN}/en/pricing`,
      pairedDefault: `${CANONICAL_ORIGIN}/pricing`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
    },
    {
      relPath: 'en/pricing/index.html',
      canonical: `${CANONICAL_ORIGIN}/en/pricing`,
      locale: 'en',
      pairedZh: `${CANONICAL_ORIGIN}/pricing`,
      pairedEn: `${CANONICAL_ORIGIN}/en/pricing`,
      pairedDefault: `${CANONICAL_ORIGIN}/pricing`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-en.png`,
    },
    {
      relPath: 'help/index.html',
      canonical: `${CANONICAL_ORIGIN}/help`,
      locale: 'zh-CN',
      pairedZh: `${CANONICAL_ORIGIN}/help`,
      pairedEn: `${CANONICAL_ORIGIN}/en/help`,
      pairedDefault: `${CANONICAL_ORIGIN}/help`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
    },
    {
      relPath: 'en/help/index.html',
      canonical: `${CANONICAL_ORIGIN}/en/help`,
      locale: 'en',
      pairedZh: `${CANONICAL_ORIGIN}/help`,
      pairedEn: `${CANONICAL_ORIGIN}/en/help`,
      pairedDefault: `${CANONICAL_ORIGIN}/help`,
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-en.png`,
    },
    {
      relPath: 'about.html',
      canonical: `${CANONICAL_ORIGIN}/about`,
      locale: 'zh-CN',
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
    },
    {
      relPath: 'privacy.html',
      canonical: `${CANONICAL_ORIGIN}/privacy`,
      locale: 'zh-CN',
      expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
    },
  ]

  for (const slug of HELP_ARTICLE_SLUGS) {
    const zhUrl = `${CANONICAL_ORIGIN}/help/${slug}`
    const enUrl = `${CANONICAL_ORIGIN}/en/help/${slug}`
    pages.push(
      {
        relPath: `help/${slug}/index.html`,
        canonical: zhUrl,
        locale: 'zh-CN',
        pairedZh: zhUrl,
        pairedEn: enUrl,
        pairedDefault: zhUrl,
        expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-zh.png`,
      },
      {
        relPath: `en/help/${slug}/index.html`,
        canonical: enUrl,
        locale: 'en',
        pairedZh: zhUrl,
        pairedEn: enUrl,
        pairedDefault: zhUrl,
        expectedOgImage: `${CANONICAL_ORIGIN}/brand/og-en.png`,
      },
    )
  }

  return pages
}

function resolveInternalRoute(
  rawHref: string,
  rewriteRegexes: RegExp[],
): boolean {
  const pathname = rawHref.split('#')[0].split('?')[0]
  if (!pathname || pathname === '/') return fs.existsSync(path.join(DIST_DIR, 'index.html'))
  const clean = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  const directCandidates = [
    path.join(DIST_DIR, clean.slice(1)),
    path.join(DIST_DIR, `${clean.slice(1)}.html`),
    path.join(DIST_DIR, clean.slice(1), 'index.html'),
  ]
  if (directCandidates.some(p => fs.existsSync(p) && fs.statSync(p).isFile())) return true
  return rewriteRegexes.some(re => re.test(pathname))
}

function main() {
  const publicPages = buildPublicPagesList()
  const showcaseFiles = [
    'brand/showcase/studio-before.webp',
    'brand/showcase/studio-after.webp',
    'brand/showcase/cutout-before.webp',
    'brand/showcase/cutout-after.webp',
    'brand/showcase/suite-main.webp',
    'brand/showcase/suite-scene.webp',
    'brand/showcase/suite-detail.webp',
  ]
  const ogFiles = ['brand/og-zh.png', 'brand/og-en.png']

  const requiredFiles = [
    ...publicPages.map(p => p.relPath),
    ...ogFiles,
    ...showcaseFiles,
    '404.html',
    'local-export.html',
    'app.html',
    'robots.txt',
    'sitemap.xml',
  ]
  requiredFiles.forEach(assertExists)

  // 1. OG images (strict 1200x630 & < 150 KB) + Showcase WebPs (< 120 KB)
  for (const ogFile of ogFiles) {
    const dims = readPngDimensions(ogFile)
    if (dims.width !== 1200 || dims.height !== 630) {
      throw new Error(`dist/${ogFile} dimensions must be 1200x630, got ${dims.width}x${dims.height}`)
    }
    const { raw } = measureFile(ogFile)
    if (raw >= MAX_OG_IMAGE_BYTES) {
      throw new Error(`dist/${ogFile} exceeds 150 KB limit: ${formatKb(raw)}`)
    }
  }
  for (const webpFile of showcaseFiles) {
    const { raw } = measureFile(webpFile)
    if (raw >= MAX_SHOWCASE_WEBP_BYTES) {
      throw new Error(`dist/${webpFile} exceeds 120 KB limit: ${formatKb(raw)}`)
    }
  }

  // 2. Vercel routing compliance
  const vercel = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as VercelConfig
  const rewrites = vercel.rewrites ?? []
  const redirects = vercel.redirects ?? []
  if (rewrites.some(r => (r.source === '/help' || r.source === '/help/:path*') && r.destination === '/app.html')) {
    throw new Error('vercel.json still rewrites /help to /app.html')
  }
  for (const r of redirects) {
    const redirectRe = compileVercelSource(r.source)
    for (const keptPath of [
      '/reset-password',
      '/local-export',
      '/assets/app-test.js',
      '/brand/og-zh.png',
      '/favicon.ico',
      '/manifest.webmanifest',
    ]) {
      if (redirectRe.test(keptPath)) {
        throw new Error(`vercel.json redirect should exempt ${keptPath}`)
      }
    }
  }
  const rewriteRegexes = rewrites.map(r => compileVercelSource(r.source))

  // 3. SEO, JSON-LD, compliance & dead-link check across ALL 28 public HTML files
  const allMarketingJsRefs = new Set<string>()
  for (const page of publicPages) {
    const html = readDist(page.relPath)
    if (!html.includes(`name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}"`)) {
      throw new Error(`dist/${page.relPath}: missing google-site-verification meta`)
    }
    if (!html.includes(`rel="canonical" href="${page.canonical}"`)) {
      throw new Error(`dist/${page.relPath}: missing canonical ${page.canonical}`)
    }
    if (!html.includes(`property="og:image" content="${page.expectedOgImage}"`)) {
      throw new Error(`dist/${page.relPath}: missing og:image ${page.expectedOgImage}`)
    }
    if (!html.includes('property="og:image:width" content="1200"') || !html.includes('property="og:image:height" content="630"')) {
      throw new Error(`dist/${page.relPath}: missing 1200x630 og:image dimensions`)
    }
    if (!html.includes('name="twitter:card" content="summary_large_image"')) {
      throw new Error(`dist/${page.relPath}: missing twitter:card summary_large_image`)
    }
    if (page.pairedZh && page.pairedEn) {
      if (!html.includes(`rel="alternate" hreflang="zh-CN" href="${page.pairedZh}"`)) {
        throw new Error(`dist/${page.relPath}: missing hreflang zh-CN -> ${page.pairedZh}`)
      }
      if (!html.includes(`rel="alternate" hreflang="en" href="${page.pairedEn}"`)) {
        throw new Error(`dist/${page.relPath}: missing hreflang en -> ${page.pairedEn}`)
      }
      if (!html.includes(`rel="alternate" hreflang="x-default" href="${page.pairedDefault ?? page.pairedZh}"`)) {
        throw new Error(`dist/${page.relPath}: missing hreflang x-default`)
      }
    }

    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    if (ldMatches.length === 0) {
      throw new Error(`dist/${page.relPath}: missing JSON-LD script block`)
    }
    for (const m of ldMatches) {
      JSON.parse(m[1])
    }

    for (const forbidden of [
      '$2.99',
      '$6.99',
      '$19.99',
      'NotoSansSC.woff2',
      'NotoSans.woff2',
      'aigc.contentup.cc',
      '视频生成即将上线',
    ]) {
      if (html.includes(forbidden)) {
        throw new Error(`dist/${page.relPath}: contains forbidden/outdated content "${forbidden}"`)
      }
    }

    for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const ref = match[1]
      if (!resolveInternalRoute(ref, rewriteRegexes)) {
        throw new Error(`dist/${page.relPath}: dead internal link/asset "${ref}"`)
      }
    }

    if (page.relPath !== 'about.html' && page.relPath !== 'privacy.html') {
      for (const jsRef of [
        ...extractAssetRefs(html, /<script[^>]+src="([^"]+\.js)"/g),
        ...extractAssetRefs(html, /<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g),
      ]) {
        allMarketingJsRefs.add(jsRef)
      }
    }
  }

  // 4. 404 & local-export checks
  const notFoundHtml = readDist('404.html')
  const localExportHtml = readDist('local-export.html')
  const appHtml = readDist('app.html')

  if (!notFoundHtml.includes('name="robots" content="noindex, nofollow"')) {
    throw new Error('dist/404.html: missing noindex meta')
  }
  if (!localExportHtml.includes('name="robots" content="noindex, nofollow"')) {
    throw new Error('dist/local-export.html: missing noindex meta')
  }
  for (const forbiddenFont of ['NotoSansSC.woff2', 'NotoSans.woff2']) {
    if (localExportHtml.includes(forbiddenFont)) {
      throw new Error(`dist/local-export.html: contains forbidden font "${forbiddenFont}"`)
    }
  }
  const localExportJsRefs = [...new Set([
    ...extractAssetRefs(localExportHtml, /<script[^>]+src="([^"]+\.js)"/g),
    ...extractAssetRefs(localExportHtml, /<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g),
  ])]
  if (localExportJsRefs.length === 0) {
    throw new Error('dist/local-export.html did not reference any bundled JS file')
  }
  for (const ref of localExportJsRefs) {
    const content = readDist(ref)
    for (const bannedMarker of ['ActiveSelection', 'fabric', 'antd', 'papaparse', 'createClient']) {
      if (content.includes(bannedMarker)) {
        throw new Error(`Local export JS (${ref}) unexpectedly contains "${bannedMarker}"`)
      }
    }
  }

  // 5. Marketing entry JS / CSS purity & < 50 KB gzip budget
  const marketingJsRefs = [...allMarketingJsRefs]
  if (marketingJsRefs.length === 0) {
    throw new Error('Marketing HTML pages did not reference any bundled JS file')
  }

  let marketingJsRaw = 0
  let marketingJsGzip = 0
  for (const ref of marketingJsRefs) {
    const content = readDist(ref)
    for (const bannedMarker of ['ActiveSelection', 'fabric', 'antd', 'papaparse', 'createClient', 'ZodError']) {
      if (content.includes(bannedMarker)) {
        throw new Error(`Marketing JS (${ref}) unexpectedly contains "${bannedMarker}"`)
      }
    }
    const { raw, gzip } = measureFile(ref)
    marketingJsRaw += raw
    marketingJsGzip += gzip
  }
  if (marketingJsGzip >= MAX_MARKETING_JS_GZIP_BYTES) {
    throw new Error(`Marketing entry JS exceeds 50 KB gzip limit: ${formatKb(marketingJsGzip)}`)
  }

  const zhHtml = readDist('index.html')
  const marketingCssRefs = extractAssetRefs(zhHtml, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)
  let marketingCssRaw = 0
  let marketingCssGzip = 0
  for (const ref of marketingCssRefs) {
    const { raw, gzip } = measureFile(ref)
    marketingCssRaw += raw
    marketingCssGzip += gzip
  }

  // 6. Workbench app.html entry chunk purity
  const appEntryJsRefs = extractAssetRefs(appHtml, /<script[^>]+type="module"[^>]+src="([^"]+\.js)"/g)
  if (appEntryJsRefs.length === 0) {
    throw new Error('dist/app.html did not reference any module entry script')
  }

  let appEntryJsRaw = 0
  let appEntryJsGzip = 0
  for (const ref of appEntryJsRefs) {
    const content = readDist(ref)
    if (content.includes('ActiveSelection')) {
      throw new Error(`Workbench entry chunk (${ref}) still bundles fabric (ActiveSelection)!`)
    }
    for (const helpSnippet of ['第五步：合规预检与成品导出', '新账号注册自动赠送 **30 积分**']) {
      if (content.includes(helpSnippet)) {
        throw new Error(`Workbench entry chunk (${ref}) still bundles raw help markdown ("${helpSnippet}")!`)
      }
    }
    const { raw, gzip } = measureFile(ref)
    appEntryJsRaw += raw
    appEntryJsGzip += gzip
  }

  const appCssRefs = extractAssetRefs(appHtml, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)
  let appCssRaw = 0
  let appCssGzip = 0
  for (const ref of appCssRefs) {
    const { raw, gzip } = measureFile(ref)
    appCssRaw += raw
    appCssGzip += gzip
  }

  const distAssets = fs.readdirSync(path.join(DIST_DIR, 'assets'))
  if (!distAssets.some(file => /^vendor-fabric-.*\.js$/.test(file))) {
    throw new Error('Expected separate vendor-fabric-*.js chunk in dist/assets')
  }

  console.log('\nP1 Build Verification Summary:')
  console.log(`  Public HTML pages:   ${publicPages.length} verified`)
  console.log(`  dist/index.html:     ${formatKb(measureFile('index.html').raw)} | gzip: ${formatKb(measureFile('index.html').gzip)}`)
  console.log(`  dist/en/index.html:  ${formatKb(measureFile('en/index.html').raw)} | gzip: ${formatKb(measureFile('en/index.html').gzip)}`)
  console.log(`  dist/pricing/index:  ${formatKb(measureFile('pricing/index.html').raw)} | gzip: ${formatKb(measureFile('pricing/index.html').gzip)}`)
  console.log(`  dist/en/pricing/idx: ${formatKb(measureFile('en/pricing/index.html').raw)} | gzip: ${formatKb(measureFile('en/pricing/index.html').gzip)}`)
  console.log(`  dist/help/index:     ${formatKb(measureFile('help/index.html').raw)} | gzip: ${formatKb(measureFile('help/index.html').gzip)}`)
  console.log(`  dist/en/help/index:  ${formatKb(measureFile('en/help/index.html').raw)} | gzip: ${formatKb(measureFile('en/help/index.html').gzip)}`)
  console.log(`  dist/404.html:       ${formatKb(measureFile('404.html').raw)} | gzip: ${formatKb(measureFile('404.html').gzip)}`)
  console.log(`  dist/app.html:       ${formatKb(measureFile('app.html').raw)} | gzip: ${formatKb(measureFile('app.html').gzip)}`)
  console.log(`  Marketing JS:        ${formatKb(marketingJsRaw)} | gzip: ${formatKb(marketingJsGzip)} (${marketingJsRefs.join(', ')})`)
  console.log(`  Marketing CSS:       ${formatKb(marketingCssRaw)} | gzip: ${formatKb(marketingCssGzip)} (${marketingCssRefs.join(', ')})`)
  console.log(`  App Entry JS:        ${formatKb(appEntryJsRaw)} | gzip: ${formatKb(appEntryJsGzip)} (${appEntryJsRefs.join(', ')})`)
  console.log(`  App Entry CSS:       ${formatKb(appCssRaw)} | gzip: ${formatKb(appCssGzip)} (${appCssRefs.join(', ')})`)
  console.log(`  OG zh / en:          ${formatKb(measureFile('brand/og-zh.png').raw)} / ${formatKb(measureFile('brand/og-en.png').raw)}`)
  console.log('  Vendor chunks:       ' + distAssets.filter(f => f.startsWith('vendor-') && f.endsWith('.js')).sort().join(', '))
  console.log('All P1 build artifact assertions passed.')
}

main()
