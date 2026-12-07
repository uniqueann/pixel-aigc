// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import {
  ATTRIBUTION_STORAGE_KEY,
  ATTRIBUTION_TTL_MS,
  extractUtmFromSearch,
  readStoredAttribution,
  sanitizeCtaId,
  sanitizeLandingPath,
  sanitizeReferrerHost,
  sanitizeUtmTerm,
  sanitizeUtmToken,
} from '../../shared/attribution'
import {
  captureLandingAttribution,
  initAttributionTracking,
  markLocalTrialUsed,
  recordCtaClick,
} from './attribution'

describe('P2 获客到激活归因模块 (UTM / 着陆页 / CTA / 本地试玩)', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    window.history.replaceState(null, '', '/')
  })

  it('严格清洗 UTM、路径、来源主机名与 CTA 标识，拒绝任何疑似 PII 或越界字符', () => {
    expect(sanitizeUtmToken('google_ads-2026.v1', 64)).toBe('google_ads-2026.v1')
    expect(sanitizeUtmToken('user@example.com', 64)).toBeUndefined()
    expect(sanitizeUtmToken('a<script>b', 64)).toBeUndefined()
    expect(sanitizeUtmToken('a'.repeat(80), 64)).toHaveLength(64)

    expect(sanitizeUtmTerm('  amazon   white background  ')).toBe('amazon white background')
    expect(sanitizeUtmTerm('bad@email.com')).toBeUndefined()

    expect(sanitizeLandingPath('/features/ecommerce-suite/?utm_source=google#top')).toBe('/features/ecommerce-suite')
    expect(sanitizeLandingPath('/../../etc/passwd')).toBeUndefined()

    expect(sanitizeReferrerHost('https://www.google.com/search?q=secret+email@foo.com', 'aigc.pixelsai.app')).toBe('www.google.com')
    expect(sanitizeReferrerHost('https://aigc.pixelsai.app/pricing', 'aigc.pixelsai.app')).toBeUndefined()
    expect(sanitizeReferrerHost('javascript:alert(1)', 'aigc.pixelsai.app')).toBeUndefined()

    expect(sanitizeCtaId('Try-Export-Register')).toBe('try-export-register')
    expect(sanitizeCtaId('bad?email=a@b')).toBeUndefined()

    const utms = extractUtmFromSearch('?utm_source=google&utm_campaign=p2_test&email=leak@test.com&code=secret123&utm_term=product%20photo')
    expect(utms).toEqual({
      utmSource: 'google',
      utmCampaign: 'p2_test',
      utmTerm: 'product photo',
    })
  })

  it('记录首次着陆并在无新 UTM 时保留首次来源，新 UTM 到来时保留试用与 CTA 标记', () => {
    const t0 = 1_800_000_000_000
    captureLandingAttribution({
      pathname: '/try',
      search: '?utm_source=google&utm_medium=cpc&utm_campaign=p2_test&token=ignore_me',
      referrer: 'https://www.google.com/search?q=sensitive',
      hostname: 'aigc.pixelsai.app',
      nowMs: t0,
    })

    expect(readStoredAttribution(localStorage, t0 + 1000)).toEqual({
      utmSource: 'google',
      utmMedium: 'cpc',
      utmCampaign: 'p2_test',
      landingPath: '/try',
      referrerHost: 'www.google.com',
    })

    markLocalTrialUsed({ nowMs: t0 + 2000 })
    recordCtaClick('try-export-register', { nowMs: t0 + 3000 })

    // Navigate to /pricing without UTMs -> must preserve initial UTMs, landingPath, usedLocalTrial, lastCta
    captureLandingAttribution({
      pathname: '/pricing',
      search: '',
      referrer: 'https://aigc.pixelsai.app/try',
      hostname: 'aigc.pixelsai.app',
      nowMs: t0 + 4000,
    })

    expect(readStoredAttribution(localStorage, t0 + 5000)).toEqual({
      utmSource: 'google',
      utmMedium: 'cpc',
      utmCampaign: 'p2_test',
      landingPath: '/try',
      referrerHost: 'www.google.com',
      usedLocalTrial: true,
      lastCta: 'try-export-register',
    })

    // Subsequent campaign overwrites UTM + landingPath while keeping usedLocalTrial and lastCta
    captureLandingAttribution({
      pathname: '/features/video-replication',
      search: '?utm_source=bing&utm_campaign=video_promo',
      referrer: 'https://www.bing.com/',
      hostname: 'aigc.pixelsai.app',
      nowMs: t0 + 6000,
    })

    expect(readStoredAttribution(localStorage, t0 + 7000)).toEqual({
      utmSource: 'bing',
      utmCampaign: 'video_promo',
      landingPath: '/features/video-replication',
      referrerHost: 'www.bing.com',
      usedLocalTrial: true,
      lastCta: 'try-export-register',
    })
  })

  it('超过 30 天 TTL 自动过期并清理，损坏 JSON 静默忽略', () => {
    const t0 = 1_800_000_000_000
    captureLandingAttribution({
      pathname: '/features',
      search: '?utm_source=google',
      nowMs: t0,
    })
    expect(readStoredAttribution(localStorage, t0 + ATTRIBUTION_TTL_MS - 1000)).toBeDefined()
    expect(readStoredAttribution(localStorage, t0 + ATTRIBUTION_TTL_MS + 1000)).toBeUndefined()
    expect(localStorage.getItem(ATTRIBUTION_STORAGE_KEY)).toBeNull()

    localStorage.setItem(ATTRIBUTION_STORAGE_KEY, '{corrupt json')
    expect(readStoredAttribution(localStorage, t0)).toBeUndefined()
  })

  it('initAttributionTracking 在点击 CTA 时自动采集 data-cta 标识', () => {
    window.history.replaceState(null, '', '/try?utm_source=google&utm_campaign=p2_test')
    document.body.innerHTML = '<a href="/register" data-auth-cta data-cta="try-export-register">Register</a>'

    initAttributionTracking()
    const link = document.querySelector<HTMLAnchorElement>('[data-cta="try-export-register"]')!
    link.addEventListener('click', e => e.preventDefault())
    link.click()

    expect(readStoredAttribution(localStorage)).toEqual({
      utmSource: 'google',
      utmCampaign: 'p2_test',
      landingPath: '/try',
      lastCta: 'try-export-register',
    })
  })
})
