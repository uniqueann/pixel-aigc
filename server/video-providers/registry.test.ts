import { describe, expect, it } from 'vitest'
import { HAPPY_WAN_REPLICATION_PROFILE, KLING_4_0_FLASH_REPLICATION_PROFILE, VIDEO_REPLICATION_PROFILE } from '../../shared/video-models.js'
import { videoReplicationPricing } from '../video-jobs/replication-pricing.js'
import { publicVideoModels, videoGenerationAvailable, videoModelAvailable } from './registry.js'

const env = { VIDEO_GENERATION_ENABLED: 'true', AI_GATEWAY_VIDEO_ENABLED: 'true', AI_GATEWAY_API_KEY: 'test-key',
  AIGC_DATABASE_URL: 'test-db', R2_ACCOUNT_ID: 'test', R2_ACCESS_KEY_ID: 'test', R2_SECRET_ACCESS_KEY: 'test', R2_BUCKET: 'test', VIDEO_CRON_SECRET: 'test' }
describe('独立视频模型开关', () => {
  it('没有 Ark 凭据仍可仅开放 H3 文生视频', () => {
    expect(videoModelAvailable('minimax-h3', 'text_to_video', env)).toBe(true)
    expect(videoGenerationAvailable('text_to_video', env)).toBe(true)
    expect(videoGenerationAvailable('image_to_video', env)).toBe(false)
    expect(videoModelAvailable('seedance-2-0-fast', 'text_to_video', env)).toBe(false)
    expect(publicVideoModels(env)[1]).toMatchObject({ available: true, availableModes: ['text_to_video'], audioMode: 'native' })
  })
  it('图生必须同时打开三层开关，关闭图生不影响文生', () => {
    const enabled = { ...env, AI_GATEWAY_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(videoGenerationAvailable('image_to_video', enabled)).toBe(true)
    expect(publicVideoModels(enabled)[1].availableModes).toEqual(['text_to_video', 'image_to_video'])
    for (const key of ['VIDEO_GENERATION_ENABLED', 'AI_GATEWAY_VIDEO_ENABLED', 'AI_GATEWAY_IMAGE_TO_VIDEO_ENABLED']) {
      expect(videoGenerationAvailable('image_to_video', { ...enabled, [key]: 'false' })).toBe(false)
    }
    expect(videoGenerationAvailable('text_to_video', { ...enabled, AI_GATEWAY_IMAGE_TO_VIDEO_ENABLED: 'false' })).toBe(true)
  })
  it('关闸后仍有报价，缺凭据或关闭通道不能提交', () => {
    const disabled = { ...env, VIDEO_GENERATION_ENABLED: 'false' }
    expect(publicVideoModels(disabled)).toHaveLength(4)
    expect(publicVideoModels(disabled).every(model => model.available === false)).toBe(true)
    expect(publicVideoModels(disabled)[1].pricing.creditsByResolution?.['2k']).toEqual({ 5: 80, 10: 160 })
    expect(videoGenerationAvailable('text_to_video', { ...env, AI_GATEWAY_VIDEO_ENABLED: 'false' })).toBe(false)
    expect(videoGenerationAvailable('text_to_video', { ...env, AI_GATEWAY_API_KEY: '' })).toBe(false)
  })
  it('HappyWan 文生与图生各自独立，关闭 fal 通道不影响 H3', () => {
    const falEnv = { ...env, FAL_KEY: 'fal-key', FAL_VIDEO_ENABLED: 'true' }
    expect(videoModelAvailable('happy-wan', 'text_to_video', falEnv)).toBe(true)
    expect(videoModelAvailable('happy-wan', 'image_to_video', falEnv)).toBe(false)
    const image = { ...falEnv, FAL_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(videoModelAvailable('happy-wan', 'image_to_video', image)).toBe(true)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED']) {
      expect(videoModelAvailable('happy-wan', 'text_to_video', { ...falEnv, [key]: 'false' })).toBe(false)
    }
    expect(videoModelAvailable('happy-wan', 'text_to_video', { ...falEnv, FAL_KEY: '' })).toBe(false)
    expect(publicVideoModels(image)[2]).toMatchObject({ id: 'happy-wan', available: true, availableModes: ['text_to_video', 'image_to_video'] })
    expect(publicVideoModels(image)[3]).toMatchObject({ id: 'kling-4-5-preview', available: false, resolution: '480p', audioMode: 'native' })
    expect(publicVideoModels(env)[2]).toMatchObject({ id: 'happy-wan', available: false })
    expect(videoModelAvailable('minimax-h3', 'text_to_video', image)).toBe(true)
  })
  it('Kling 4.5 Preview 文生与图生各自独立，与 HappyWan 双向隔离且不支持复刻', () => {
    const falBase = { ...env, FAL_KEY: 'fal-key', FAL_VIDEO_ENABLED: 'true' }
    expect(videoModelAvailable('kling-4-5-preview', 'text_to_video', falBase)).toBe(false)
    expect(videoModelAvailable('kling-4-5-preview', 'image_to_video', { ...falBase, FAL_IMAGE_TO_VIDEO_ENABLED: 'true' })).toBe(false)
    const klingText = { ...falBase, FAL_KLING_VIDEO_ENABLED: 'true' }
    expect(videoModelAvailable('kling-4-5-preview', 'text_to_video', klingText)).toBe(true)
    expect(videoModelAvailable('kling-4-5-preview', 'image_to_video', klingText)).toBe(false)
    expect(videoModelAvailable('happy-wan', 'image_to_video', klingText)).toBe(false)
    const klingImage = { ...klingText, FAL_KLING_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(videoModelAvailable('kling-4-5-preview', 'image_to_video', klingImage)).toBe(true)
    expect(videoModelAvailable('happy-wan', 'image_to_video', klingImage)).toBe(false)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_KLING_VIDEO_ENABLED']) {
      expect(videoModelAvailable('kling-4-5-preview', 'text_to_video', { ...klingImage, [key]: 'false' })).toBe(false)
      expect(videoModelAvailable('kling-4-5-preview', 'image_to_video', { ...klingImage, [key]: 'false' })).toBe(false)
    }
    expect(videoModelAvailable('kling-4-5-preview', 'text_to_video', { ...klingImage, FAL_KEY: '' })).toBe(false)
    expect(videoModelAvailable('kling-4-5-preview', 'video_replication', { ...klingImage, VIDEO_REPLICATION_ENABLED: 'true' })).toBe(false)
    expect(publicVideoModels(klingImage)[3]).toMatchObject({
      id: 'kling-4-5-preview',
      label: 'Kling 4.5 Preview',
      resolution: '480p',
      resolutions: ['480p', '1080p'],
      audioMode: 'native',
      available: true,
      availableModes: ['text_to_video', 'image_to_video'],
      pricing: { version: 'kling-4-5-preview-video-v1', creditsByResolution: { '480p': { 5: 30, 10: 60 }, '1080p': { 5: 120, 10: 240 } } },
    })
  })

  const seedanceCredits = [[15, 25, 35], [45, 55, 65], [75, 85, 95]]
  const falCredits = [[120, 180, 240], [180, 240, 300], [240, 300, 360]]
  const klingCredits = [[80, 160, 240], [120, 160, 240], [160, 200, 240]]
  const replicas = { ...env, VIDEO_REPLICATION_ENABLED: 'true', FAL_KEY: 'fal-key', FAL_VIDEO_ENABLED: 'true',
    FAL_VIDEO_REPLICATION_ENABLED: 'true', FAL_KLING_VIDEO_REPLICATION_ENABLED: 'true',
    VIDEO_REPLICATION_PRICING: JSON.stringify({ version: '报价', credits: seedanceCredits }),
    FAL_VIDEO_REPLICATION_PRICING: JSON.stringify({ version: '报价', credits: falCredits }),
    FAL_KLING_VIDEO_REPLICATION_PRICING: JSON.stringify({ version: '报价', credits: klingCredits }) }

  it('复刻模型按固定顺序公布独立报价（4 生成 + 3 复刻），普通 HappyWan/Kling 目录不变', () => {
    const models = publicVideoModels(replicas)
    expect(models).toHaveLength(7)
    expect(models[2]).toMatchObject({ id: 'happy-wan', availableModes: ['text_to_video'] })
    expect(models[3]).toMatchObject({ id: 'kling-4-5-preview', available: false, availableModes: [] })
    expect(models.slice(4)).toMatchObject([
      { id: VIDEO_REPLICATION_PROFILE.id, availableModes: ['video_replication'], replicationPricing: { credits: seedanceCredits } },
      { id: HAPPY_WAN_REPLICATION_PROFILE.id, availableModes: ['video_replication'], replicationPricing: { credits: falCredits } },
      { id: KLING_4_0_FLASH_REPLICATION_PROFILE.id, label: 'Kling 4.0 Flash', availableModes: ['video_replication'],
        supportsAudio: true, audioMode: 'native', replicationPricing: { credits: klingCredits } },
    ])
    expect(models[4].pricing.version).toMatch(/^报价:[a-f0-9]{12}$/)
    expect(models[5].pricing.version).toMatch(/^happy-wan-video-replication:报价:[a-f0-9]{12}$/)
    expect(models[6].pricing.version).toMatch(/^kling-4-0-flash-video-replication:报价:[a-f0-9]{12}$/)
    expect(models.slice(4).every(model => model.pricing.version === model.replicationPricing?.version)).toBe(true)
    expect(videoReplicationPricing(replicas, 'happy-wan')).toBeUndefined()
    expect(videoReplicationPricing(replicas, 'kling-4-5-preview')).toBeUndefined()
    expect(videoModelAvailable('happy-wan', 'video_replication', replicas)).toBe(false)
    expect(videoModelAvailable('kling-4-5-preview', 'video_replication', replicas)).toBe(false)
  })

  it('HappyWan 与 Kling 复刻各自独立开放，缺开关、报价或凭据只隐藏不可用模型', () => {
    const fal = { ...replicas, AI_GATEWAY_VIDEO_ENABLED: 'false', AI_GATEWAY_API_KEY: '', FAL_IMAGE_TO_VIDEO_ENABLED: 'false',
      FAL_KLING_VIDEO_REPLICATION_ENABLED: 'false' }
    expect(videoGenerationAvailable('video_replication', fal)).toBe(true)
    expect(publicVideoModels(fal).slice(4).map(model => model.id)).toEqual([HAPPY_WAN_REPLICATION_PROFILE.id])
    for (const key of ['VIDEO_GENERATION_ENABLED', 'VIDEO_REPLICATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_VIDEO_REPLICATION_ENABLED']) {
      expect(videoGenerationAvailable('video_replication', { ...fal, [key]: 'false' })).toBe(false)
    }
    expect(videoGenerationAvailable('video_replication', { ...fal, FAL_KEY: '' })).toBe(false)
    expect(videoGenerationAvailable('video_replication', { ...fal, FAL_VIDEO_REPLICATION_PRICING: '' })).toBe(false)
    expect(publicVideoModels({ ...replicas, FAL_VIDEO_REPLICATION_PRICING: '[]' }).slice(4).map(model => model.id))
      .toEqual([VIDEO_REPLICATION_PROFILE.id, KLING_4_0_FLASH_REPLICATION_PROFILE.id])

    const klingOnly = { ...replicas, AI_GATEWAY_VIDEO_ENABLED: 'false', AI_GATEWAY_API_KEY: '', FAL_VIDEO_REPLICATION_ENABLED: 'false' }
    expect(videoGenerationAvailable('video_replication', klingOnly)).toBe(true)
    expect(publicVideoModels(klingOnly).slice(4).map(model => model.id)).toEqual([KLING_4_0_FLASH_REPLICATION_PROFILE.id])
    for (const key of ['VIDEO_GENERATION_ENABLED', 'VIDEO_REPLICATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_KLING_VIDEO_REPLICATION_ENABLED']) {
      expect(videoGenerationAvailable('video_replication', { ...klingOnly, [key]: 'false' })).toBe(false)
    }
    expect(videoGenerationAvailable('video_replication', { ...klingOnly, FAL_KEY: '' })).toBe(false)
    expect(videoGenerationAvailable('video_replication', { ...klingOnly, FAL_KLING_VIDEO_REPLICATION_PRICING: '' })).toBe(false)
    expect(videoGenerationAvailable('video_replication', { ...klingOnly, FAL_KLING_VIDEO_REPLICATION_PRICING: 'invalid-json' })).toBe(false)
    expect(publicVideoModels({ ...replicas, FAL_KLING_VIDEO_REPLICATION_PRICING: '[]' }).slice(4).map(model => model.id))
      .toEqual([VIDEO_REPLICATION_PROFILE.id, HAPPY_WAN_REPLICATION_PROFILE.id])
  })
})
