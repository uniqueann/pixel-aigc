import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VIDEO_REFERENCE_MAX_BYTES, VIDEO_REFERENCE_RETENTION_MS } from '../../shared/video-replication.js'
import { readOwnedVideoMetadata } from '../objects.js'
import { handleVideoReferenceRoute, resolveVideoReference } from './reference-video.js'

const storage = vi.hoisted(() => ({
  getObjectLimited: vi.fn(), headObject: vi.fn(), putObject: vi.fn(), signRead: vi.fn(), signUpload: vi.fn(),
}))
vi.mock('../storage.js', () => storage)
vi.mock('../db.js', () => ({
  runtimeScope: () => 'local',
  withIdentity: (_user: string, _email: string, action: (sql: unknown) => void) => action(undefined),
}))
vi.mock('../members.js', () => ({ requireActive: vi.fn() }))
vi.mock('../objects.js', () => ({ readOwnedVideoMetadata: vi.fn() }))
vi.mock('../video-providers/registry.js', () => ({ videoGenerationAvailable: () => true }))

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'local@example.test', providers: [], avatarUrl: null, suggestedName: '测试账号' }
const other = { ...user, id: '00000000-0000-4000-8000-000000000002', email: 'other@example.test' }
const sample = readFileSync('public/mock/text-to-video-5s.mp4')
const uuid = '00000000-0000-4000-8000-000000000010'
const validKey = (createdAt: number) => `temporary/video-replication/local/${user.id}/ready/${createdAt}-${uuid}-${'a'.repeat(64)}.mp4`

beforeEach(() => {
  vi.resetAllMocks()
  storage.signUpload.mockResolvedValue('https://r2.test/put')
  storage.signRead.mockResolvedValue({ url: 'https://r2.test/get' })
})

describe('视频复刻参考素材', () => {
  it('按用户和运行环境签发直传地址，只发布测量过的 MP4 字节', async () => {
    storage.getObjectLimited.mockResolvedValue({ bytes: sample })
    const upload = await handleVideoReferenceRoute(user, 'POST', ['video-references', 'uploads'], { size: sample.length })
    expect(upload).toMatchObject({ uploadUrl: 'https://r2.test/put' })
    if (!('uploadId' in upload)) throw new Error('未签发上传标识')
    const base = `temporary/video-replication/local/${user.id}/`
    expect(storage.signUpload).toHaveBeenCalledWith(`${base}pending/${upload.uploadId}`, 'video/mp4', sample.length)
    const reference = await handleVideoReferenceRoute(user, 'POST', ['video-references', 'complete'], { uploadId: upload.uploadId, size: sample.length })
    expect(reference).toMatchObject({ width: 640, height: 360, durationSeconds: 5, frameRate: 24, url: 'https://r2.test/get' })
    expect(storage.putObject).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`^${base}ready/${upload.uploadId}-[0-9a-f]{64}\\.mp4$`)),
      sample, 'video/mp4', expect.any(AbortSignal), { width: '640', height: '360', duration: '5', framerate: '24' })
  })

  it('拒绝过期、跨账号、跨环境和伪造视频，未校验素材不获读取地址', async () => {
    await expect(resolveVideoReference(other, validKey(Date.now()))).rejects.toMatchObject({ status: 404 })
    await expect(resolveVideoReference(user, validKey(Date.now()).replace('/local/', '/preview/'))).rejects.toMatchObject({ status: 404 })
    await expect(resolveVideoReference(user, validKey(Date.now() - VIDEO_REFERENCE_RETENTION_MS))).rejects.toMatchObject({ status: 404 })
    expect(storage.headObject).not.toHaveBeenCalled()
    expect(storage.signRead).not.toHaveBeenCalled()
    const bytes = Buffer.from('伪造的视频')
    storage.getObjectLimited.mockResolvedValue({ bytes })
    await expect(handleVideoReferenceRoute(user, 'POST', ['video-references', 'complete'],
      { uploadId: `${Date.now()}-${uuid}`, size: bytes.length })).rejects.toMatchObject({ code: 'VIDEO_REFERENCE_INVALID' })
    expect(storage.putObject).not.toHaveBeenCalled()
  })

  it('重新预览复用已验证元数据，读取链接不超过参考素材的保留期', async () => {
    const key = validKey(Date.now() - VIDEO_REFERENCE_RETENTION_MS + 45_000)
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4', metadata: { width: '640', height: '360', duration: '5' } })
    await expect(resolveVideoReference(user, key, 7200)).resolves.toMatchObject({ key, width: 640, height: 360, durationSeconds: 5 })
    const ttl = storage.signRead.mock.calls[0][1]
    expect(ttl).toBeGreaterThan(0)
    expect(ttl).toBeLessThanOrEqual(45)
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })

  it.each([24, 60])('HappyWan 接受 %s fps 的边界并使用已验证的帧率', async frameRate => {
    const key = validKey(Date.now())
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: '640', height: '360', duration: '5', framerate: String(frameRate) } })
    await expect(resolveVideoReference(user, key, 7200, { requireHappyWanFrameRate: true })).resolves.toMatchObject({ frameRate })
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })

  it.each([23.976, 60.01])('仅 HappyWan 拒绝 %s fps 的参考视频', async frameRate => {
    const key = validKey(Date.now())
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: '640', height: '360', duration: '5', framerate: String(frameRate) } })
    await expect(resolveVideoReference(user, key, 7200, { requireHappyWanFrameRate: true })).rejects.toMatchObject({
      status: 400, code: 'VIDEO_REFERENCE_FRAME_RATE_UNSUPPORTED',
    })
    expect(storage.signRead).not.toHaveBeenCalled()
    await expect(resolveVideoReference(user, key)).resolves.toMatchObject({ frameRate })
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })

  it('HappyWan 按需补测没有帧率记录的已上传和已生成素材', async () => {
    const uploadedKey = validKey(Date.now())
    const generatedKey = `generated/${user.id}/video/${uuid}/0.mp4`
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4', metadata: { width: '640', height: '360', duration: '5' } })
    storage.getObjectLimited.mockResolvedValue({ bytes: sample })
    vi.mocked(readOwnedVideoMetadata).mockResolvedValue({ width: 640, height: 360, durationSeconds: 5, videoCodec: 'avc1.64001E',
      frameRate: undefined, retentionExpiresAt: new Date(Date.now() + 3600_000).toISOString() })

    for (const key of [uploadedKey, generatedKey]) {
      await expect(resolveVideoReference(user, key, 7200, { requireHappyWanFrameRate: true })).resolves.toMatchObject({ key, frameRate: 24 })
      expect(storage.getObjectLimited).toHaveBeenCalledWith(key, VIDEO_REFERENCE_MAX_BYTES, expect.any(AbortSignal))
    }
    expect(readOwnedVideoMetadata).toHaveBeenCalledWith(user, generatedKey)
  })

  it.each([
    { width: 700, height: 700, duration: 3, framerate: 23.9 },
    { width: 1280, height: 720, duration: 5, framerate: 23.976 },
    { width: 4553, height: 2000, duration: 15, framerate: 60.05 },
  ])('Kling 4.0 Flash 接受边界参考片 %j', async meta => {
    const key = validKey(Date.now())
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: String(meta.width), height: String(meta.height), duration: String(meta.duration), framerate: String(meta.framerate) } })
    await expect(resolveVideoReference(user, key, 7200, { requireKlingV4Reference: true })).resolves.toMatchObject({
      width: meta.width, height: meta.height, durationSeconds: meta.duration, frameRate: meta.framerate,
    })
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })

  it.each([
    ['时长低于 3s', { width: 1280, height: 720, duration: 2.5, framerate: 30 }],
    ['低清 640×480', { width: 640, height: 480, duration: 5, framerate: 30 }],
    ['短边低于 700', { width: 699, height: 1280, duration: 5, framerate: 30 }],
    ['长边超过 4553', { width: 4554, height: 2000, duration: 5, framerate: 30 }],
    ['宽高比超过 2.5', { width: 2600, height: 1000, duration: 5, framerate: 30 }],
    ['宽高比低于 0.4', { width: 1000, height: 2600, duration: 5, framerate: 30 }],
    ['帧率低于 23.9', { width: 1280, height: 720, duration: 5, framerate: 23.5 }],
    ['帧率超过 60.05', { width: 1280, height: 720, duration: 5, framerate: 60.06 }],
  ])('Kling 4.0 Flash 拒绝 %s 并返回 VIDEO_REFERENCE_KLING_UNSUPPORTED', async (_label, meta) => {
    const key = validKey(Date.now())
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: String(meta.width), height: String(meta.height), duration: String(meta.duration), framerate: String(meta.framerate) } })
    await expect(resolveVideoReference(user, key, 7200, { requireKlingV4Reference: true })).rejects.toMatchObject({
      status: 400, code: 'VIDEO_REFERENCE_KLING_UNSUPPORTED',
    })
    expect(storage.signRead).not.toHaveBeenCalled()
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })

  it('Kling 4.0 Flash 按需补测缺失帧率的合法尺寸素材，尺寸不合法时不下载', async () => {
    const uploadedKey = validKey(Date.now())
    const generatedKey = `generated/${user.id}/video/${uuid}/0.mp4`
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: '1280', height: '720', duration: '5' } })
    storage.getObjectLimited.mockResolvedValue({ bytes: sample })
    vi.mocked(readOwnedVideoMetadata).mockResolvedValue({ width: 1280, height: 720, durationSeconds: 5, videoCodec: 'avc1.64001E',
      frameRate: undefined, retentionExpiresAt: new Date(Date.now() + 3600_000).toISOString() })

    for (const key of [uploadedKey, generatedKey]) {
      await expect(resolveVideoReference(user, key, 7200, { requireKlingV4Reference: true })).resolves.toMatchObject({ key, frameRate: 24 })
      expect(storage.getObjectLimited).toHaveBeenCalledWith(key, VIDEO_REFERENCE_MAX_BYTES, expect.any(AbortSignal))
    }
    expect(readOwnedVideoMetadata).toHaveBeenCalledWith(user, generatedKey)

    storage.getObjectLimited.mockClear()
    storage.headObject.mockResolvedValue({ bytes: sample.length, contentType: 'video/mp4',
      metadata: { width: '640', height: '360', duration: '5' } })
    await expect(resolveVideoReference(user, uploadedKey, 7200, { requireKlingV4Reference: true })).rejects.toMatchObject({
      status: 400, code: 'VIDEO_REFERENCE_KLING_UNSUPPORTED',
    })
    expect(storage.getObjectLimited).not.toHaveBeenCalled()
  })
})
