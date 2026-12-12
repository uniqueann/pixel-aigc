import type { VideoReference, VideoReplicationRatio } from '@shared/video-replication'
import type { SerializedEditorCommand } from '@/editor/commands'
import type { ImageNode, PixelProject } from '@/editor/types'
import type { CanvasGenerationRequest } from '@/features/free-canvas/generation/requestBuilder'
import type { GenerationPlacement } from '@/features/free-canvas/geometry'

export interface GenerationContext {
  inputAssetIds: string[]
  referenceLabel?: string
  parentGenerationId?: string
  retryOfGenerationId?: string
  autoRetryRemaining: number
  automaticRetry: boolean
}

export interface GenerationRecovery {
  ownerId?: string
  projectId: string
  sceneId: string
  request: CanvasGenerationRequest
  context: GenerationContext
  placements: GenerationPlacement[]
  replacedPlaceholderIds: string[]
  backendTaskId?: string
  applied: boolean
  abandoned?: boolean
}

export interface GenerationDraft {
  prompt: string
  presetKey: string
  count: number
  durationSeconds: number
  modelProfileId?: string
  resolution?: '1k' | '2k' | '4k' | '720p'
  generateAudio?: boolean
  /** 视频档位独立保存，避免与文生图的分辨率偏好混用。 */
  videoResolution?: import('@shared/video-models').VideoResolution
  /** 文生图千问「自动扩写」。未设置视为关闭。 */
  enableThinking?: boolean
}

export interface VideoReplicationDraft {
  ownerId: string
  prompt: string
  ratio: VideoReplicationRatio
  durationSeconds: number
  modelProfileId?: string
  reference?: VideoReference & { name: string; assetId?: string }
  productAssetId?: string
}

export interface CanvasDrafts {
  videoReplication?: VideoReplicationDraft
  'text-to-image': GenerationDraft
  'text-to-video': GenerationDraft
  derived?: {
    mode: 'variation' | 'image-to-video'
    sourceNode: ImageNode
    sourceAssetId: string
    prompt: string
    count: number
    durationSeconds: number
    modelProfileId?: string
    resolution?: '1k' | '2k' | '4k' | '720p'
    videoResolution?: import('@shared/video-models').VideoResolution
    generateAudio?: boolean
  }
}

export interface ProjectHistory {
  undo: SerializedEditorCommand[]
  redo: SerializedEditorCommand[]
}

export interface ProjectSnapshot {
  cloud?: { revision: number; pending: boolean; conflict?: boolean }
  schemaVersion: 1
  project: PixelProject
  drafts: CanvasDrafts
  recoveries: Record<string, GenerationRecovery>
  history?: ProjectHistory
}

export function defaultDrafts(): CanvasDrafts {
  const draft = { prompt: '', presetKey: '1:1', count: 1, durationSeconds: 5 }
  return { 'text-to-image': { ...draft }, 'text-to-video': { ...draft } }
}
