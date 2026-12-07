/**
 * 与 vercel.json 的 rewrites 同步。
 * 测试会对照仓库文件，新增具名段时必须出现在这里，否则平台注入的查询键会再次被业务接口拒绝。
 */
export const platformRewrites: { source: string; destination: string }[] = [
  { source: '/api/:path*', destination: '/api/entry?__route=:path*' },
  { source: '/en', destination: '/en/index.html' },
  { source: '/en/', destination: '/en/index.html' },
  { source: '/pricing', destination: '/pricing/index.html' },
  { source: '/pricing/', destination: '/pricing/index.html' },
  { source: '/en/pricing', destination: '/en/pricing/index.html' },
  { source: '/en/pricing/', destination: '/en/pricing/index.html' },
  { source: '/try', destination: '/try/index.html' },
  { source: '/try/', destination: '/try/index.html' },
  { source: '/en/try', destination: '/en/try/index.html' },
  { source: '/en/try/', destination: '/en/try/index.html' },
  { source: '/features', destination: '/features/index.html' },
  { source: '/features/', destination: '/features/index.html' },
  { source: '/en/features', destination: '/en/features/index.html' },
  { source: '/en/features/', destination: '/en/features/index.html' },
  { source: '/features/ai-product-photo', destination: '/features/ai-product-photo/index.html' },
  { source: '/features/ai-product-photo/', destination: '/features/ai-product-photo/index.html' },
  { source: '/en/features/ai-product-photo', destination: '/en/features/ai-product-photo/index.html' },
  { source: '/en/features/ai-product-photo/', destination: '/en/features/ai-product-photo/index.html' },
  { source: '/features/ecommerce-suite', destination: '/features/ecommerce-suite/index.html' },
  { source: '/features/ecommerce-suite/', destination: '/features/ecommerce-suite/index.html' },
  { source: '/en/features/ecommerce-suite', destination: '/en/features/ecommerce-suite/index.html' },
  { source: '/en/features/ecommerce-suite/', destination: '/en/features/ecommerce-suite/index.html' },
  { source: '/features/bg-remove-toolbox', destination: '/features/bg-remove-toolbox/index.html' },
  { source: '/features/bg-remove-toolbox/', destination: '/features/bg-remove-toolbox/index.html' },
  { source: '/en/features/bg-remove-toolbox', destination: '/en/features/bg-remove-toolbox/index.html' },
  { source: '/en/features/bg-remove-toolbox/', destination: '/en/features/bg-remove-toolbox/index.html' },
  { source: '/features/free-canvas', destination: '/features/free-canvas/index.html' },
  { source: '/features/free-canvas/', destination: '/features/free-canvas/index.html' },
  { source: '/en/features/free-canvas', destination: '/en/features/free-canvas/index.html' },
  { source: '/en/features/free-canvas/', destination: '/en/features/free-canvas/index.html' },
  { source: '/features/video-replication', destination: '/features/video-replication/index.html' },
  { source: '/features/video-replication/', destination: '/features/video-replication/index.html' },
  { source: '/en/features/video-replication', destination: '/en/features/video-replication/index.html' },
  { source: '/en/features/video-replication/', destination: '/en/features/video-replication/index.html' },
  { source: '/features/email-assistant', destination: '/features/email-assistant/index.html' },
  { source: '/features/email-assistant/', destination: '/features/email-assistant/index.html' },
  { source: '/en/features/email-assistant', destination: '/en/features/email-assistant/index.html' },
  { source: '/en/features/email-assistant/', destination: '/en/features/email-assistant/index.html' },
  { source: '/help', destination: '/help/index.html' },
  { source: '/help/', destination: '/help/index.html' },
  { source: '/en/help', destination: '/en/help/index.html' },
  { source: '/en/help/', destination: '/en/help/index.html' },
  { source: '/help/quickstart', destination: '/help/quickstart/index.html' },
  { source: '/help/quickstart/', destination: '/help/quickstart/index.html' },
  { source: '/en/help/quickstart', destination: '/en/help/quickstart/index.html' },
  { source: '/en/help/quickstart/', destination: '/en/help/quickstart/index.html' },
  { source: '/help/credits', destination: '/help/credits/index.html' },
  { source: '/help/credits/', destination: '/help/credits/index.html' },
  { source: '/en/help/credits', destination: '/en/help/credits/index.html' },
  { source: '/en/help/credits/', destination: '/en/help/credits/index.html' },
  { source: '/help/ecommerce-suite', destination: '/help/ecommerce-suite/index.html' },
  { source: '/help/ecommerce-suite/', destination: '/help/ecommerce-suite/index.html' },
  { source: '/en/help/ecommerce-suite', destination: '/en/help/ecommerce-suite/index.html' },
  { source: '/en/help/ecommerce-suite/', destination: '/en/help/ecommerce-suite/index.html' },
  { source: '/help/bg-remove', destination: '/help/bg-remove/index.html' },
  { source: '/help/bg-remove/', destination: '/help/bg-remove/index.html' },
  { source: '/en/help/bg-remove', destination: '/en/help/bg-remove/index.html' },
  { source: '/en/help/bg-remove/', destination: '/en/help/bg-remove/index.html' },
  { source: '/help/workstation', destination: '/help/workstation/index.html' },
  { source: '/help/workstation/', destination: '/help/workstation/index.html' },
  { source: '/en/help/workstation', destination: '/en/help/workstation/index.html' },
  { source: '/en/help/workstation/', destination: '/en/help/workstation/index.html' },
  { source: '/help/toolbox', destination: '/help/toolbox/index.html' },
  { source: '/help/toolbox/', destination: '/help/toolbox/index.html' },
  { source: '/en/help/toolbox', destination: '/en/help/toolbox/index.html' },
  { source: '/en/help/toolbox/', destination: '/en/help/toolbox/index.html' },
  { source: '/help/canvas', destination: '/help/canvas/index.html' },
  { source: '/help/canvas/', destination: '/help/canvas/index.html' },
  { source: '/en/help/canvas', destination: '/en/help/canvas/index.html' },
  { source: '/en/help/canvas/', destination: '/en/help/canvas/index.html' },
  { source: '/help/email-assistant', destination: '/help/email-assistant/index.html' },
  { source: '/help/email-assistant/', destination: '/help/email-assistant/index.html' },
  { source: '/en/help/email-assistant', destination: '/en/help/email-assistant/index.html' },
  { source: '/en/help/email-assistant/', destination: '/en/help/email-assistant/index.html' },
  { source: '/help/faq', destination: '/help/faq/index.html' },
  { source: '/help/faq/', destination: '/help/faq/index.html' },
  { source: '/en/help/faq', destination: '/en/help/faq/index.html' },
  { source: '/en/help/faq/', destination: '/en/help/faq/index.html' },
  { source: '/help/contact', destination: '/help/contact/index.html' },
  { source: '/help/contact/', destination: '/help/contact/index.html' },
  { source: '/en/help/contact', destination: '/en/help/contact/index.html' },
  { source: '/en/help/contact/', destination: '/en/help/contact/index.html' },
  { source: '/about', destination: '/about.html' },
  { source: '/privacy', destination: '/privacy.html' },
  { source: '/local-export', destination: '/local-export.html' },
  { source: '/local-export/', destination: '/local-export.html' },
  { source: '/login', destination: '/app.html' },
  { source: '/register', destination: '/app.html' },
  { source: '/verify-email', destination: '/app.html' },
  { source: '/forgot-password', destination: '/app.html' },
  { source: '/reset-password', destination: '/app.html' },
  { source: '/auth/:path*', destination: '/app.html' },
  { source: '/account-disabled', destination: '/app.html' },
  { source: '/dashboard', destination: '/app.html' },
  { source: '/email', destination: '/app.html' },
  { source: '/ecommerce', destination: '/app.html' },
  { source: '/ecommerce/:path*', destination: '/app.html' },
  { source: '/image-workstation', destination: '/app.html' },
  { source: '/image-workstation/:path*', destination: '/app.html' },
  { source: '/toolbox', destination: '/app.html' },
  { source: '/toolbox/:path*', destination: '/app.html' },
  { source: '/canvas', destination: '/app.html' },
  { source: '/canvas/:path*', destination: '/app.html' },
  { source: '/assets', destination: '/app.html' },
]

const NAMED_SEGMENT = /:([A-Za-z_][A-Za-z0-9_]*)/g

/** 改写规则可能写进查询串的键：源路径具名段，以及目标地址自带的查询键。 */
export function platformQueryKeys(
  rewrites: readonly { source: string; destination: string }[] = platformRewrites,
): ReadonlySet<string> {
  const keys = new Set<string>()
  for (const rewrite of rewrites) {
    for (const match of rewrite.source.matchAll(NAMED_SEGMENT)) keys.add(match[1])
    const queryIndex = rewrite.destination.indexOf('?')
    if (queryIndex < 0) continue
    for (const key of new URLSearchParams(rewrite.destination.slice(queryIndex + 1)).keys())
      keys.add(key)
  }
  return keys
}

/** 去掉平台改写注入的查询参数，保留调用方自己传入的参数。 */
export function withoutPlatformQuery(
  query: URLSearchParams,
  hidden: ReadonlySet<string> = platformQueryKeys(),
): URLSearchParams {
  const next = new URLSearchParams()
  for (const [key, value] of query.entries()) {
    if (!hidden.has(key)) next.append(key, value)
  }
  return next
}
