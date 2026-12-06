export const FEATURE_SLUGS = [
  'ai-product-photo',
  'ecommerce-suite',
  'bg-remove-toolbox',
  'free-canvas',
  'video-replication',
  'email-assistant',
] as const

export type FeatureSlug = (typeof FEATURE_SLUGS)[number]

export function isFeatureSlug(value: string): value is FeatureSlug {
  return (FEATURE_SLUGS as readonly string[]).includes(value)
}
