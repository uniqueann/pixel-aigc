import { describe, expect, it } from 'vitest'
import { falConfig, falVideoAvailable } from './config.js'

const infra = { AIGC_DATABASE_URL: 'db', R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'a', R2_SECRET_ACCESS_KEY: 'a', R2_BUCKET: 'a', VIDEO_CRON_SECRET: 'a' }
const enabled = { ...infra, VIDEO_GENERATION_ENABLED: 'true', FAL_VIDEO_ENABLED: 'true', FAL_KEY: 'test-key' }

describe('fal 视频配置与开关', () => {
  it('默认使用 fal 官方队列地址并去掉尾部斜杠', () => {
    expect(falConfig({ FAL_KEY: ' key ' })).toEqual({ apiKey: 'key', queueBaseUrl: 'https://queue.fal.run' })
    expect(falConfig({ FAL_KEY: 'key', FAL_QUEUE_BASE_URL: 'https://queue.fal.run///' })).toEqual({ apiKey: 'key', queueBaseUrl: 'https://queue.fal.run' })
  })
  it('拒绝非 HTTPS、带凭证或非法的队列地址', () => {
    for (const base of ['http://queue.fal.run', 'https://user:pass@queue.fal.run', 'not-a-url', 'https://queue.fal.run/?token=1']) {
      expect(falConfig({ FAL_KEY: 'key', FAL_QUEUE_BASE_URL: base })).toBeNull()
    }
    expect(falConfig({ FAL_KEY: '  ' })).toBeNull()
  })
  it('只依赖 fal 凭据，不需要 Gateway 或 Ark 凭据', () => {
    expect(falVideoAvailable('text_to_video', { ...enabled, AI_GATEWAY_API_KEY: '', ARK_API_KEY: '' })).toBe(true)
    expect(falVideoAvailable('image_to_video', { ...enabled, AI_GATEWAY_API_KEY: '', ARK_API_KEY: '' })).toBe(false)
  })
  it('图生需要额外开关，关闭图生不影响文生', () => {
    const image = { ...enabled, FAL_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(falVideoAvailable('image_to_video', image)).toBe(true)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_IMAGE_TO_VIDEO_ENABLED']) {
      expect(falVideoAvailable('image_to_video', { ...image, [key]: 'false' })).toBe(false)
    }
    expect(falVideoAvailable('image_to_video', { ...image, FAL_KEY: '' })).toBe(false)
    expect(falVideoAvailable('text_to_video', { ...image, FAL_IMAGE_TO_VIDEO_ENABLED: 'false' })).toBe(true)
  })
  it('缺少公共视频基础设施时不可用，其他模式一律关闭', () => {
    for (const key of Object.keys(infra)) expect(falVideoAvailable('text_to_video', { ...enabled, [key]: '' })).toBe(false)
    expect(falVideoAvailable('video_replication', enabled)).toBe(false)
  })
})
