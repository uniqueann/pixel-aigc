import {
  ATTRIBUTION_STORAGE_KEY,
  extractUtmFromSearch,
  readStoredAttributionRecord,
  sanitizeCtaId,
  sanitizeLandingPath,
  sanitizeReferrerHost,
  type StoredAttributionRecord,
} from '../../shared/attribution.js'

export type AttributionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface CaptureOptions {
  pathname?: string
  search?: string
  referrer?: string
  hostname?: string
  storage?: AttributionStorage | null
  nowMs?: number
}

export interface MutationOptions {
  pathname?: string
  storage?: AttributionStorage | null
  nowMs?: number
}

function defaultStorage(): AttributionStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

function writeRecord(storage: AttributionStorage | null, record: StoredAttributionRecord): void {
  if (!storage) return
  try {
    storage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Ignore private browsing or storage quota errors
  }
}

export function captureLandingAttribution(opts: CaptureOptions = {}): StoredAttributionRecord | undefined {
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage
  const nowMs = opts.nowMs ?? Date.now()
  const pathname = opts.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  const search = opts.search ?? (typeof window !== 'undefined' ? window.location.search : '')
  const referrer = opts.referrer ?? (typeof document !== 'undefined' ? document.referrer : '')
  const hostname = opts.hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')

  const existing = readStoredAttributionRecord(storage, nowMs)
  const utms = extractUtmFromSearch(search)
  const hasNewUtm = Object.keys(utms).length > 0
  const currentLanding = sanitizeLandingPath(pathname)
  const currentRefHost = sanitizeReferrerHost(referrer, hostname)

  const next: StoredAttributionRecord = {
    recordedAt: existing?.recordedAt ?? nowMs,
    updatedAt: nowMs,
  }

  if (hasNewUtm) {
    if (utms.utmSource) next.utmSource = utms.utmSource
    if (utms.utmMedium) next.utmMedium = utms.utmMedium
    if (utms.utmCampaign) next.utmCampaign = utms.utmCampaign
    if (utms.utmContent) next.utmContent = utms.utmContent
    if (utms.utmTerm) next.utmTerm = utms.utmTerm
    if (currentLanding) next.landingPath = currentLanding
    else if (existing?.landingPath) next.landingPath = existing.landingPath
    if (currentRefHost) next.referrerHost = currentRefHost
    else if (existing?.referrerHost) next.referrerHost = existing.referrerHost
  } else {
    if (existing?.utmSource) next.utmSource = existing.utmSource
    if (existing?.utmMedium) next.utmMedium = existing.utmMedium
    if (existing?.utmCampaign) next.utmCampaign = existing.utmCampaign
    if (existing?.utmContent) next.utmContent = existing.utmContent
    if (existing?.utmTerm) next.utmTerm = existing.utmTerm
    if (existing?.landingPath) next.landingPath = existing.landingPath
    else if (currentLanding) next.landingPath = currentLanding
    if (existing?.referrerHost) next.referrerHost = existing.referrerHost
    else if (currentRefHost) next.referrerHost = currentRefHost
  }

  if (existing?.lastCta) next.lastCta = existing.lastCta
  if (existing?.usedLocalTrial === true) next.usedLocalTrial = true

  writeRecord(storage, next)
  return next
}

export function recordCtaClick(rawCtaId: string, opts: MutationOptions = {}): StoredAttributionRecord | undefined {
  const cleanCta = sanitizeCtaId(rawCtaId)
  if (!cleanCta) return undefined
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage
  const nowMs = opts.nowMs ?? Date.now()
  const existing = readStoredAttributionRecord(storage, nowMs)
  const pathname = opts.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  const fallbackLanding = sanitizeLandingPath(pathname)

  const next: StoredAttributionRecord = {
    ...(existing ?? {}),
    ...(!existing?.landingPath && fallbackLanding ? { landingPath: fallbackLanding } : {}),
    lastCta: cleanCta,
    recordedAt: existing?.recordedAt ?? nowMs,
    updatedAt: nowMs,
  }

  writeRecord(storage, next)
  return next
}

export function markLocalTrialUsed(opts: MutationOptions = {}): StoredAttributionRecord | undefined {
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage
  const nowMs = opts.nowMs ?? Date.now()
  const existing = readStoredAttributionRecord(storage, nowMs)
  const pathname = opts.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  const fallbackLanding = sanitizeLandingPath(pathname)

  const next: StoredAttributionRecord = {
    ...(existing ?? {}),
    ...(!existing?.landingPath && fallbackLanding ? { landingPath: fallbackLanding } : {}),
    usedLocalTrial: true,
    recordedAt: existing?.recordedAt ?? nowMs,
    updatedAt: nowMs,
  }

  writeRecord(storage, next)
  return next
}

function inferCtaId(el: Element): string | undefined {
  const explicit = el.getAttribute('data-cta')
  if (explicit) return explicit
  const href = el.getAttribute('href') ?? ''
  if (href.startsWith('/register')) return 'cta-register'
  if (href.startsWith('/login')) return 'cta-login'
  if (href.startsWith('/dashboard')) return 'cta-dashboard'
  if (href.startsWith('/try') || href.startsWith('/en/try')) return 'cta-try'
  return undefined
}

export function initAttributionTracking(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  captureLandingAttribution()
  document.addEventListener('click', (event: Event) => {
    const target = event.target as Element | null
    const trigger = target?.closest?.(
      'a[data-cta], button[data-cta], a[data-auth-cta], a[href^="/register"], a[href^="/login"], a[href^="/dashboard"]',
    )
    if (!trigger) return
    const ctaId = inferCtaId(trigger)
    if (ctaId) recordCtaClick(ctaId)
  })
}
