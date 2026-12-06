export const SUPABASE_AUTH_STORAGE_KEY = 'pixel-aigc-auth'
const MIN_REMAINING_SECONDS = 30

interface StoredSessionShape {
  access_token?: unknown
  expires_at?: unknown
  currentSession?: {
    access_token?: unknown
    expires_at?: unknown
  } | null
}

function readTokenAndExpiry(parsed: unknown): { token: string; expiresAt: number } | null {
  if (!parsed || typeof parsed !== 'object') return null
  const record = parsed as StoredSessionShape
  const candidate = record.currentSession && typeof record.currentSession === 'object'
    ? record.currentSession
    : record
  if (typeof candidate.access_token !== 'string' || !candidate.access_token.trim()) return null
  if (typeof candidate.expires_at !== 'number' || !Number.isFinite(candidate.expires_at)) return null
  return { token: candidate.access_token, expiresAt: candidate.expires_at }
}

export function hasValidStoredSession(
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof window !== 'undefined' ? window.localStorage : null,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!storage) return false
  try {
    const raw = storage.getItem(SUPABASE_AUTH_STORAGE_KEY)
    if (!raw) return false
    const parsed: unknown = JSON.parse(raw)
    const session = readTokenAndExpiry(parsed)
    if (!session) return false
    return session.expiresAt > nowSeconds + MIN_REMAINING_SECONDS
  } catch {
    return false
  }
}
