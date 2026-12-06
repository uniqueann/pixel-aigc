import { z } from 'zod'
import { ATTRIBUTION_LIMITS, ATTRIBUTION_PATTERNS } from './attribution.js'

export interface WelcomeState {
  initialCredits: number | null
  creditNoticeSeen: boolean
  starterCardDismissed: boolean
  analyticsEnabled: boolean
  hasCreatedWork: boolean
}

export const welcomePatchSchema = z.object({
  creditNoticeSeen: z.literal(true).optional(),
  starterCardDismissed: z.literal(true).optional(),
  analyticsEnabled: z.boolean().optional(),
}).strict().refine(value => Object.keys(value).length > 0)
export type WelcomePatch = z.infer<typeof welcomePatchSchema>

export const UPLOAD_TOOLS = [
  'smart-edit', 'relight', 'remove', 'repaint', 'variation', 'fusion', 'outpaint', 'retouch',
  'bg-remove', 'watermark', 'aspect-ratio', 'pipeline',
  'text-to-image', 'text-to-video', 'email-batch',
] as const
export type UploadTool = typeof UPLOAD_TOOLS[number]

export const activationAttributionSchema = z.object({
  utmSource: z.string().min(1).max(ATTRIBUTION_LIMITS.utmSource).regex(ATTRIBUTION_PATTERNS.utmToken).optional(),
  utmMedium: z.string().min(1).max(ATTRIBUTION_LIMITS.utmMedium).regex(ATTRIBUTION_PATTERNS.utmToken).optional(),
  utmCampaign: z.string().min(1).max(ATTRIBUTION_LIMITS.utmCampaign).regex(ATTRIBUTION_PATTERNS.utmToken).optional(),
  utmContent: z.string().min(1).max(ATTRIBUTION_LIMITS.utmContent).regex(ATTRIBUTION_PATTERNS.utmToken).optional(),
  utmTerm: z.string().min(1).max(ATTRIBUTION_LIMITS.utmTerm).regex(ATTRIBUTION_PATTERNS.utmTerm).optional(),
  landingPath: z.string().min(1).max(ATTRIBUTION_LIMITS.landingPath)
    .regex(ATTRIBUTION_PATTERNS.landingPath)
    .refine(value => !value.includes('..'))
    .optional(),
  referrerHost: z.string().min(1).max(ATTRIBUTION_LIMITS.referrerHost)
    .regex(ATTRIBUTION_PATTERNS.referrerHost)
    .refine(value => !value.includes('..'))
    .optional(),
  lastCta: z.string().min(1).max(ATTRIBUTION_LIMITS.lastCta).regex(ATTRIBUTION_PATTERNS.lastCta).optional(),
  usedLocalTrial: z.boolean().optional(),
}).strict()
  .refine(value => Object.keys(value).length > 0)
  .refine(value => JSON.stringify(value).length <= 1024)

export type ActivationAttributionPayload = z.infer<typeof activationAttributionSchema>

export const uploadEventSchema = z.object({
  event: z.literal('first_upload'),
  tool: z.enum(UPLOAD_TOOLS),
  attribution: activationAttributionSchema.optional(),
}).strict()
