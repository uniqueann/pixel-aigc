export const ATTRIBUTION_STORAGE_KEY = 'pixel-aigc-attribution'
export const ATTRIBUTION_TTL_MS = 30 * 24 * 60 * 60 * 1000

export const ATTRIBUTION_LIMITS = {
  utmSource: 64,
  utmMedium: 64,
  utmCampaign: 100,
  utmContent: 100,
  utmTerm: 100,
  landingPath: 128,
  referrerHost: 128,
  lastCta: 64,
} as const

export const ATTRIBUTION_PATTERNS = {
  utmToken: /^[A-Za-z0-9._-]+$/,
  utmTerm: /^[A-Za-z0-9._ -]+$/,
  landingPath: /^\/[A-Za-z0-9/_-]*$/,
  referrerHost: /^[a-z0-9.-]+$/,
  lastCta: /^[a-z0-9._:-]+$/,
} as const

export interface ActivationAttribution {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  utmContent?: string
  utmTerm?: string
  landingPath?: string
  referrerHost?: string
  lastCta?: string
  usedLocalTrial?: boolean
}

export interface StoredAttributionRecord extends ActivationAttribution {
  recordedAt: number
  updatedAt: number
}

export type AttributionStorageRead = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'removeItem'>>

export function sanitizeUtmToken(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || !ATTRIBUTION_PATTERNS.utmToken.test(trimmed)) return undefined
  return trimmed.slice(0, maxLen)
}

export function sanitizeUtmTerm(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const collapsed = value.trim().replace(/\s+/g, ' ')
  if (!collapsed || !ATTRIBUTION_PATTERNS.utmTerm.test(collapsed)) return undefined
  const truncated = collapsed.slice(0, ATTRIBUTION_LIMITS.utmTerm).trim()
  return truncated || undefined
}

export function sanitizeLandingPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const withoutQuery = value.trim().split('#')[0].split('?')[0]
  if (!withoutQuery.startsWith('/') || withoutQuery.includes('..')) return undefined
  let clean = withoutQuery.replace(/\/{2,}/g, '/')
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.slice(0, -1)
  }
  if (!ATTRIBUTION_PATTERNS.landingPath.test(clean)) return undefined
  return clean.slice(0, ATTRIBUTION_LIMITS.landingPath)
}

export function sanitizeReferrerHost(value: unknown, currentHost?: string): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  let hostname = trimmed.toLowerCase()
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined
      hostname = parsed.hostname.toLowerCase()
    } catch {
      return undefined
    }
  }
  hostname = hostname.replace(/\.$/, '')
  if (!hostname || hostname.includes('..')) return undefined
  if (!ATTRIBUTION_PATTERNS.referrerHost.test(hostname)) return undefined
  if (currentHost && hostname === currentHost.trim().toLowerCase()) return undefined
  return hostname.slice(0, ATTRIBUTION_LIMITS.referrerHost)
}

export function sanitizeCtaId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().toLowerCase()
  if (!trimmed || !ATTRIBUTION_PATTERNS.lastCta.test(trimmed)) return undefined
  return trimmed.slice(0, ATTRIBUTION_LIMITS.lastCta)
}

export function extractUtmFromSearch(search: string): Pick<
  ActivationAttribution,
  'utmSource' | 'utmMedium' | 'utmCampaign' | 'utmContent' | 'utmTerm'
> {
  if (!search) return {}
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const out: Pick<
    ActivationAttribution,
    'utmSource' | 'utmMedium' | 'utmCampaign' | 'utmContent' | 'utmTerm'
  > = {}
  const utmSource = sanitizeUtmToken(params.get('utm_source'), ATTRIBUTION_LIMITS.utmSource)
  const utmMedium = sanitizeUtmToken(params.get('utm_medium'), ATTRIBUTION_LIMITS.utmMedium)
  const utmCampaign = sanitizeUtmToken(params.get('utm_campaign'), ATTRIBUTION_LIMITS.utmCampaign)
  const utmContent = sanitizeUtmToken(params.get('utm_content'), ATTRIBUTION_LIMITS.utmContent)
  const utmTerm = sanitizeUtmTerm(params.get('utm_term'))
  if (utmSource) out.utmSource = utmSource
  if (utmMedium) out.utmMedium = utmMedium
  if (utmCampaign) out.utmCampaign = utmCampaign
  if (utmContent) out.utmContent = utmContent
  if (utmTerm) out.utmTerm = utmTerm
  return out
}

export function sanitizeAttributionPayload(raw: unknown): ActivationAttribution | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const rec = raw as Record<string, unknown>
  const clean: ActivationAttribution = {}

  const utmSource = sanitizeUtmToken(rec.utmSource, ATTRIBUTION_LIMITS.utmSource)
  const utmMedium = sanitizeUtmToken(rec.utmMedium, ATTRIBUTION_LIMITS.utmMedium)
  const utmCampaign = sanitizeUtmToken(rec.utmCampaign, ATTRIBUTION_LIMITS.utmCampaign)
  const utmContent = sanitizeUtmToken(rec.utmContent, ATTRIBUTION_LIMITS.utmContent)
  const utmTerm = sanitizeUtmTerm(rec.utmTerm)
  const landingPath = sanitizeLandingPath(rec.landingPath)
  const referrerHost = sanitizeReferrerHost(rec.referrerHost)
  const lastCta = sanitizeCtaId(rec.lastCta)

  if (utmSource) clean.utmSource = utmSource
  if (utmMedium) clean.utmMedium = utmMedium
  if (utmCampaign) clean.utmCampaign = utmCampaign
  if (utmContent) clean.utmContent = utmContent
  if (utmTerm) clean.utmTerm = utmTerm
  if (landingPath) clean.landingPath = landingPath
  if (referrerHost) clean.referrerHost = referrerHost
  if (lastCta) clean.lastCta = lastCta
  if (rec.usedLocalTrial === true) clean.usedLocalTrial = true

  return Object.keys(clean).length > 0 ? clean : undefined
}

export function resolveDefaultAttributionStorage(): AttributionStorageRead | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function readStoredAttributionRecord(
  storage?: AttributionStorageRead | null,
  nowMs = Date.now(),
): StoredAttributionRecord | undefined {
  const resolved = storage === undefined ? resolveDefaultAttributionStorage() : storage
  if (!resolved) return undefined
  try {
    const raw = resolved.getItem(ATTRIBUTION_STORAGE_KEY)
    if (!raw) return undefined
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
    const record = parsed as Record<string, unknown>
    const recordedAt = typeof record.recordedAt === 'number' && Number.isFinite(record.recordedAt)
      ? record.recordedAt
      : undefined
    const updatedAt = typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : recordedAt
    if (recordedAt === undefined || updatedAt === undefined) return undefined
    if (nowMs - updatedAt > ATTRIBUTION_TTL_MS || updatedAt > nowMs + 60_000) {
      resolved.removeItem?.(ATTRIBUTION_STORAGE_KEY)
      return undefined
    }
    const clean = sanitizeAttributionPayload(record)
    if (!clean) return undefined
    return {
      ...clean,
      recordedAt,
      updatedAt,
    }
  } catch {
    return undefined
  }
}

export function readStoredAttribution(
  storage?: AttributionStorageRead | null,
  nowMs = Date.now(),
): ActivationAttribution | undefined {
  const record = readStoredAttributionRecord(storage, nowMs)
  if (!record) return undefined
  const payload: ActivationAttribution = {}
  if (record.utmSource) payload.utmSource = record.utmSource
  if (record.utmMedium) payload.utmMedium = record.utmMedium
  if (record.utmCampaign) payload.utmCampaign = record.utmCampaign
  if (record.utmContent) payload.utmContent = record.utmContent
  if (record.utmTerm) payload.utmTerm = record.utmTerm
  if (record.landingPath) payload.landingPath = record.landingPath
  if (record.referrerHost) payload.referrerHost = record.referrerHost
  if (record.lastCta) payload.lastCta = record.lastCta
  if (record.usedLocalTrial === true) payload.usedLocalTrial = true
  return Object.keys(payload).length > 0 ? payload : undefined
}
