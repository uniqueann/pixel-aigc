import { describe, expect, it } from 'vitest'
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
    expect(publicVideoModels(disabled)).toHaveLength(3)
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
    expect(publicVideoModels(env)[2]).toMatchObject({ id: 'happy-wan', available: false })
    expect(videoModelAvailable('minimax-h3', 'text_to_video', image)).toBe(true)
  })
})
