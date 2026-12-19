import { describe, expect, it } from 'vitest'
import { HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL } from '../../../shared/video-models.js'
import { validFalVideoShape, validHappyWanVideoShape, validKling45VideoShape, validKlingV4FlashReplicationVideoShape } from './validation.js'

describe('HappyWan 成片档位与比例校验', () => {
  it.each([
    ['720p', '16:9', 1280, 720], ['720p', '9:16', 720, 1280], ['720p', '1:1', 960, 960], ['720p', '1:1', 720, 720],
    ['720p', '4:3', 1104, 832], ['720p', '3:4', 832, 1104],
    ['1080p', '16:9', 1920, 1080], ['1080p', '9:16', 1080, 1920], ['1080p', '1:1', 1440, 1440],
    ['1080p', '4:3', 1664, 1248], ['1080p', '3:4', 1248, 1664],
  ] as const)('%s 接受 %s 成片 %i×%i 与编码时长误差', (resolution, ratio, width, height) => {
    expect(validHappyWanVideoShape({ width, height, durationSeconds: 5.2 },
      { mode: 'text_to_video', ratio, resolution, durationSeconds: 5 }, undefined)).toBe(true)
    expect(validHappyWanVideoShape({ width, height, durationSeconds: 9.6 },
      { mode: 'text_to_video', ratio, resolution, durationSeconds: 10 }, undefined)).toBe(true)
  })
  it('图生按首帧原图比例校验，允许 5% 误差', () => {
    const params = { mode: 'image_to_video', ratio: 'adaptive', resolution: '720p', durationSeconds: 5 }
    expect(validHappyWanVideoShape({ width: 720, height: 1280, durationSeconds: 5 },
      params, { width: 900, height: 1600 })).toBe(true)
    expect(validHappyWanVideoShape({ width: 720, height: 1280, durationSeconds: 5 },
      params, { width: 1000, height: 1000 })).toBe(false)
    expect(validHappyWanVideoShape({ width: 720, height: 1280, durationSeconds: 5 }, params, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 720, height: 1280, durationSeconds: 5 }, params, { width: 0, height: 1000 })).toBe(false)
  })
  it('复刻按请求比例接受 720p 的三种画幅并拒绝错档', () => {
    const params = { mode: 'video_replication', resolution: '720p', durationSeconds: 15 }
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 15.042 }, { ...params, ratio: '16:9' }, undefined)).toBe(true)
    expect(validHappyWanVideoShape({ width: 720, height: 1280, durationSeconds: 15 }, { ...params, ratio: '9:16' }, undefined)).toBe(true)
    expect(validHappyWanVideoShape({ width: 720, height: 720, durationSeconds: 15 }, { ...params, ratio: '1:1' }, undefined)).toBe(true)
    expect(validHappyWanVideoShape({ width: 1920, height: 1080, durationSeconds: 15 }, { ...params, ratio: '16:9' }, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 15 }, { ...params, ratio: '9:16' }, undefined)).toBe(false)
  })
  it('拒绝错档、改比例、时长超差与未知档位', () => {
    const text = { mode: 'text_to_video', ratio: '16:9', resolution: '720p', durationSeconds: 5 }
    expect(validHappyWanVideoShape({ width: 854, height: 480, durationSeconds: 5 }, text, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1920, height: 1080, durationSeconds: 5 }, text, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 5 }, { ...text, ratio: '1:1' }, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 6 }, text, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 5 }, { ...text, resolution: '768p' }, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 5 }, { ...text, ratio: 'adaptive' }, undefined)).toBe(false)
    const image = { mode: 'image_to_video', ratio: 'adaptive', resolution: '1080p', durationSeconds: 5 }
    expect(validHappyWanVideoShape({ width: 1280, height: 720, durationSeconds: 5 }, image, { width: 1280, height: 720 })).toBe(false)
    expect(validHappyWanVideoShape({ width: 1920, height: 1080, durationSeconds: 5 }, image, { width: 1600, height: 1200 })).toBe(false)
  })
  it('长边 1408 像素时，按短边区分档位', () => {
    const params = { mode: 'text_to_video', ratio: '4:3', durationSeconds: 5 }
    const high = { width: 1408, height: 1056, durationSeconds: 5 }
    expect(validHappyWanVideoShape(high, { ...params, resolution: '720p' }, undefined)).toBe(false)
    expect(validHappyWanVideoShape(high, { ...params, resolution: '1080p' }, undefined)).toBe(true)
    const low = { width: 1408, height: 792, durationSeconds: 5 }
    expect(validHappyWanVideoShape(low, { ...params, ratio: '16:9', resolution: '720p' }, undefined)).toBe(true)
    expect(validHappyWanVideoShape(low, { ...params, ratio: '16:9', resolution: '1080p' }, undefined)).toBe(false)
    expect(validHappyWanVideoShape({ width: 848, height: 480, durationSeconds: 5 }, { ...params, ratio: '16:9', resolution: '480p' }, undefined)).toBe(false)
  })
})

describe('Kling 4.5 Preview 成片档位与比例校验', () => {
  it.each([
    ['480p', '9:16', 480, 848],
    ['480p', '16:9', 848, 480],
    ['480p', '1:1', 480, 480],
    ['480p', '4:3', 640, 480],
    ['480p', '3:4', 480, 640],
    ['1080p', '16:9', 1888, 1072],
    ['1080p', '9:16', 1072, 1888],
    ['1080p', '16:9', 1920, 1080],
    ['1080p', '1:1', 1440, 1440],
    ['1080p', '4:3', 1664, 1248],
    ['1080p', '3:4', 1248, 1664],
  ] as const)('%s 接受 %s 成片 %i×%i 与编码时长误差', (resolution, ratio, width, height) => {
    expect(validKling45VideoShape({ width, height, durationSeconds: 5.042 },
      { mode: 'text_to_video', ratio, resolution, durationSeconds: 5 }, undefined)).toBe(true)
    expect(validKling45VideoShape({ width, height, durationSeconds: 9.6 },
      { mode: 'text_to_video', ratio, resolution, durationSeconds: 10 }, undefined)).toBe(true)
  })

  it('图生按首帧原图比例校验，允许 5% 误差', () => {
    const params = { mode: 'image_to_video', ratio: 'adaptive', resolution: '1080p', durationSeconds: 5 }
    expect(validKling45VideoShape({ width: 1888, height: 1072, durationSeconds: 5.042 },
      params, { width: 1920, height: 1080 })).toBe(true)
    expect(validKling45VideoShape({ width: 480, height: 848, durationSeconds: 5.042 },
      { ...params, resolution: '480p' }, { width: 720, height: 1280 })).toBe(true)
    expect(validKling45VideoShape({ width: 1888, height: 1072, durationSeconds: 5 },
      params, { width: 1000, height: 1000 })).toBe(false)
    expect(validKling45VideoShape({ width: 1888, height: 1072, durationSeconds: 5 }, params, undefined)).toBe(false)
  })

  it('拒绝错档（480p/720p/1080p 互斥）、时长超差、复刻模式与未知模型', () => {
    const base = { mode: 'text_to_video', ratio: '16:9', resolution: '480p', durationSeconds: 5 }
    expect(validKling45VideoShape({ width: 1280, height: 720, durationSeconds: 5 }, base, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 1280, height: 720, durationSeconds: 5 }, { ...base, resolution: '1080p' }, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 1280, height: 720, durationSeconds: 5 }, { ...base, resolution: '720p' }, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 1888, height: 1072, durationSeconds: 5 }, base, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 848, height: 480, durationSeconds: 5 }, { ...base, resolution: '1080p' }, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 480, height: 848, durationSeconds: 5.8 }, { ...base, ratio: '9:16' }, undefined)).toBe(false)
    expect(validKling45VideoShape({ width: 1888, height: 1072, durationSeconds: 5 }, { ...base, mode: 'video_replication', resolution: '1080p' }, undefined)).toBe(false)
    expect(validFalVideoShape(KLING_4_5_PREVIEW_VIDEO_MODEL.model, { width: 480, height: 848, durationSeconds: 5.042 },
      { ...base, ratio: '9:16' }, undefined)).toBe(true)
    expect(validFalVideoShape(HAPPY_WAN_VIDEO_MODEL.model, { width: 480, height: 848, durationSeconds: 5.042 },
      { ...base, ratio: '9:16' }, undefined)).toBe(false)
    expect(validFalVideoShape('unknown/model', { width: 1920, height: 1080, durationSeconds: 5 },
      { ...base, resolution: '1080p' }, undefined)).toBe(false)
  })
})

describe('Kling 4.0 Flash 视频复刻成片校验', () => {
  it.each([
    ['16:9', 1280, 720],
    ['9:16', 720, 1280],
    ['1:1', 720, 720],
    ['1:1', 960, 960],
  ] as const)('接受 720p %s 成片 %i×%i 与正常时长误差', (ratio, width, height) => {
    const params = { mode: 'video_replication', ratio, resolution: '720p', durationSeconds: 12 }
    expect(validKlingV4FlashReplicationVideoShape({ width, height, durationSeconds: 12.04 }, params)).toBe(true)
    expect(validFalVideoShape(KLING_4_0_FLASH_REPLICATION_PROFILE.model, { width, height, durationSeconds: 12.04 }, params, undefined)).toBe(true)
  })

  it.each([
    ['480p 竖屏', '9:16', 480, 848, '720p', 'video_replication'],
    ['1080p 横屏', '16:9', 1920, 1080, '720p', 'video_replication'],
    ['1080p 方形', '1:1', 1440, 1440, '720p', 'video_replication'],
    ['360p 低清', '16:9', 640, 360, '720p', 'video_replication'],
    ['比例错配', '9:16', 1280, 720, '720p', 'video_replication'],
    ['非复刻模式', '16:9', 1280, 720, '720p', 'text_to_video'],
    ['非 720p 档位', '16:9', 1280, 720, '1080p', 'video_replication'],
  ] as const)('拒绝 %s', (_label, ratio, width, height, resolution, mode) => {
    const params = { mode, ratio, resolution, durationSeconds: 5 }
    expect(validKlingV4FlashReplicationVideoShape({ width, height, durationSeconds: 5 }, params)).toBe(false)
    expect(validFalVideoShape(KLING_4_0_FLASH_REPLICATION_PROFILE.model, { width, height, durationSeconds: 5 }, params, undefined)).toBe(false)
  })

  it('拒绝时长超差', () => {
    const params = { mode: 'video_replication', ratio: '16:9', resolution: '720p', durationSeconds: 5 }
    expect(validKlingV4FlashReplicationVideoShape({ width: 1280, height: 720, durationSeconds: 5.8 }, params)).toBe(false)
  })
})
