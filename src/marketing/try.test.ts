import { describe, expect, it } from 'vitest'
import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS } from '../../shared/billing'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, OG_IMAGE_URLS } from './copy'
import {
  buildTryExportFilename,
  clampWatermarkOptions,
  computeAspectRatioGeometry,
  computeWatermarkStamps,
  TRY_ASPECT_PRESETS,
  TRY_MAX_FILE_BYTES,
  validateLocalImageFile,
} from './tryCore'
import { renderTryDocument } from './tryRender'

function extractJsonLdGraph(html: string): Array<Record<string, unknown>> {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Missing JSON-LD block')
  const parsed = JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> }
  return parsed['@graph']
}

describe('P2 纯本地试玩工具几何与水印核心计算 (tryCore)', () => {
  it('校验本地图片文件格式（JPG/PNG/WebP）与 20 MB 上限', () => {
    expect(validateLocalImageFile({ type: 'image/jpeg', size: 1024 })).toEqual({ ok: true })
    expect(validateLocalImageFile({ type: 'image/png', size: TRY_MAX_FILE_BYTES })).toEqual({ ok: true })
    expect(validateLocalImageFile({ type: 'image/webp', size: 500_000 })).toEqual({ ok: true })
    expect(validateLocalImageFile({ type: 'image/gif', size: 1024 })).toEqual({ ok: false, reason: 'type' })
    expect(validateLocalImageFile({ type: 'image/png', size: 0 })).toEqual({ ok: false, reason: 'size' })
    expect(validateLocalImageFile({ type: 'image/png', size: TRY_MAX_FILE_BYTES + 1 })).toEqual({ ok: false, reason: 'size' })
  })

  it('水印参数收敛与三种布局坐标计算正确', () => {
    const clamped = clampWatermarkOptions({
      text: '   ',
      layout: 'center',
      opacity: 3,
      angle: -180,
      fontSize: 4,
      color: 'not-hex',
    })
    expect(clamped).toEqual({
      text: 'PixelsAI Sample',
      layout: 'center',
      opacity: 1,
      angle: -90,
      fontSize: 12,
      color: '#ffffff',
    })

    const centerStamps = computeWatermarkStamps(800, 600, 'center', 28)
    expect(centerStamps).toEqual([{ x: 400, y: 300, textAlign: 'center', textBaseline: 'middle' }])

    const brFlat = computeWatermarkStamps(800, 600, 'bottom-right', 28, 12, 0, 200)
    expect(brFlat).toHaveLength(1)
    expect(brFlat[0]).toEqual({ x: 676, y: 559, textAlign: 'center', textBaseline: 'middle' })

    // Rotated -28deg: rotated half-bounds keep full text inside 24px margin on 800x600 canvas
    const brRotated = computeWatermarkStamps(800, 600, 'bottom-right', 30, 16, -28, 280)
    expect(brRotated).toHaveLength(1)
    const rad = (28 * Math.PI) / 180
    const halfW = (280 * Math.cos(rad) + 37.5 * Math.sin(rad)) / 2
    const halfH = (280 * Math.sin(rad) + 37.5 * Math.cos(rad)) / 2
    expect(brRotated[0].x + halfW).toBeLessThanOrEqual(800 - 24 + 1)
    expect(brRotated[0].y + halfH).toBeLessThanOrEqual(600 - 24 + 1)

    const tileStamps = computeWatermarkStamps(800, 600, 'tile', 28, 12)
    expect(tileStamps.length).toBeGreaterThanOrEqual(6)
  })

  it('电商尺寸比例转换在留白填充 (pad) 与居中裁剪 (crop) 模式下几何准确', () => {
    expect(TRY_ASPECT_PRESETS.map(p => p.key)).toEqual(['1:1', '4:5', '3:4', '16:9', '9:16'])

    // 1600x800 landscape image padded into 1:1 (1200x1200) -> full width 1200, centered height 600 at dy=300
    const padSquare = computeAspectRatioGeometry(1600, 800, '1:1', 'pad')
    expect(padSquare).toEqual({
      targetW: 1200,
      targetH: 1200,
      sx: 0,
      sy: 0,
      sw: 1600,
      sh: 800,
      dx: 0,
      dy: 300,
      dw: 1200,
      dh: 600,
    })

    // 1600x800 landscape image center-cropped into 1:1 -> crops 800x800 from x=400
    const cropSquare = computeAspectRatioGeometry(1600, 800, '1:1', 'crop')
    expect(cropSquare).toEqual({
      targetW: 1200,
      targetH: 1200,
      sx: 400,
      sy: 0,
      sw: 800,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 1200,
      dh: 1200,
    })

    // 800x1600 portrait image padded into 16:9 (1600x900)
    const padWide = computeAspectRatioGeometry(800, 1600, '16:9', 'pad')
    expect(padWide.targetW).toBe(1600)
    expect(padWide.targetH).toBe(900)
    expect(padWide.dw).toBe(450)
    expect(padWide.dh).toBe(900)
    expect(padWide.dx).toBe(575)
    expect(padWide.dy).toBe(0)
  })

  it('导出文件名清洗非法字符并生成规范后缀', () => {
    expect(buildTryExportFilename('My Product (1).JPG', 'watermark', 'png')).toBe('My-Product-1-watermarked.png')
    expect(buildTryExportFilename('serum.webp', 'aspect-ratio', 'webp', '4:5')).toBe('serum-ratio-4x5.webp')
  })
})

describe('P2 双语免登录试玩页预渲染 (/try & /en/try)', () => {
  it.each([
    ['zh-CN', `${CANONICAL_ORIGIN}/try`, 'zh-CN'],
    ['en', `${CANONICAL_ORIGIN}/en/try`, 'en'],
  ] as const)('%s 页面具备完整 SEO、JSON-LD、Canvas 交互节点、自然引导与合规校验', (locale, expectedCanonical, htmlLang) => {
    const html = renderTryDocument(locale)
    expect(html).toContain(`<html lang="${htmlLang}"`)
    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/try" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en/try" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/try" />`)
    expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)

    const graph = extractJsonLdGraph(html)
    expect(graph.some(n => n['@type'] === 'SoftwareApplication')).toBe(true)
    expect(graph.some(n => n['@type'] === 'BreadcrumbList')).toBe(true)
    expect(graph.some(n => n['@type'] === 'FAQPage')).toBe(true)

    expect(html).toContain('data-try-root')
    expect(html).toContain('data-try-canvas')
    expect(html).toContain('data-try-load-sample')
    expect(html).toContain('data-try-export')
    expect(html).toContain('data-cta="try-export-register"')
    expect(html).toContain('data-authed-href="/toolbox"')
    expect(html).toContain(String(INITIAL_CREDITS))
    expect(html).toContain(String(BG_REMOVE_MONTHLY_FREE))

    for (const forbidden of ['$2.99', '$6.99', '$19.99', 'NotoSansSC.woff2', 'NotoSans.woff2', 'aigc.contentup.cc']) {
      expect(html).not.toContain(forbidden)
    }

    if (locale === 'en') {
      const cleaned = html.replaceAll('简体中文版', '').replaceAll('简体中文', '')
      expect(cleaned).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })
})
