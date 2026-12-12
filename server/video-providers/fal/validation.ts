import { VIDEO_RATIOS } from '../../../shared/video-models.js'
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

export function validHappyWanVideoShape(
  measured: { width: number; height: number; durationSeconds: number },
  params: Record<string, unknown>, sourceDimensions: unknown,
) {
  const { width, height, durationSeconds } = measured
  if (![width, height, durationSeconds, Number(params.durationSeconds)].every(value => Number.isFinite(value) && value > 0)
    || Math.abs(durationSeconds - Number(params.durationSeconds)) > .5) return false
  if (!matchesResolution(width, height, params.resolution)) return false
  if (params.mode === 'image_to_video') {
    const source = sourceDimensions as { width?: unknown; height?: unknown } | undefined
    if (!source || typeof source.width !== 'number' || typeof source.height !== 'number'
      || !Number.isFinite(source.width) || !Number.isFinite(source.height) || source.width <= 0 || source.height <= 0) return false
    return Math.abs((width / height) / (source.width / source.height) - 1) <= .05
  }
  const replication = params.mode === 'video_replication'
  if ((replication && params.resolution !== '720p') || (!replication && params.mode !== 'text_to_video')) return false
  const ratio = (replication ? VIDEO_REPLICATION_RATIOS : VIDEO_RATIOS).find(value => value === params.ratio)
  if (!ratio) return false
  const [ratioWidth, ratioHeight] = ratio.split(':').map(Number)
  return Math.abs((width / height) / (ratioWidth / ratioHeight) - 1) <= .04
}
