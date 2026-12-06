import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const DIST_DIR = path.resolve(process.cwd(), 'dist')
const MAX_MARKETING_JS_GZIP_BYTES = 50 * 1024 // 50 KB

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

function main() {
  const requiredFiles = [
    'index.html',
    'en/index.html',
    '404.html',
    'local-export.html',
    'app.html',
    'robots.txt',
    'sitemap.xml',
    'about.html',
    'privacy.html',
  ]
  requiredFiles.forEach(assertExists)

  const zhHtml = readDist('index.html')
  const enHtml = readDist('en/index.html')
  const notFoundHtml = readDist('404.html')
  const localExportHtml = readDist('local-export.html')
  const appHtml = readDist('app.html')

  // 1. SEO & 内容合规校验
  for (const [name, html, canonical] of [
    ['dist/index.html', zhHtml, 'https://aigc.pixelsai.app/'],
    ['dist/en/index.html', enHtml, 'https://aigc.pixelsai.app/en'],
  ] as const) {
    if (!html.includes('name="google-site-verification" content="XI55njDX2gu9wrLq5PrFZczEwzv1jG_eaftykFcm1Zs"')) {
      throw new Error(`${name}: missing google-site-verification meta`)
    }
    if (!html.includes(`rel="canonical" href="${canonical}"`)) {
      throw new Error(`${name}: missing canonical ${canonical}`)
    }
    if (!html.includes('application/ld+json')) {
      throw new Error(`${name}: missing JSON-LD`)
    }
    for (const forbidden of ['$2.99', '$6.99', '$19.99', 'NotoSansSC.woff2', 'NotoSans.woff2']) {
      if (html.includes(forbidden)) {
        throw new Error(`${name}: contains forbidden content "${forbidden}"`)
      }
    }
  }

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

  // 2. 营销入口 JS / CSS 体积与纯净度校验
  const marketingJsRefs = [...new Set([
    ...extractAssetRefs(zhHtml, /<script[^>]+src="([^"]+\.js)"/g),
    ...extractAssetRefs(zhHtml, /<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g),
    ...extractAssetRefs(enHtml, /<script[^>]+src="([^"]+\.js)"/g),
    ...extractAssetRefs(enHtml, /<link[^>]+rel="modulepreload"[^>]+href="([^"]+\.js)"/g),
  ])]
  if (marketingJsRefs.length === 0) {
    throw new Error('Marketing HTML did not reference any bundled JS file')
  }

  let marketingJsRaw = 0
  let marketingJsGzip = 0
  for (const ref of marketingJsRefs) {
    const content = readDist(ref)
    for (const bannedMarker of ['ActiveSelection', 'fabric', 'antd', 'papaparse', 'createClient']) {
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

  const marketingCssRefs = extractAssetRefs(zhHtml, /<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)
  let marketingCssRaw = 0
  let marketingCssGzip = 0
  for (const ref of marketingCssRefs) {
    const { raw, gzip } = measureFile(ref)
    marketingCssRaw += raw
    marketingCssGzip += gzip
  }

  // 3. 工作台 app.html 入口拆包校验（不含 fabric ActiveSelection 与帮助文档全文）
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

  console.log('\nP0 Build Verification Summary:')
  console.log(`  dist/index.html:     ${formatKb(measureFile('index.html').raw)} | gzip: ${formatKb(measureFile('index.html').gzip)}`)
  console.log(`  dist/en/index.html:  ${formatKb(measureFile('en/index.html').raw)} | gzip: ${formatKb(measureFile('en/index.html').gzip)}`)
  console.log(`  dist/404.html:       ${formatKb(measureFile('404.html').raw)} | gzip: ${formatKb(measureFile('404.html').gzip)}`)
  console.log(`  dist/app.html:       ${formatKb(measureFile('app.html').raw)} | gzip: ${formatKb(measureFile('app.html').gzip)}`)
  console.log(`  Marketing JS:        ${formatKb(marketingJsRaw)} | gzip: ${formatKb(marketingJsGzip)} (${marketingJsRefs.join(', ')})`)
  console.log(`  Marketing CSS:       ${formatKb(marketingCssRaw)} | gzip: ${formatKb(marketingCssGzip)} (${marketingCssRefs.join(', ')})`)
  console.log(`  App Entry JS:        ${formatKb(appEntryJsRaw)} | gzip: ${formatKb(appEntryJsGzip)} (${appEntryJsRefs.join(', ')})`)
  console.log(`  App Entry CSS:       ${formatKb(appCssRaw)} | gzip: ${formatKb(appCssGzip)} (${appCssRefs.join(', ')})`)
  console.log('  Vendor chunks:       ' + distAssets.filter(f => f.startsWith('vendor-') && f.endsWith('.js')).sort().join(', '))
  console.log('All P0 build artifact assertions passed.')
}

main()
