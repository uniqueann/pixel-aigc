import { describe, expect, it } from 'vitest'
import { BG_REMOVE_MONTHLY_FREE, INITIAL_CREDITS, syncCreditPrice } from '../../shared/billing'
import { EMAIL_MODELS } from '../../shared/email-models'
import { IMAGE_MODEL_PROFILES } from '../../shared/image-models'
import { VIDEO_MODELS, VIDEO_REPLICATION_PROFILE, videoModelCredits } from '../../shared/video-models'
import { computePricingEstimate } from './calculator'
import { buildPricingCalculatorPayload } from './catalog'
import { CANONICAL_ORIGIN, GOOGLE_SITE_VERIFICATION, OG_IMAGE_URLS } from './copy'
import { renderPricingDocument } from './pricingRender'

function extractJsonLd(html: string): { '@graph': Array<Record<string, unknown>> } {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  if (!match) throw new Error('Missing JSON-LD script block')
  return JSON.parse(match[1]) as { '@graph': Array<Record<string, unknown>> }
}

describe('P1 公开双语透明计费页 (/pricing & /en/pricing)', () => {
  it.each([
    ['zh-CN', `${CANONICAL_ORIGIN}/pricing`, 'zh-CN'],
    ['en', `${CANONICAL_ORIGIN}/en/pricing`, 'en'],
  ] as const)('%s 页面 SEO、OG 1200×630、JSON-LD 与规范 hreflang 完整', (locale, expectedCanonical, htmlLang) => {
    const html = renderPricingDocument(locale)
    expect(html).toContain(`<html lang="${htmlLang}"`)
    expect(html).toContain(`<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}" />`)
    expect(html).toContain(`<link rel="canonical" href="${expectedCanonical}" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="zh-CN" href="${CANONICAL_ORIGIN}/pricing" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="en" href="${CANONICAL_ORIGIN}/en/pricing" />`)
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${CANONICAL_ORIGIN}/pricing" />`)
    expect(html).toContain(`<meta property="og:image" content="${OG_IMAGE_URLS[locale]}" />`)
    expect(html).toContain('<meta property="og:image:width" content="1200" />')
    expect(html).toContain('<meta property="og:image:height" content="630" />')
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')

    const graph = extractJsonLd(html)['@graph']
    const webPage = graph.find(n => n['@type'] === 'WebPage')
    const appNode = graph.find(n => n['@type'] === 'SoftwareApplication')
    const crumbs = graph.find(n => n['@type'] === 'BreadcrumbList')
    const faq = graph.find(n => n['@type'] === 'FAQPage')
    expect(webPage?.url).toBe(expectedCanonical)
    expect((appNode?.offers as Record<string, unknown>)?.price).toBe('0')
    expect(crumbs).toBeTruthy()
    expect(Array.isArray(faq?.mainEntity)).toBe(true)
    expect((faq?.mainEntity as unknown[]).length).toBeGreaterThanOrEqual(4)
  })

  it.each(['zh-CN', 'en'] as const)('%s 定价页零漂移同步 shared/* 单价且严格不含禁止内容', (locale) => {
    const html = renderPricingDocument(locale)

    for (const model of IMAGE_MODEL_PROFILES.filter(m => m.provider !== 'mock')) {
      expect(html).toContain(model.label)
    }
    for (const video of VIDEO_MODELS) {
      expect(html).toContain(video.label)
      for (const res of video.resolutions ?? [video.resolution]) {
        expect(html).toContain(String(videoModelCredits(video, res, 5)))
        expect(html).toContain(String(videoModelCredits(video, res, 10)))
      }
    }
    expect(html).toContain(VIDEO_REPLICATION_PROFILE.label)
    expect(html).toContain('Kling 4.0 Flash')
    // 3x3 replication tier cells present
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        expect(html).toContain(`data-rep-cell="${r}-${c}"`)
      }
    }

    for (const email of EMAIL_MODELS) {
      expect(html).toContain(email.label)
    }

    expect(html).toContain(String(INITIAL_CREDITS))
    expect(html).toContain('Kling')
    expect(html).not.toContain('>fal<')
    expect(html).toContain(String(BG_REMOVE_MONTHLY_FREE))
    expect(html).toContain(String(syncCreditPrice('erase')))
    expect(html).toContain(String(syncCreditPrice('outpaint', 2)))
    expect(html).toContain(`href="${locale === 'zh-CN' ? '/try' : '/en/try'}"`)
    expect(html).toContain(`href="${locale === 'zh-CN' ? '/features/video-replication' : '/en/features/video-replication'}"`)

    // Embedded calculator JSON payload present and parseable
    const calcMatch = html.match(/<script id="pricing-calc-data" type="application\/json">([\s\S]*?)<\/script>/)
    expect(calcMatch).toBeTruthy()
    const payload = JSON.parse(calcMatch![1])
    expect(payload.imageModels).toHaveLength(7)
    expect(payload.emailModels).toHaveLength(3)

    // Compliance prohibitions
    for (const forbidden of [
      '$2.99',
      '$6.99',
      '$19.99',
      'NotoSansSC.woff2',
      'NotoSans.woff2',
      'aigc.contentup.cc',
      '团队共享钱包',
      '月付订阅',
    ]) {
      expect(html).not.toContain(forbidden)
    }
  })

  it('英文计费页不残留未本地化中文字符（除语言切换标签外）', () => {
    const html = renderPricingDocument('en').replaceAll('简体中文版', '').replaceAll('简体中文', '')
    expect(html).not.toMatch(/[\u4e00-\u9fff]/)
  })
})

describe('交互式积分试算器纯计算逻辑', () => {
  const payload = buildPricingCalculatorPayload('zh-CN')

  it('正确计算图像模型、电商套图、视频生成与邮件模型积分及 30 积分可用次数', () => {
    const imgRes = computePricingEstimate(payload, {
      category: 'image',
      itemId: 'dragoncode:gpt-image-2',
      optionA: '2k',
      quantity: 3,
    })
    expect(imgRes.totalCredits).toBe(18)
    expect(imgRes.unitCredits).toBe(6)
    expect(imgRes.starterCapacityZh).toContain('5 张')

    const suiteRes = computePricingEstimate(payload, {
      category: 'ecommerce',
      itemId: 'bailian:qwen-image-3.0',
      optionA: '2k',
      quantity: 7,
    })
    expect(suiteRes.totalCredits).toBe(21)
    expect(suiteRes.formulaEn).toContain('ZIP: 0 cr')

    const videoRes = computePricingEstimate(payload, {
      category: 'video',
      itemId: 'minimax-h3',
      optionA: '2k',
      optionB: '10',
      quantity: 2,
    })
    expect(videoRes.totalCredits).toBe(320)
    expect(videoRes.unitCredits).toBe(160)

    const happyRes = computePricingEstimate(payload, {
      category: 'video',
      itemId: 'happy-wan',
      optionA: '1080p',
      optionB: '10',
      quantity: 1,
    })
    expect(happyRes.totalCredits).toBe(240)
    expect(happyRes.unitCredits).toBe(240)

    const happy720 = computePricingEstimate(payload, {
      category: 'video',
      itemId: 'happy-wan',
      optionA: '720p',
      optionB: '5',
      quantity: 2,
    })
    expect(happy720.totalCredits).toBe(120)
    expect(happy720.unitCredits).toBe(60)

    const kling480 = computePricingEstimate(payload, {
      category: 'video',
      itemId: 'kling-4-5-preview',
      optionA: '480p',
      optionB: '5',
      quantity: 1,
    })
    expect(kling480.totalCredits).toBe(30)
    expect(kling480.unitCredits).toBe(30)
    expect(kling480.starterCapacityZh).toContain('1 次')

    const kling1080 = computePricingEstimate(payload, {
      category: 'video',
      itemId: 'kling-4-5-preview',
      optionA: '1080p',
      optionB: '10',
      quantity: 1,
    })
    expect(kling1080.totalCredits).toBe(240)
    expect(kling1080.unitCredits).toBe(240)

    const emailRes = computePricingEstimate(payload, {
      category: 'email',
      itemId: 'deepseek:deepseek-flash',
      quantity: 10,
    })
    expect(emailRes.totalCredits).toBe(10)
    expect(emailRes.starterCapacityZh).toContain('30 封')
  })

  it('智能抠图在 20 张免费额度内计算 0 积分，超出按 1 积分/张累加', () => {
    const withinFree = computePricingEstimate(payload, {
      category: 'sync',
      itemId: 'bg-remove',
      quantity: 15,
    })
    expect(withinFree.totalCredits).toBe(0)

    const overFree = computePricingEstimate(payload, {
      category: 'sync',
      itemId: 'bg-remove',
      quantity: 25,
    })
    expect(overFree.totalCredits).toBe(5)
  })

  it('纯本地工具恒定返回 0 积分，视频复刻支持静态诚实报价与实时矩阵回填', () => {
    const localRes = computePricingEstimate(payload, {
      category: 'local',
      itemId: 'watermark',
      quantity: 50,
    })
    expect(localRes.totalCredits).toBe(0)

    const repStatic = computePricingEstimate(payload, {
      category: 'replication',
      optionA: '1',
      optionB: '2',
      quantity: 2,
    })
    expect(repStatic.totalCredits).toBeNull()
    expect(repStatic.quotedLive).toBe(true)

    const matrix = [
      [25, 45, 65],
      [35, 60, 85],
      [50, 80, 110],
    ]
    const repLive = computePricingEstimate(
      payload,
      { category: 'replication', optionA: '1', optionB: '2', quantity: 2 },
      matrix,
    )
    expect(repLive.totalCredits).toBe(170)
    expect(repLive.unitCredits).toBe(85)
  })
})
