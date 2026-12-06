const DEFAULT_APP_PATH = '/dashboard'
const appPath = /^\/(?:dashboard(?:\/|$)|ecommerce(?:\/|$)|email(?:\/|$)|image-workstation(?:\/|$)|toolbox(?:\/|$)|canvas(?:\/|$)|assets(?:\/|$)|help(?:\/|$))/

export function safeNext(raw: string | null, origin = window.location.origin): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return DEFAULT_APP_PATH
  try {
    const url = new URL(raw, origin)
    if (url.origin !== origin) return DEFAULT_APP_PATH
    if (url.pathname === '/') return DEFAULT_APP_PATH + url.search
    return appPath.test(url.pathname) ? url.pathname + url.search : DEFAULT_APP_PATH
  } catch { return DEFAULT_APP_PATH }
}
