import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '@/editor/store'
import { DEMO_IMAGE_ASSET } from '@/editor/services/demoImageAsset'
import { ensureFreeCanvasContent } from '@/features/free-canvas/initialize'
import { calculateInitialImageNode } from '@/features/free-canvas/geometry'
import { buildVideoReplicationRequest } from '@/features/free-canvas/generation/requestBuilder'
import { Capability } from '@/types'
import { HAPPY_WAN_REPLICATION_PROFILE, KLING_4_0_FLASH_REPLICATION_PROFILE } from '@shared/video-models'
import { VIDEO_REPLICATION_MODEL_ID } from '@shared/video-replication'
import { defaultDrafts, type ProjectSnapshot } from './types'
import { parseSnapshot, persistableSnapshot, restoreHistoryCommands, serializeSnapshot } from './snapshot'
import { restoreTaskDrafts } from './restoreDrafts'

let snapshot: ProjectSnapshot
beforeEach(() => {
  useEditorStore.setState({ project: null })
  ensureFreeCanvasContent()
  // 快照用例需要一个图片节点与素材：显式构造，不再依赖产品里的示例图注入。
  const state = useEditorStore.getState()
  const scene = state.project!.document.scenes[0]
  state.registerAsset(DEMO_IMAGE_ASSET)
  state.addNode(scene.id, calculateInitialImageNode(DEMO_IMAGE_ASSET, scene))
  snapshot = { schemaVersion: 1, project: structuredClone(useEditorStore.getState().project!), drafts: defaultDrafts(), recoveries: {} }
})

describe('项目快照校验与迁移', () => {
  it('往返保留复刻草稿中的模型与帧率，任务恢复优先使用原请求模型', () => {
    const modelId = HAPPY_WAN_REPLICATION_PROFILE.id
    snapshot.drafts.videoReplication = {
      ownerId: 'actor', prompt: '商品展示', ratio: '9:16', durationSeconds: 7, modelProfileId: modelId,
      reference: { key: 'reference', name: '参考片', width: 720, height: 1280, durationSeconds: 7, frameRate: 30,
        retentionExpiresAt: '2030-01-01T00:00:00.000Z' },
    }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts.videoReplication).toEqual(snapshot.drafts.videoReplication)
    restored.drafts.videoReplication!.modelProfileId = VIDEO_REPLICATION_MODEL_ID
    restored.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', modelProfileId: modelId, priceVersion: 'happy-wan-replication-quote',
        params: { mode: 'video_replication', prompt: '', ratio: '9:16', durationSeconds: 7, size: { width: 720, height: 1280 },
          sourceImageKey: 'product', referenceVideoKey: 'reference', count: 1, resolution: '720p', generateAudio: false } },
      context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false,
    }
    expect(restoreTaskDrafts(parseSnapshot(serializeSnapshot(restored))).videoReplication?.modelProfileId).toBe(modelId)
    delete restored.recoveries.request.request.modelProfileId
    expect(restoreTaskDrafts(parseSnapshot(serializeSnapshot(restored))).videoReplication?.modelProfileId).toBe(VIDEO_REPLICATION_MODEL_ID)
    delete restored.drafts.videoReplication!.modelProfileId
    delete restored.drafts.videoReplication!.reference!.frameRate
    expect(parseSnapshot(serializeSnapshot(restored)).drafts.videoReplication).toEqual(restored.drafts.videoReplication)
  })

  it('Kling 4.0 Flash 复刻恢复任务接受 generateAudio:true 并拒绝 false，Silent 模型仍拒绝 true', () => {
    const klingId = KLING_4_0_FLASH_REPLICATION_PROFILE.id
    const makeReplicaSnapshot = (modelProfileId: string, generateAudio: boolean) => {
      const next = structuredClone(snapshot)
      next.drafts.videoReplication = { ownerId: 'actor', prompt: '', ratio: '16:9', durationSeconds: 5, modelProfileId }
      next.recoveries.request = {
        projectId: next.project.id, sceneId: next.project.document.activeSceneId,
        request: {
          capability: Capability.TextToVideo, requestId: 'request', modelProfileId, priceVersion: 'quote',
          params: { mode: 'video_replication', prompt: '', ratio: '16:9', durationSeconds: 5, size: { width: 1280, height: 720 },
            sourceImageKey: 'product', referenceVideoKey: 'reference', count: 1, resolution: '720p', generateAudio },
        },
        context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false,
      }
      return next
    }
    const validKling = parseSnapshot(serializeSnapshot(makeReplicaSnapshot(klingId, true)))
    expect(restoreTaskDrafts(validKling).videoReplication?.modelProfileId).toBe(klingId)
    expect(() => parseSnapshot(makeReplicaSnapshot(klingId, false))).toThrow('视频复刻任务参数无效')
    expect(() => parseSnapshot(makeReplicaSnapshot(VIDEO_REPLICATION_MODEL_ID, true))).toThrow('视频复刻任务参数无效')
    expect(() => parseSnapshot(makeReplicaSnapshot(HAPPY_WAN_REPLICATION_PROFILE.id, true))).toThrow('视频复刻任务参数无效')
  })

  it.each(['failed', 'cancelled', 'succeeded'] as const)('终态复刻任务 %s 不覆盖用户之后选择的模型', status => {
    const scene = snapshot.project.document.scenes[0]
    const request = buildVideoReplicationRequest('reference', '原任务', '9:16', 5, {
      modelProfileId: VIDEO_REPLICATION_MODEL_ID, priceVersion: 'seedance-replication-quote',
    })
    const generationId = 'generation:old-task'
    const timestamp = '2026-12-12T03:00:00.000Z'
    snapshot.project.generations[generationId] = { id: generationId, backendTaskId: 'old-task', status,
      capability: Capability.TextToVideo, modelProfileId: request.modelProfileId, input: request.params,
      inputAssetIds: [], outputAssetIds: [], createdAt: timestamp, updatedAt: timestamp }
    scene.nodes.push({ id: 'old-placeholder', type: 'generation', generationId, x: 0, y: 0, width: 100, height: 100,
      rotation: 0, opacity: 1, zIndex: 1, visible: true, locked: false })
    const modelProfileId = HAPPY_WAN_REPLICATION_PROFILE.id
    snapshot.drafts.videoReplication = { ownerId: 'actor', prompt: '新草稿', ratio: '1:1', durationSeconds: 7, modelProfileId }
    expect(restoreTaskDrafts(snapshot).videoReplication?.modelProfileId).toBe(modelProfileId)

    snapshot.recoveries[request.requestId] = { projectId: snapshot.project.id, sceneId: scene.id, request,
      backendTaskId: 'old-task', context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false },
      placements: [], replacedPlaceholderIds: [], applied: false }
    expect(restoreTaskDrafts(snapshot).videoReplication?.modelProfileId).toBe(modelProfileId)
  })

  it('H3 档位独立保存在视频草稿中，导入导出不影响图片分辨率', () => {
    snapshot.drafts['text-to-video'] = { ...snapshot.drafts['text-to-video'], modelProfileId: 'minimax-h3', videoResolution: '2k', durationSeconds: 10, generateAudio: true }
    snapshot.drafts['text-to-image'].resolution = '4k'
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts['text-to-video']).toEqual(snapshot.drafts['text-to-video'])
    expect(restored.drafts['text-to-image'].resolution).toBe('4k')
    const broken = JSON.parse(serializeSnapshot(snapshot))
    broken.drafts['text-to-video'].videoResolution = '4k'
    expect(() => parseSnapshot(broken)).toThrow('视频草稿分辨率无效')
  })
  it('完整保存节点变换、视口、草稿和内嵌图片，往返保持一致', () => {
    const scene = snapshot.project.document.scenes[0]
    scene.nodes[0] = { ...scene.nodes[0], rotation: 37, x: -120, y: 600, opacity: 0.7, zIndex: 4 }
    scene.viewport = { zoom: 0.7, panX: 80, panY: -200 }
    snapshot.drafts['text-to-image'].prompt = '未提交的草稿'
    expect(parseSnapshot(serializeSnapshot(snapshot))).toEqual({ ...snapshot, history: { undo: [], redo: [] } })
  })

  it('迁移裸项目时使用空草稿与保守恢复记录', () => {
    expect(parseSnapshot(snapshot.project)).toEqual(snapshot)
  })

  it('旧版草稿不强制写入模型或分辨率，新版字段保持第一版快照兼容', () => {
    const legacy = parseSnapshot(serializeSnapshot(snapshot))
    expect(legacy.schemaVersion).toBe(1)
    expect(legacy.drafts['text-to-image'].modelProfileId).toBeUndefined()
    expect(legacy.drafts['text-to-image'].resolution).toBeUndefined()
    snapshot.drafts['text-to-image'] = { ...snapshot.drafts['text-to-image'], modelProfileId: 'chosen-model', resolution: '4k' }
    expect(parseSnapshot(serializeSnapshot(snapshot)).drafts['text-to-image']).toEqual(snapshot.drafts['text-to-image'])
  })

  it('文生图草稿记住自动扩写，非法值会被拒绝', () => {
    snapshot.drafts['text-to-image'] = { ...snapshot.drafts['text-to-image'], enableThinking: true }
    expect(parseSnapshot(serializeSnapshot(snapshot)).drafts['text-to-image'].enableThinking).toBe(true)
    const broken = JSON.parse(serializeSnapshot(snapshot)) as { drafts: { 'text-to-image': { enableThinking: unknown } } }
    broken.drafts['text-to-image'].enableThinking = 'yes'
    expect(() => parseSnapshot(broken)).toThrow('自动扩写设置无效')
  })

  it('视频恢复保留声音与 720p 配置，图生视频只靠对象键即可恢复派生侧栏', () => {
    const source = snapshot.project.document.scenes[0].nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts['text-to-video'] = { ...snapshot.drafts['text-to-video'], resolution: '720p', generateAudio: true }
    snapshot.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', modelProfileId: 'seedance-2-0-fast', priceVersion: 'seedance-fast-720p-v1',
        params: { mode: 'image_to_video', prompt: '镜头推进', sourceImageKey: 'owned-source', ratio: 'adaptive', size: { width: 600, height: 400 }, count: 1, resolution: '720p', durationSeconds: 10, generateAudio: true } },
      context: { inputAssetIds: [source.assetId], autoRetryRemaining: 0, automaticRetry: false },
      placements: [], replacedPlaceholderIds: [], applied: false,
    }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts['text-to-video']).toMatchObject({ resolution: '720p', generateAudio: true })
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ mode: 'image-to-video', videoResolution: '720p', durationSeconds: 10, generateAudio: true, sourceAssetId: source.assetId })
  })
  it('H3 派生草稿的模型、2K 和声音经 JSON 往返及任务恢复保留', () => {
    const source = snapshot.project.document.scenes[0].nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts.derived = { mode: 'image-to-video', sourceNode: source, sourceAssetId: source.assetId,
      prompt: '保持商品构图，镜头推进', count: 1, durationSeconds: 10, modelProfileId: 'minimax-h3', videoResolution: '2k', generateAudio: true }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts.derived).toEqual(snapshot.drafts.derived)
    restored.recoveries.request = { projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', modelProfileId: 'minimax-h3', priceVersion: 'minimax-h3-video-v1',
        params: { mode: 'image_to_video', prompt: '原任务', sourceImageKey: 'owned-source', ratio: 'adaptive', size: { width: 800, height: 1000 }, count: 1, resolution: '2k', durationSeconds: 10, generateAudio: true } },
      context: { inputAssetIds: [source.assetId], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false }
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ prompt: '原任务', videoResolution: '2k', modelProfileId: 'minimax-h3', generateAudio: true })
  })
  it('HappyWan 1080p 草稿与恢复任务经 JSON 往返保留', () => {
    const source = snapshot.project.document.scenes[0].nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts['text-to-video'] = { ...snapshot.drafts['text-to-video'], modelProfileId: 'happy-wan',
      videoResolution: '1080p', durationSeconds: 10, generateAudio: true }
    snapshot.drafts.derived = { mode: 'image-to-video', sourceNode: source, sourceAssetId: source.assetId,
      prompt: '镜头推进', count: 1, durationSeconds: 5, modelProfileId: 'happy-wan', videoResolution: '1080p', generateAudio: false }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts['text-to-video']).toEqual(snapshot.drafts['text-to-video'])
    expect(restored.drafts.derived).toEqual(snapshot.drafts.derived)
    restored.recoveries.request = { projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', modelProfileId: 'happy-wan', priceVersion: 'happy-wan-video-v1',
        params: { mode: 'image_to_video', prompt: '原任务', sourceImageKey: 'owned-source', ratio: 'adaptive', size: { width: 800, height: 1000 }, count: 1, resolution: '1080p', durationSeconds: 5, generateAudio: true } },
      context: { inputAssetIds: [source.assetId], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false }
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ modelProfileId: 'happy-wan', videoResolution: '1080p', durationSeconds: 5 })
  })
  it('Kling 4.5 Preview 480p/1080p 草稿与恢复任务经 JSON 往返保留', () => {
    const source = snapshot.project.document.scenes[0].nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts['text-to-video'] = { ...snapshot.drafts['text-to-video'], modelProfileId: 'kling-4-5-preview',
      videoResolution: '480p', durationSeconds: 10, generateAudio: true }
    snapshot.drafts.derived = { mode: 'image-to-video', sourceNode: source, sourceAssetId: source.assetId,
      prompt: '镜头推进', count: 1, durationSeconds: 5, modelProfileId: 'kling-4-5-preview', videoResolution: '1080p', generateAudio: true }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.drafts['text-to-video']).toEqual(snapshot.drafts['text-to-video'])
    expect(restored.drafts.derived).toEqual(snapshot.drafts.derived)
    restored.recoveries.request = { projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', modelProfileId: 'kling-4-5-preview', priceVersion: 'kling-4-5-preview-video-v1',
        params: { mode: 'image_to_video', prompt: '原任务', sourceImageKey: 'owned-source', ratio: 'adaptive', size: { width: 800, height: 1000 }, count: 1, resolution: '480p', durationSeconds: 5, generateAudio: true } },
      context: { inputAssetIds: [source.assetId], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false }
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ modelProfileId: 'kling-4-5-preview', videoResolution: '480p', durationSeconds: 5, generateAudio: true })
  })

  it.each([{ modelProfileId: '' }, { resolution: '8k' }])('拒绝无效的文生图草稿配置 %j', (invalid) => {
    Object.assign(snapshot.drafts['text-to-image'], invalid)
    expect(() => parseSnapshot(snapshot)).toThrow()
  })

  it.each([
    ['1:1', 2048, 2048], ['4:3', 2048, 1536], ['3:4', 1536, 2048],
    ['16:9', 4096, 2304], ['9:16', 2304, 4096], ['4:3', 1365, 1024],
  ])('恢复高分辨率文生图时按比例还原 %s，并优先使用已提交模型和分辨率', (presetKey, width, height) => {
    snapshot.drafts['text-to-image'] = { ...snapshot.drafts['text-to-image'], modelProfileId: 'old-model', resolution: '1k' }
    snapshot.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToImage, requestId: 'request', modelProfileId: 'chosen-model',
        params: { prompt: '真实文生图', size: { width: Number(width), height: Number(height) }, count: 2, resolution: '4k', enableThinking: true } },
      context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false },
      placements: [], replacedPlaceholderIds: [], applied: false,
    }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.recoveries.request).toEqual(snapshot.recoveries.request)
    expect(restoreTaskDrafts(restored)['text-to-image']).toMatchObject({
      prompt: '真实文生图', presetKey, count: 2, modelProfileId: 'chosen-model', resolution: '4k', enableThinking: true,
    })
  })

  it('旧文生图恢复请求没有新字段时，保留项目草稿中的模型和分辨率', () => {
    snapshot.drafts['text-to-image'] = { ...snapshot.drafts['text-to-image'], modelProfileId: 'chosen-model', resolution: '2k', enableThinking: true }
    snapshot.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToImage, requestId: 'request', params: { prompt: '旧任务', size: { width: 1024, height: 768 }, count: 1 } },
      context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false },
      placements: [], replacedPlaceholderIds: [], applied: false,
    }
    expect(restoreTaskDrafts(parseSnapshot(snapshot))['text-to-image']).toMatchObject({
      prompt: '旧任务', presetKey: '4:3', modelProfileId: 'chosen-model', resolution: '2k', enableThinking: true,
    })
    Object.assign(snapshot.recoveries.request.request.params, { resolution: '8k' })
    expect(() => parseSnapshot(snapshot)).toThrow('任务恢复分辨率无效')
  })

  it('保留主动清空的画布，不重新插入示例', () => {
    snapshot.project.document.scenes[0].nodes = []
    useEditorStore.getState().loadProject(parseSnapshot(snapshot).project)
    ensureFreeCanvasContent()
    expect(useEditorStore.getState().project?.document.scenes[0].nodes).toEqual([])
  })

  it.each(['blob:lost', 'javascript:alert(1)', 'file:///tmp/private.png', 'data:text/html,test'])('拒绝不可恢复的媒体地址 %s', (url) => {
    snapshot.project.assets[DEMO_IMAGE_ASSET.id].url = url
    expect(() => parseSnapshot(snapshot)).toThrow('媒体地址不可恢复')
  })

  it('拒绝未来版本、非法尺寸、重复节点和悬空引用', () => {
    expect(() => parseSnapshot({ ...snapshot, schemaVersion: 2 })).toThrow('版本')
    const scene = snapshot.project.document.scenes[0]
    scene.width = NaN
    expect(() => parseSnapshot(snapshot)).toThrow('数值')
    scene.width = 1280
    scene.nodes.push({ ...scene.nodes[0] })
    expect(() => parseSnapshot(snapshot)).toThrow('重复')
    scene.nodes.pop()
    snapshot.project.assets = {}
    expect(() => parseSnapshot(snapshot)).toThrow('素材')
  })

  it('拒绝可被恢复按钮直接提交的空提示词', () => {
    snapshot.recoveries.request = {
      projectId: snapshot.project.id,
      sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToImage, requestId: 'request', params: { prompt: '  ', size: { width: 1024, height: 1024 }, count: 1 } },
      context: { inputAssetIds: [], autoRetryRemaining: 0, automaticRetry: false },
      placements: [{ x: 0, y: 0, width: 320, height: 320 }],
      replacedPlaceholderIds: [], applied: false,
    }
    expect(() => parseSnapshot(snapshot)).toThrow('提示词')
  })

  it('恢复提交中的派生参数和源节点快照，不依赖源节点还在画布上', () => {
    const source = snapshot.project.document.scenes[0].nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts.derived = { mode: 'image-to-video', sourceAssetId: source.assetId, sourceNode: source, prompt: '旧草稿', count: 1, durationSeconds: 5 }
    snapshot.project.document.scenes[0].nodes = []
    snapshot.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.TextToVideo, requestId: 'request', params: { sourceImageUrl: DEMO_IMAGE_ASSET.url, prompt: '镜头推进', size: { width: 1280, height: 960 }, count: 1, durationSeconds: 10 } },
      context: { inputAssetIds: [source.assetId], autoRetryRemaining: 0, automaticRetry: true },
      placements: [{ x: 1400, y: 0, width: 320, height: 240 }], replacedPlaceholderIds: [], applied: false,
    }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.recoveries.request.context.autoRetryRemaining).toBe(0)
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ prompt: '镜头推进', durationSeconds: 10, sourceNode: source })
  })

  it('兼容仅含对象键的真实裂变，完整保留模型、分辨率、账号和草稿', () => {
    const node = snapshot.project.document.scenes[0].nodes[0]
    if (node.type !== 'image') throw new Error('测试数据类型错误')
    snapshot.drafts.derived = { mode: 'variation', sourceAssetId: node.assetId, sourceNode: node, prompt: '旧描述', count: 4, durationSeconds: 5, modelProfileId: 'old-model', resolution: '1k' }
    snapshot.recoveries.request = {
      ownerId: '11111111-1111-4111-8111-111111111111', projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.Variation, requestId: 'request', modelProfileId: 'chosen-model', params: { sourceImageKey: 'owned-key', resolution: '2k', sourceWidth: 1280, sourceHeight: 960, size: { width: 2048, height: 1536 }, count: 2, prompt: '柔和光线' } },
      context: { inputAssetIds: [node.assetId], autoRetryRemaining: 0, automaticRetry: false }, placements: [], replacedPlaceholderIds: [], applied: false,
    }
    const restored = parseSnapshot(serializeSnapshot(snapshot))
    expect(restored.recoveries.request).toEqual(snapshot.recoveries.request)
    expect(restoreTaskDrafts(restored).derived).toMatchObject({ modelProfileId: 'chosen-model', resolution: '2k', count: 2, prompt: '柔和光线' })
  })

  it('私有图片存档只依赖对象键，不保存签名过期时间或运行时地址', () => {
    const asset = snapshot.project.assets[DEMO_IMAGE_ASSET.id]
    asset.objectKey = 'owned-key'
    asset.url = 'https://images.example/temporary?signature=expired'
    asset.accessExpiresAt = 100
    const persisted = persistableSnapshot(snapshot)
    expect(persisted.project.assets[asset.id]).toMatchObject({ objectKey: 'owned-key', url: `/__aigc_asset__/${encodeURIComponent(asset.id)}` })
    expect(persisted.project.assets[asset.id].accessExpiresAt).toBeUndefined()
    expect(asset.url).toContain('signature=expired')
    expect(parseSnapshot(serializeSnapshot(persisted))).toEqual(persisted)
  })

  it('导出 JSON 对云端/资产图片只保留引用，本地图只内嵌一份', () => {
    const local = structuredClone(DEMO_IMAGE_ASSET)
    local.id = 'asset-local'
    local.name = 'mug.jpg'
    const owned = structuredClone(DEMO_IMAGE_ASSET)
    owned.id = 'asset-owned'
    owned.name = '资产图片'
    owned.objectKey = 'owned-result'
    owned.url = `data:image/png;base64,${'A'.repeat(12000)}`
    snapshot.project.assets = { [local.id]: local, [owned.id]: owned }
    const localNode = { ...snapshot.project.document.scenes[0].nodes[0], id: 'node-local', assetId: local.id }
    const ownedNode = { ...snapshot.project.document.scenes[0].nodes[0], id: 'node-owned', assetId: owned.id }
    snapshot.project.document.scenes[0].nodes = [localNode, ownedNode]
    snapshot.recoveries.request = {
      projectId: snapshot.project.id, sceneId: snapshot.project.document.activeSceneId,
      request: { capability: Capability.Variation, requestId: 'request', params: { sourceImageUrl: owned.url, sourceImageKey: 'owned-result', resolution: '2k', size: { width: 1024, height: 1024 }, count: 1 } },
      context: { inputAssetIds: [owned.id], autoRetryRemaining: 0, automaticRetry: false },
      placements: [], replacedPlaceholderIds: [], applied: false,
    }
    const json = serializeSnapshot(snapshot)
    expect(json).not.toContain('A'.repeat(12000))
    expect(json).toContain(`/__aigc_asset__/${encodeURIComponent(owned.id)}`)
    expect(json).toContain(local.url)
    expect(json.split(local.url).length - 1).toBe(1)
    const restored = parseSnapshot(json)
    expect(restored.project.assets[local.id].url).toBe(local.url)
    expect(restored.project.assets[owned.id]).toMatchObject({ objectKey: 'owned-result', url: `/__aigc_asset__/${encodeURIComponent(owned.id)}` })
    expect(restored.project.document.scenes[0].nodes.map(node => node.id)).toEqual(['node-local', 'node-owned'])
  })

  it('有界撤销历史可随快照往返，且不把已存档图片再内嵌一份', () => {
    const node = snapshot.project.document.scenes[0].nodes[0]
    const asset = snapshot.project.assets[DEMO_IMAGE_ASSET.id]
    snapshot.history = {
      undo: [{ type: 'insert-generated', id: 'cmd-1', sceneId: snapshot.project.document.activeSceneId, asset, node }],
      redo: [],
    }
    const persisted = persistableSnapshot(snapshot)
    expect(persisted.history?.undo[0]).toMatchObject({ type: 'insert-generated', id: 'cmd-1' })
    if (persisted.history?.undo[0].type === 'insert-generated') {
      expect(persisted.history.undo[0].asset.url).toBe(`/__aigc_asset__/${encodeURIComponent(asset.id)}`)
    }
    expect(parseSnapshot(serializeSnapshot(persisted)).history?.undo).toHaveLength(1)
  })

  it('重复字节只保留一份，云端图不内嵌，无人引用的素材在导出时丢弃，撤销仍能恢复', () => {
    const scene = snapshot.project.document.scenes[0]
    const source = scene.nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    const payloadC = `data:image/jpeg;base64,${'C'.repeat(2000)}`
    const payloadD = `data:image/jpeg;base64,${'D'.repeat(1500)}`
    const payloadB = `data:image/jpeg;base64,${'B'.repeat(1800)}`
    const payloadRemoved = 'data:image/png;base64,removed-unique'
    const image = (id: string, url: string, objectKey?: string) => ({
      id, name: id, type: 'image' as const, source: 'upload' as const, createdAt: '2026-01-01T00:00:00.000Z',
      width: 40, height: 30, mimeType: 'image/jpeg', url, ...(objectKey ? { objectKey } : {}),
    })
    const node = (id: string, assetId: string, x: number) => ({ ...source, id, assetId, name: id, x, y: 20 })
    const removed = node('node-removed', 'asset-removed', 12)
    snapshot.project.assets = {
      'asset-a': image('asset-a', payloadC),
      'asset-b': image('asset-b', payloadC),
      'asset-cloud': image('asset-cloud', payloadB, 'generated/demo/0.jpg'),
      'asset-orphan': { ...image('asset-orphan', payloadD), generationId: 'gen-stale' },
      'asset-removed': image('asset-removed', payloadRemoved),
    }
    snapshot.project.generations = {
      'gen-stale': {
        id: 'gen-stale', capability: Capability.Variation, status: 'succeeded', input: {},
        inputAssetIds: [], outputAssetIds: ['asset-orphan'], createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      },
    }
    scene.nodes = [node('node-a', 'asset-a', 10), node('node-b', 'asset-b', 80), node('node-cloud', 'asset-cloud', 160)]
    snapshot.history = {
      undo: [{ type: 'remove-node', id: 'cmd-remove', sceneId: scene.id, nodeId: removed.id, removedNode: removed }],
      redo: [],
    }
    const json = serializeSnapshot(snapshot)
    expect(json.split(payloadC).length - 1).toBe(1)
    expect(json).not.toContain(payloadD)
    expect(json).not.toContain(payloadB)
    expect(json.split(payloadRemoved).length - 1).toBe(1)
    expect(json).toContain('generated/demo/0.jpg')
    expect(json).toContain(`/__aigc_asset__/${encodeURIComponent('asset-cloud')}`)
    expect(json).not.toContain('gen-stale')
    const restored = parseSnapshot(json)
    expect(restored.project.assets['asset-a'].url).toBe(payloadC)
    expect(restored.project.assets['asset-b'].url).toBe(payloadC)
    expect(restored.project.assets['asset-orphan']).toBeUndefined()
    expect(restored.project.assets['asset-cloud']).toMatchObject({ objectKey: 'generated/demo/0.jpg', url: `/__aigc_asset__/${encodeURIComponent('asset-cloud')}` })
    expect(restored.project.document.scenes[0].nodes.map(item => ({ id: item.id, x: item.x, y: item.y }))).toEqual([
      { id: 'node-a', x: 10, y: 20 },
      { id: 'node-b', x: 80, y: 20 },
      { id: 'node-cloud', x: 160, y: 20 },
    ])
    expect(serializeSnapshot(restored)).toBe(json)
    useEditorStore.getState().loadProject(restored.project)
    const history = restoreHistoryCommands(restored.history, restored.project.assets)
    useEditorStore.getState().restoreHistory(history.undo, history.redo)
    useEditorStore.getState().undo()
    expect(useEditorStore.getState().project?.document.scenes[0].nodes.some(item => item.id === 'node-removed')).toBe(true)
    expect(useEditorStore.getState().project?.assets['asset-orphan']).toBeUndefined()
  })

  it('超过 40 条的历史不再保留更早命令独占的素材', () => {
    const scene = snapshot.project.document.scenes[0]
    const source = scene.nodes[0]
    if (source.type !== 'image') throw new Error('测试数据类型错误')
    const commands = Array.from({ length: 41 }, (_, index) => {
      const id = `old-asset-${index}`
      snapshot.project.assets[id] = {
        id, name: id, type: 'image', source: 'upload', createdAt: '2026-01-01T00:00:00.000Z',
        width: 20, height: 20, mimeType: 'image/png', url: `data:image/png;base64,old-${index}`,
      }
      return {
        type: 'remove-node' as const,
        id: `cmd-${index}`,
        sceneId: scene.id,
        nodeId: `old-node-${index}`,
        removedNode: { ...source, id: `old-node-${index}`, assetId: id },
      }
    })
    snapshot.history = { undo: commands, redo: [] }
    const persisted = persistableSnapshot(snapshot)
    expect(persisted.history?.undo).toHaveLength(40)
    expect(persisted.project.assets['old-asset-0']).toBeUndefined()
    expect(persisted.project.assets['old-asset-1']).toBeDefined()
    expect(persisted.project.assets[DEMO_IMAGE_ASSET.id]).toBeDefined()
  })
})
