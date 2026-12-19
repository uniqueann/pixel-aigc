import { describe, expect, it } from 'vitest'
import { HAPPY_WAN_REPLICATION_PROFILE, HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL } from '../../../shared/video-models.js'
import { falConfig, falVideoAvailable } from './config.js'

const infra = { AIGC_DATABASE_URL: 'db', R2_ACCOUNT_ID: 'a', R2_ACCESS_KEY_ID: 'a', R2_SECRET_ACCESS_KEY: 'a', R2_BUCKET: 'a', VIDEO_CRON_SECRET: 'a' }
const enabled = { ...infra, VIDEO_GENERATION_ENABLED: 'true', FAL_VIDEO_ENABLED: 'true', FAL_KEY: 'test-key' }
const happyWanId = HAPPY_WAN_VIDEO_MODEL.id
const happyWanReplicaId = HAPPY_WAN_REPLICATION_PROFILE.id
const klingId = KLING_4_5_PREVIEW_VIDEO_MODEL.id
const klingReplicaId = KLING_4_0_FLASH_REPLICATION_PROFILE.id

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
    expect(falVideoAvailable(happyWanId, 'text_to_video', { ...enabled, AI_GATEWAY_API_KEY: '', ARK_API_KEY: '' })).toBe(true)
    expect(falVideoAvailable(happyWanId, 'image_to_video', { ...enabled, AI_GATEWAY_API_KEY: '', ARK_API_KEY: '' })).toBe(false)
    expect(falVideoAvailable(klingId, 'text_to_video', { ...enabled, AI_GATEWAY_API_KEY: '', ARK_API_KEY: '' })).toBe(false)
  })
  it('HappyWan 图生需要额外开关，关闭图生不影响文生', () => {
    const image = { ...enabled, FAL_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(falVideoAvailable(happyWanId, 'image_to_video', image)).toBe(true)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_IMAGE_TO_VIDEO_ENABLED']) {
      expect(falVideoAvailable(happyWanId, 'image_to_video', { ...image, [key]: 'false' })).toBe(false)
    }
    expect(falVideoAvailable(happyWanId, 'image_to_video', { ...image, FAL_KEY: '' })).toBe(false)
    expect(falVideoAvailable(happyWanId, 'text_to_video', { ...image, FAL_IMAGE_TO_VIDEO_ENABLED: 'false' })).toBe(true)
  })
  it('Kling 开关与 HappyWan 双向隔离，文生与图生逐级解锁', () => {
    const klingText = { ...enabled, FAL_KLING_VIDEO_ENABLED: 'true' }
    expect(falVideoAvailable(klingId, 'text_to_video', klingText)).toBe(true)
    expect(falVideoAvailable(klingId, 'image_to_video', klingText)).toBe(false)
    const klingImage = { ...klingText, FAL_KLING_IMAGE_TO_VIDEO_ENABLED: 'true' }
    expect(falVideoAvailable(klingId, 'image_to_video', klingImage)).toBe(true)
    expect(falVideoAvailable(happyWanId, 'image_to_video', klingImage)).toBe(false)
    expect(falVideoAvailable(klingId, 'image_to_video', { ...enabled, FAL_IMAGE_TO_VIDEO_ENABLED: 'true', FAL_KLING_IMAGE_TO_VIDEO_ENABLED: 'true' })).toBe(false)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_KLING_VIDEO_ENABLED', 'FAL_KLING_IMAGE_TO_VIDEO_ENABLED']) {
      expect(falVideoAvailable(klingId, 'image_to_video', { ...klingImage, [key]: 'false' })).toBe(false)
    }
    expect(falVideoAvailable(klingId, 'text_to_video', { ...klingImage, FAL_KLING_IMAGE_TO_VIDEO_ENABLED: 'false' })).toBe(true)
    expect(falVideoAvailable(klingId, 'video_replication', { ...klingImage, FAL_VIDEO_REPLICATION_ENABLED: 'true' })).toBe(false)
    expect(falVideoAvailable(klingId, 'video_replication', { ...klingImage, FAL_KLING_VIDEO_REPLICATION_ENABLED: 'true' })).toBe(false)
    expect(falVideoAvailable('unknown-fal-model', 'text_to_video', klingImage)).toBe(false)
  })
  it('Kling 4.0 Flash 复刻开关与 HappyWan 复刻及 Kling 4.5 双向隔离，默认关闭', () => {
    expect(falVideoAvailable(klingReplicaId, 'video_replication', enabled)).toBe(false)
    expect(falVideoAvailable(klingReplicaId, 'video_replication', { ...enabled, FAL_VIDEO_REPLICATION_ENABLED: 'true' })).toBe(false)
    expect(falVideoAvailable(klingReplicaId, 'video_replication', { ...enabled, FAL_KLING_VIDEO_ENABLED: 'true', FAL_KLING_IMAGE_TO_VIDEO_ENABLED: 'true' })).toBe(false)
    const klingReplica = { ...enabled, FAL_KLING_VIDEO_REPLICATION_ENABLED: 'true' }
    expect(falVideoAvailable(klingReplicaId, 'video_replication', klingReplica)).toBe(true)
    expect(falVideoAvailable(klingReplicaId, 'text_to_video', klingReplica)).toBe(false)
    expect(falVideoAvailable(klingReplicaId, 'image_to_video', klingReplica)).toBe(false)
    expect(falVideoAvailable(happyWanReplicaId, 'video_replication', klingReplica)).toBe(false)
    expect(falVideoAvailable(klingId, 'text_to_video', klingReplica)).toBe(false)
    expect(falVideoAvailable(klingId, 'image_to_video', klingReplica)).toBe(false)
    for (const key of ['VIDEO_GENERATION_ENABLED', 'FAL_VIDEO_ENABLED', 'FAL_KLING_VIDEO_REPLICATION_ENABLED', 'FAL_KEY', ...Object.keys(infra)]) {
      expect(falVideoAvailable(klingReplicaId, 'video_replication', { ...klingReplica, [key]: '' })).toBe(false)
    }
  })
  it('缺少公共视频基础设施时不可用，复刻默认关闭', () => {
    for (const key of Object.keys(infra)) {
      expect(falVideoAvailable(happyWanId, 'text_to_video', { ...enabled, [key]: '' })).toBe(false)
      expect(falVideoAvailable(klingId, 'text_to_video', { ...enabled, FAL_KLING_VIDEO_ENABLED: 'true', [key]: '' })).toBe(false)
    }
    expect(falVideoAvailable(happyWanReplicaId, 'video_replication', enabled)).toBe(false)
    expect(falVideoAvailable(happyWanReplicaId, 'video_replication', { ...enabled, FAL_VIDEO_REPLICATION_ENABLED: 'true' })).toBe(true)
  })
})
