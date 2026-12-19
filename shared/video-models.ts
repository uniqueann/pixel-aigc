import { HAPPY_WAN_REPLICATION_MODEL_ID, KLING_4_0_FLASH_REPLICATION_MODEL_ID, VIDEO_REPLICATION_MODEL, VIDEO_REPLICATION_MODEL_ID, VIDEO_REPLICATION_RATIOS, type VideoReplicationPricing } from './video-replication.js'

export const VIDEO_RATIOS = ['1:1', '4:3', '3:4', '16:9', '9:16'] as const
export type VideoRatio = typeof VIDEO_RATIOS[number]
export type VideoMode = 'text_to_video' | 'image_to_video' | 'video_replication'
export type VideoPhase = 'submitting' | 'queued' | 'generating' | 'transferring'
export const VIDEO_RESOLUTIONS = ['480p', '720p', '768p', '1080p', '2k'] as const
export type VideoResolution = typeof VIDEO_RESOLUTIONS[number]
export type VideoProviderId = 'seedance' | 'ai-gateway' | 'fal'

export interface VideoModelProfile {
  id: string
  label: string
  provider: VideoProviderId
  vendor?: 'bytedance' | 'minimax' | 'alibaba' | 'kling'
  model: string
  resolution: VideoResolution
  resolutions?: readonly VideoResolution[]
  modes?: readonly VideoMode[]
  availableModes?: readonly VideoMode[]
  available?: boolean
  unavailableReason?: string | null
  durations: Array<5 | 10>
  ratios: readonly VideoRatio[]
  replicationPricing?: VideoReplicationPricing
  supportsAudio: boolean
  audioMode?: 'optional' | 'native'
  pricing: {
    version: string
    /** 兼容旧客户端，表示默认分辨率的报价。 */
    creditsPerVideo?: Record<5 | 10, number>
    creditsByResolution?: Partial<Record<VideoResolution, Record<5 | 10, number>>>
  }
}

export const SEEDANCE_VIDEO_MODEL = {
  id: 'seedance-2-0-fast', label: 'Seedance 2.0 fast', provider: 'seedance', vendor: 'bytedance',
  model: 'doubao-seedance-2-0-fast-260128', resolution: '720p', durations: [5, 10],
  resolutions: ['720p'], modes: ['text_to_video', 'image_to_video'],
  ratios: VIDEO_RATIOS, supportsAudio: true, audioMode: 'optional',
  pricing: { version: 'seedance-fast-720p-v1', creditsPerVideo: { 5: 50, 10: 100 } },
} satisfies VideoModelProfile

export const MINIMAX_H3_VIDEO_MODEL: VideoModelProfile = {
  id: 'minimax-h3', label: 'MiniMax H3', provider: 'ai-gateway', vendor: 'minimax',
  model: 'minimax/minimax-h3', resolution: '768p', resolutions: ['768p', '2k'],
  modes: ['text_to_video', 'image_to_video'], durations: [5, 10], ratios: VIDEO_RATIOS, supportsAudio: true, audioMode: 'native',
  pricing: { version: 'minimax-h3-video-v1', creditsPerVideo: { 5: 50, 10: 100 },
    creditsByResolution: { '768p': { 5: 50, 10: 100 }, '2k': { 5: 80, 10: 160 } } },
}

export const HAPPY_WAN_VIDEO_MODEL: VideoModelProfile = {
  id: 'happy-wan', label: 'HappyWan', provider: 'fal', vendor: 'alibaba',
  model: 'alibaba/happy-wan', resolution: '720p', resolutions: ['720p', '1080p'],
  modes: ['text_to_video', 'image_to_video'], durations: [5, 10], ratios: VIDEO_RATIOS, supportsAudio: true, audioMode: 'optional',
  pricing: { version: 'happy-wan-video-v1', creditsPerVideo: { 5: 60, 10: 120 },
    creditsByResolution: { '720p': { 5: 60, 10: 120 }, '1080p': { 5: 120, 10: 240 } } },
}

export const KLING_4_5_PREVIEW_VIDEO_MODEL: VideoModelProfile = {
  id: 'kling-4-5-preview', label: 'Kling 4.5 Preview', provider: 'fal', vendor: 'kling',
  model: 'kling/v4.5-preview', resolution: '480p', resolutions: ['480p', '1080p'],
  modes: ['text_to_video', 'image_to_video'], durations: [5, 10], ratios: VIDEO_RATIOS, supportsAudio: true, audioMode: 'native',
  pricing: { version: 'kling-4-5-preview-video-v1', creditsPerVideo: { 5: 30, 10: 60 },
    creditsByResolution: { '480p': { 5: 30, 10: 60 }, '1080p': { 5: 120, 10: 240 } } },
}
/** 保留旧模型的目录顺序，默认选择由画布显式决定。 */
export const VIDEO_MODELS = [SEEDANCE_VIDEO_MODEL, MINIMAX_H3_VIDEO_MODEL, HAPPY_WAN_VIDEO_MODEL, KLING_4_5_PREVIEW_VIDEO_MODEL] as const
export const VIDEO_REPLICATION_PROFILE: VideoModelProfile = {
  id: VIDEO_REPLICATION_MODEL_ID, label: 'Seedance 2.0 Fast', provider: 'ai-gateway', vendor: 'bytedance',
  model: VIDEO_REPLICATION_MODEL, resolution: '720p', durations: [], modes: ['video_replication'],
  ratios: VIDEO_REPLICATION_RATIOS, supportsAudio: false,
  pricing: { version: 'video-replication' },
}

export const HAPPY_WAN_REPLICATION_PROFILE: VideoModelProfile = {
  id: HAPPY_WAN_REPLICATION_MODEL_ID, label: HAPPY_WAN_VIDEO_MODEL.label, provider: 'fal', vendor: 'alibaba',
  model: 'alibaba/happy-wan/reference-to-video', resolution: '720p', durations: [], modes: ['video_replication'],
  ratios: VIDEO_REPLICATION_RATIOS, supportsAudio: false,
  pricing: { version: 'happy-wan-video-replication' },
}

export const KLING_4_0_FLASH_REPLICATION_PROFILE: VideoModelProfile = {
  id: KLING_4_0_FLASH_REPLICATION_MODEL_ID, label: 'Kling 4.0 Flash', provider: 'fal', vendor: 'kling',
  model: 'kling/v4/flash/reference-to-video', resolution: '720p', durations: [], modes: ['video_replication'],
  ratios: VIDEO_REPLICATION_RATIOS, supportsAudio: true, audioMode: 'native',
  pricing: { version: 'kling-4-0-flash-video-replication' },
}

export const VIDEO_REPLICATION_MODELS = [
  VIDEO_REPLICATION_PROFILE,
  HAPPY_WAN_REPLICATION_PROFILE,
  KLING_4_0_FLASH_REPLICATION_PROFILE,
] as const

export function videoModel(id: string | undefined) {
  return VIDEO_REPLICATION_MODELS.find(model => model.id === id) ?? VIDEO_MODELS.find(model => model.id === id)
}
export function videoModelModes(model: VideoModelProfile) { return model.modes ?? ['text_to_video', 'image_to_video'] as const }
export function videoModelAvailableForMode(model: VideoModelProfile | undefined, mode: VideoMode) {
  return !!model && videoModelModes(model).includes(mode) && model.available !== false
    && (model.availableModes === undefined || model.availableModes.includes(mode))
}
export function videoGenerateAudio(model: VideoModelProfile | undefined, requested?: boolean) {
  return model?.audioMode === 'native' || requested === true
}
export function videoModelResolutions(model: VideoModelProfile) { return model.resolutions ?? [model.resolution] }
export function videoModelCredits(model: VideoModelProfile | undefined, resolution: VideoResolution, duration: number) {
  if (!model || (duration !== 5 && duration !== 10) || !videoModelResolutions(model).includes(resolution)) return undefined
  const value = model.pricing.creditsByResolution
    ? model.pricing.creditsByResolution[resolution]?.[duration]
    : resolution === model.resolution ? model.pricing.creditsPerVideo?.[duration] : undefined
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

export interface VideoResultMetadata {
  durationSeconds: number
  sizeBytes: number
  hasAudio: boolean
  videoCodec: string
  audioCodec?: string
  posterKey?: string
  transferStartedAt?: string
  transferAttempts?: number
}

export interface VideoResult {
  url: string
  expiresAt?: number
  objectKey: string
  ordinal: number
  width: number
  height: number
  mimeType: 'video/mp4'
  durationSeconds: number
  sizeBytes: number
  hasAudio: boolean
  posterKey?: string
  retentionExpiresAt: string
}

export const VIDEO_RETENTION_MS = 30 * 24 * 60 * 60 * 1000
