import { createHash } from 'node:crypto'
import { z } from 'zod'
import { HAPPY_WAN_REPLICATION_PROFILE, KLING_4_0_FLASH_REPLICATION_PROFILE, VIDEO_REPLICATION_PROFILE } from '../../shared/video-models.js'

const credits = z.number().int().positive().max(100_000)
const row = z.tuple([credits, credits, credits])
const schema = z.object({ version: z.string().trim().min(1).max(100), credits: z.tuple([row, row, row]) }).strict()

/** 报价以完成对账后的部署配置为准。缺少价格时保持入口关闭。 */
export function videoReplicationPricing(env = process.env, modelProfileId = VIDEO_REPLICATION_PROFILE.id) {
  const prices: Record<string, string | undefined> = {
    [VIDEO_REPLICATION_PROFILE.id]: env.VIDEO_REPLICATION_PRICING,
    [HAPPY_WAN_REPLICATION_PROFILE.id]: env.FAL_VIDEO_REPLICATION_PRICING,
    [KLING_4_0_FLASH_REPLICATION_PROFILE.id]: env.FAL_KLING_VIDEO_REPLICATION_PRICING,
  }
  try {
    const result = schema.safeParse(JSON.parse(prices[modelProfileId] ?? 'null'))
    if (!result.success) return undefined
    const digest = createHash('sha256').update(JSON.stringify(result.data.credits)).digest('hex').slice(0, 12)
    const version = `${result.data.version}:${digest}`
    return { ...result.data, version: modelProfileId === VIDEO_REPLICATION_PROFILE.id ? version : `${modelProfileId}:${version}` }
  } catch {
    return undefined
  }
}
