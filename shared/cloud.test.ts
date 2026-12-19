import { describe, it, expect } from 'vitest'
import { canonicalizeDraftModelIds, projectWriteSchema, uploadSchema } from './cloud'
const draft = { prompt: '', presetKey: '1:1', count: 1, durationSeconds: 5 }
const project = { name: '测试', schemaVersion: 1, document: { version: 1, activeSceneId: 's', scenes: [{ id: 's', name: '场景', width: 100, height: 100, viewport: { zoom: 1, panX: 0, panY: 0 }, nodes: [] }] }, drafts: { 'text-to-image': draft, 'text-to-video': draft } }
describe('云端写入边界', () => {
  it('H3 视频草稿保留独立档位、时长和声音，不扩展云端视频资产', () => {
    const value = { ...draft, modelProfileId: 'minimax-h3', videoResolution: '2k', generateAudio: true, durationSeconds: 10 }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, 'text-to-video': value } }).drafts['text-to-video']).toEqual(value)
  })
  it('HappyWan 1080p 文生与图生草稿可完整往返', () => {
    const value = { ...draft, modelProfileId: 'happy-wan', videoResolution: '1080p', generateAudio: true, durationSeconds: 10 }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, 'text-to-video': value } }).drafts['text-to-video']).toEqual(value)
    const derived = { mode: 'image-to-video', sourceNode: { id: 'n', type: 'image', assetId: 'asset', x: 0, y: 0, width: 800, height: 1000, rotation: 0, zIndex: 0, opacity: 1, visible: true, locked: false },
      sourceAssetId: 'asset', prompt: '动态描述', count: 1, durationSeconds: 5, modelProfileId: 'happy-wan', videoResolution: '1080p', generateAudio: false }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, derived } }).drafts.derived).toEqual(derived)
  })
  it('Kling 4.5 Preview 480p/1080p 文生与图生草稿可完整往返，裂变拒绝 480p', () => {
    const value = { ...draft, modelProfileId: 'kling-4-5-preview', videoResolution: '480p', generateAudio: true, durationSeconds: 10 }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, 'text-to-video': value } }).drafts['text-to-video']).toEqual(value)
    const derived = { mode: 'image-to-video', sourceNode: { id: 'n', type: 'image', assetId: 'asset', x: 0, y: 0, width: 800, height: 1000, rotation: 0, zIndex: 0, opacity: 1, visible: true, locked: false },
      sourceAssetId: 'asset', prompt: '动态描述', count: 1, durationSeconds: 5, modelProfileId: 'kling-4-5-preview', videoResolution: '1080p', generateAudio: true }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, derived } }).drafts.derived).toEqual(derived)
    expect(projectWriteSchema.safeParse({ ...project, drafts: { ...project.drafts, derived: { ...derived, mode: 'variation', videoResolution: '480p' } } }).success).toBe(false)
  })
  it('H3 图生派生草稿保留视频参数，旧 Seedance 草稿兼容，裂变不接受视频档位', () => {
    const value = { mode: 'image-to-video', sourceNode: { id: 'n', type: 'image', assetId: 'asset', x: 0, y: 0, width: 800, height: 1000, rotation: 0, zIndex: 0, opacity: 1, visible: true, locked: false },
      sourceAssetId: 'asset', prompt: '动态描述', count: 1, durationSeconds: 10, modelProfileId: 'minimax-h3', videoResolution: '2k', generateAudio: true }
    expect(projectWriteSchema.parse({ ...project, drafts: { ...project.drafts, derived: value } }).drafts.derived).toEqual(value)
    expect(projectWriteSchema.safeParse({ ...project, drafts: { ...project.drafts, derived: { ...value, mode: 'variation' } } }).success).toBe(false)
    expect(projectWriteSchema.safeParse({ ...project, drafts: { ...project.drafts, derived: { ...value, modelProfileId: 'seedance-2-0-fast', videoResolution: undefined, resolution: '720p' } } }).success).toBe(true)
  })
  it('旧草稿可继续写入，文生图模型和分辨率随草稿完整保留', () => {
    const legacy = projectWriteSchema.parse(project)
    expect(legacy.drafts['text-to-image'].modelProfileId).toBeUndefined()
    expect(legacy.drafts['text-to-image'].resolution).toBeUndefined()
    const current = projectWriteSchema.parse({ ...project, drafts: {
      ...project.drafts,
      'text-to-image': { ...draft, modelProfileId: 'dragoncode:gpt-image-2', resolution: '4k' },
    } })
    expect(current.drafts['text-to-image']).toMatchObject({ modelProfileId: 'dragoncode:gpt-image-2', resolution: '4k' })
  })
  it('拒绝无效的文生图草稿模型和分辨率', () => {
    for (const invalid of [{ modelProfileId: '' }, { resolution: '8k' }]) {
      expect(projectWriteSchema.safeParse({ ...project, drafts: {
        ...project.drafts, 'text-to-image': { ...draft, ...invalid },
      } }).success).toBe(false)
    }
  })
  it('项目快照不能夹带任务、额度和所有者写入', () => {
    expect(projectWriteSchema.safeParse(project).success).toBe(true)
    for (const extra of [{ generations: {} }, { user_id: 'other' }, { credits: 999 }]) expect(projectWriteSchema.safeParse({ ...project,...extra }).success).toBe(false)
  })
  it('拒绝重复场景和不存在的活动场景', () => {
    expect(projectWriteSchema.safeParse({ ...project, document: { ...project.document, activeSceneId: 'missing' } }).success).toBe(false)
    expect(projectWriteSchema.safeParse({ ...project, document: { ...project.document, scenes: [...project.document.scenes,...project.document.scenes] } }).success).toBe(false)
  })
  it('画布草稿里的旧 Nano Banana id 收成渠道无关 id，再次执行不变', () => {
    const drafts = {
      'text-to-image': { ...draft, modelProfileId: 'openrouter:gemini-nano-banana-2.1' },
      'text-to-video': { ...draft, modelProfileId: 'seedance-2-0-fast' },
      videoReplication: { modelProfileId: 'kling-4-0-flash-video-replication' },
      derived: { modelProfileId: 'openrouter:gemini-nano-banana-2.1', prompt: '' },
    }
    const once = canonicalizeDraftModelIds(drafts)
    expect(once['text-to-image'].modelProfileId).toBe('gemini-nano-banana-2.1')
    expect(once['text-to-video'].modelProfileId).toBe('seedance-2-0-fast')
    expect(once.videoReplication.modelProfileId).toBe('kling-4-0-flash-video-replication')
    expect(once.derived.modelProfileId).toBe('gemini-nano-banana-2.1')
    expect(canonicalizeDraftModelIds(once)).toBe(once)
  })
  it('拒绝超限和非图片上传', () => {
    const input = { projectId: 'p', assetId: 'a', name: '图', mimeType: 'image/png', size: 100 }
    expect(uploadSchema.safeParse(input).success).toBe(true)
    expect(uploadSchema.safeParse({ ...input,size: 21 * 1024 * 1024 }).success).toBe(false)
    expect(uploadSchema.safeParse({ ...input,mimeType: 'image/svg+xml' }).success).toBe(false)
  })
})
