import { HAPPY_WAN_REPLICATION_PROFILE, HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL, type VideoMode } from '../../../shared/video-models.js'

const COMMON_VIDEO_ENV = ['AIGC_DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'VIDEO_CRON_SECRET'] as const

/** fal 队列地址必须是无凭证的 HTTPS 地址，避免把 API Key 发到非预期主机。 */
export function falConfig(env = process.env) {
  const apiKey = env.FAL_KEY?.trim()
  const raw = env.FAL_QUEUE_BASE_URL?.trim() || 'https://queue.fal.run'
  if (!apiKey) return null
  let parsed: URL
  try { parsed = new URL(raw) } catch { return null }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) return null
  return { apiKey, queueBaseUrl: `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}` }
}

/** 各 fal 视频模型与图生/复刻分别有独立开关，均依赖全局视频、fal 通道与公共存储环境。 */
export function falVideoAvailable(modelId: string, mode: VideoMode, env = process.env) {
  if (env.VIDEO_GENERATION_ENABLED !== 'true' || env.FAL_VIDEO_ENABLED !== 'true') return false
  if (!falConfig(env) || !COMMON_VIDEO_ENV.every(key => !!env[key])) return false
  if (modelId === KLING_4_5_PREVIEW_VIDEO_MODEL.id) {
    if (mode !== 'text_to_video' && mode !== 'image_to_video') return false
    if (env.FAL_KLING_VIDEO_ENABLED !== 'true') return false
    return mode !== 'image_to_video' || env.FAL_KLING_IMAGE_TO_VIDEO_ENABLED === 'true'
  }
  if (modelId === HAPPY_WAN_VIDEO_MODEL.id) {
    if (mode !== 'text_to_video' && mode !== 'image_to_video') return false
    return mode !== 'image_to_video' || env.FAL_IMAGE_TO_VIDEO_ENABLED === 'true'
  }
  if (modelId === HAPPY_WAN_REPLICATION_PROFILE.id) {
    return mode === 'video_replication' && env.FAL_VIDEO_REPLICATION_ENABLED === 'true'
  }
  if (modelId === KLING_4_0_FLASH_REPLICATION_PROFILE.id) {
    return mode === 'video_replication' && env.FAL_KLING_VIDEO_REPLICATION_ENABLED === 'true'
  }
  return false
}
