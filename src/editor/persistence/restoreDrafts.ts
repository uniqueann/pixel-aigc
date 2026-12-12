import { Capability } from '@/types'
import type { VideoResolution } from '@shared/video-models'
import { VIDEO_REPLICATION_MODEL_ID } from '@shared/video-replication'
import type { ImageNode } from '@/editor/types'
import { IMAGE_SIZE_PRESETS } from '@/features/free-canvas/generation/config'
import type { ProjectSnapshot } from './types'

/** 已提交任务优先恢复实际请求，避免草稿与任务状态不一致。 */
export function restoreTaskDrafts(snapshot: ProjectSnapshot) {
  const { project, drafts } = snapshot
  const record = Object.values(snapshot.recoveries).find((item) => !item.applied && !item.abandoned)
  const placeholder = project.document.scenes.flatMap((scene) => scene.nodes).find((node) => node.type === 'generation')
  const job = placeholder?.type === 'generation' ? project.generations[placeholder.generationId] : undefined
  const request = record?.request ?? (job ? { capability: job.capability, params: job.input } : undefined)
  if (!request || !request.params || typeof request.params !== 'object') return drafts
  const params = request.params as { prompt?: string; size?: { width: number; height: number }; count?: number; durationSeconds?: number; sourceImageUrl?: string; sourceImageKey?: string; mode?: string; generateAudio?: boolean; enableThinking?: boolean; resolution?: '1k' | '2k' | '4k' | VideoResolution }
  if (params.mode === 'video_replication') {
    const recordedJob = record?.backendTaskId ? project.generations[`generation:${record.backendTaskId}`] : undefined
    const status = record ? recordedJob?.status : job?.status
    const stillActive = status ? status === 'pending' || status === 'queued' || status === 'processing' : !!record
    if (!stillActive || !drafts.videoReplication) return { ...drafts, derived: undefined }
    const modelProfileId = (record ? record.request.modelProfileId : job?.modelProfileId) ?? VIDEO_REPLICATION_MODEL_ID
    return { ...drafts, derived: undefined, videoReplication: { ...drafts.videoReplication, modelProfileId } }
  }
  const sourceId = record?.context.inputAssetIds[0] ?? job?.inputAssetIds[0]
  const source = sourceId ? project.assets[sourceId] : undefined
  if (source?.type === 'image' && (request.capability === Capability.Variation || params.mode === 'image_to_video' || params.sourceImageKey || params.sourceImageUrl)) {
    const currentSource = project.document.scenes.flatMap((scene) => scene.nodes).find((node): node is ImageNode => node.type === 'image' && node.assetId === source.id)
    const sourceNode: ImageNode = currentSource ?? drafts.derived?.sourceNode ?? {
      id: `restored-source:${source.id}`, type: 'image', assetId: source.id,
      x: 0, y: 0, width: Math.min(320, source.width), height: Math.min(320, source.height),
      rotation: 0, zIndex: 0, opacity: 1, visible: true, locked: false,
    }
    return { ...drafts, derived: {
      mode: request.capability === Capability.Variation ? 'variation' as const : 'image-to-video' as const,
      sourceNode, sourceAssetId: source.id, prompt: params.prompt ?? '', count: params.count ?? 4, durationSeconds: params.durationSeconds ?? 5,
      modelProfileId: record?.request.modelProfileId ?? drafts.derived?.modelProfileId,
      ...(request.capability === Capability.Variation
        ? { resolution: params.resolution as '1k' | '2k' | '4k' | undefined }
        : { videoResolution: params.resolution as VideoResolution | undefined }),
      generateAudio: params.generateAudio ?? drafts.derived?.generateAudio,
    } }
  }
  const mode = request.capability === Capability.TextToVideo ? 'text-to-video' : 'text-to-image'
  // 分辨率只改变像素数量，按比例还原预设，兼容缩放后取整的尺寸。
  const size = params.size
  const presetKey = size?.width && size.height
    ? IMAGE_SIZE_PRESETS.reduce((closest, preset) => (
      Math.abs(Math.log((preset.width / preset.height) / (size.width / size.height)))
        < Math.abs(Math.log((closest.width / closest.height) / (size.width / size.height))) ? preset : closest
    )).key
    : drafts[mode].presetKey
  return { ...drafts, derived: undefined, [mode]: {
    ...drafts[mode], prompt: params.prompt ?? '', presetKey, count: params.count ?? 1, durationSeconds: params.durationSeconds ?? 5,
    ...(record?.request.modelProfileId ? { modelProfileId: record.request.modelProfileId } : {}),
    ...(params.resolution ? mode === 'text-to-video'
      ? { videoResolution: params.resolution as VideoResolution }
      : { resolution: params.resolution as '1k' | '2k' | '4k' } : {}),
    ...(params.generateAudio !== undefined ? { generateAudio: params.generateAudio } : {}),
    ...(mode === 'text-to-image' && params.enableThinking !== undefined ? { enableThinking: params.enableThinking } : {}),
  } }
}
