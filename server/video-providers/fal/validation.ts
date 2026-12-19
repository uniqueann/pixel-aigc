import { HAPPY_WAN_REPLICATION_PROFILE, HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL, VIDEO_RATIOS } from '../../../shared/video-models.js'
import { VIDEO_REPLICATION_RATIOS } from '../../../shared/video-replication.js'

/** HappyWan 按总像素面积分配各比例尺寸，因此按长短边区间而不是固定宽高识别档位。 */
function matchesResolution(width: number, height: number, resolution: unknown) {
  const long = Math.max(width, height), short = Math.min(width, height)
  // 两档在长边 1408 像素相接，短边达到 1080p 下限时归入高档。
  const high = long >= 1408 && long <= 2048 && short >= 1048 && short <= 1536
  if (resolution === '1080p') return high
  if (resolution !== '720p' || high) return false
  // 低档方形可能为 720×720，仍须满足最短边要求。
  return (long >= 900 || long / short <= 1.05) && long <= 1408 && short >= 688 && short <= 1088
}

/** Kling 4.5 Preview 16px 宏块对齐，1080p 16:9 实测为 1888×1072、480p 9:16 实测为 480×848。 */
function matchesKling45Resolution(width: number, height: number, resolution: unknown) {
  const long = Math.max(width, height), short = Math.min(width, height)
  if (resolution === '480p') return long >= 464 && long <= 960 && short >= 448 && short <= 672
  if (resolution === '1080p') return long >= 1408 && long <= 2048 && short >= 1040 && short <= 1536
  return false
}

function validAspectAndDuration(
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>,
  sourceDimensions: unknown,
  allowedRatios: readonly string[],
) {
  const { width, height, durationSeconds } = measured
  if (![width, height, durationSeconds, Number(params.durationSeconds)].every(value => Number.isFinite(value) && value > 0)
    || Math.abs(durationSeconds - Number(params.durationSeconds)) > .5) return false
  if (params.mode === 'image_to_video') {
    const source = sourceDimensions as { width?: unknown; height?: unknown } | undefined
    if (!source || typeof source.width !== 'number' || typeof source.height !== 'number'
      || !Number.isFinite(source.width) || !Number.isFinite(source.height) || source.width <= 0 || source.height <= 0) return false
    return Math.abs((width / height) / (source.width / source.height) - 1) <= .05
  }
  const ratio = allowedRatios.find(value => value === params.ratio)
  if (!ratio) return false
  const [ratioWidth, ratioHeight] = ratio.split(':').map(Number)
  return Math.abs((width / height) / (ratioWidth / ratioHeight) - 1) <= .04
}

export function validHappyWanVideoShape(
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>, sourceDimensions: unknown,
) {
  if (!matchesResolution(measured.width, measured.height, params.resolution)) return false
  const replication = params.mode === 'video_replication'
  if (params.mode !== 'image_to_video' && ((replication && params.resolution !== '720p') || (!replication && params.mode !== 'text_to_video'))) {
    return false
  }
  return validAspectAndDuration(measured, params, sourceDimensions, replication ? VIDEO_REPLICATION_RATIOS : VIDEO_RATIOS)
}

export function validKling45VideoShape(
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>, sourceDimensions: unknown,
) {
  if (!matchesKling45Resolution(measured.width, measured.height, params.resolution)) return false
  if (params.mode !== 'text_to_video' && params.mode !== 'image_to_video') return false
  return validAspectAndDuration(measured, params, sourceDimensions, VIDEO_RATIOS)
}

/** Kling 4.0 Flash 复刻仅支持 720p，排除 480p 与 1080p，覆盖 1280×720 及预期竖屏/方形像素。 */
function matchesKlingV4ReplicationResolution(width: number, height: number, resolution: unknown) {
  if (resolution !== '720p') return false
  const long = Math.max(width, height), short = Math.min(width, height)
  return short >= 700 && short <= 960 && long >= 720 && long <= 1408 && long / short <= 2.0
}

export function validKlingV4FlashReplicationVideoShape(
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>,
) {
  if (params.mode !== 'video_replication') return false
  if (!matchesKlingV4ReplicationResolution(measured.width, measured.height, params.resolution)) return false
  return validAspectAndDuration(measured, params, undefined, VIDEO_REPLICATION_RATIOS)
}

export function validFalVideoShape(
  model: unknown,
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>, sourceDimensions: unknown,
) {
  if (model === KLING_4_0_FLASH_REPLICATION_PROFILE.model) {
    return validKlingV4FlashReplicationVideoShape(measured, params)
  }
  if (model === KLING_4_5_PREVIEW_VIDEO_MODEL.model) return validKling45VideoShape(measured, params, sourceDimensions)
  if (model === HAPPY_WAN_VIDEO_MODEL.model || model === HAPPY_WAN_REPLICATION_PROFILE.model) {
    return validHappyWanVideoShape(measured, params, sourceDimensions)
  }
  return false
}
