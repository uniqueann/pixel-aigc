import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpError } from './errors.js'

const getObject = vi.fn()
const signRead = vi.fn()
const requireActive = vi.fn()
const sqlRows = vi.hoisted(() => ({ value: [] as unknown[] }))

vi.mock('./storage', () => ({ getObject: (...args: unknown[]) => getObject(...args), signRead: (...args: unknown[]) => signRead(...args) }))
vi.mock('./members', () => ({ requireActive: (...args: unknown[]) => requireActive(...args) }))
vi.mock('./db', () => ({
  withIdentity: async (_id: string, _email: string, fn: (sql: unknown) => Promise<unknown>) => fn(() => Promise.resolve(sqlRows.value)),
  runtimeScope: () => 'local',
}))

import { loadOwnedObject, objectContentDisposition, readOwnedVideoMetadata, signOwnedObjectRead } from './objects.js'

const user = { id: 'user-1', email: 'user@example.com' } as Awaited<ReturnType<typeof import('./auth.js').authenticate>>

beforeEach(() => { sqlRows.value = [] })

describe('同域读取私有对象', () => {
  it('只允许当前用户自己的 generated/media/task-inputs 对象', async () => {
    await expect(loadOwnedObject(user, 'generated/other/job/0.png')).rejects.toBeInstanceOf(HttpError)
    await expect(loadOwnedObject(user, '../generated/user-1/job/0.png')).rejects.toBeInstanceOf(HttpError)
    expect(getObject).not.toHaveBeenCalled()
  })

  it('校验成员后读出对象字节', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    getObject.mockResolvedValue({ bytes, contentType: 'image/png' })
    await expect(loadOwnedObject(user, 'generated/user-1/job/0.png')).resolves.toEqual({
      bytes,
      contentType: 'image/png',
    })
    expect(requireActive).toHaveBeenCalled()
  })

  it('带环境的图片对象不能跨环境读取或重签，同环境新键和旧键兼容', async () => {
    getObject.mockClear()
    signRead.mockClear()
    for (const scope of ['preview','production']) {
      const key = `generated/${user.id}/${scope}/job/0/transfer.png`
      await expect(loadOwnedObject(user, key)).rejects.toMatchObject({ code: 'INVALID_SOURCE' })
      await expect(signOwnedObjectRead(user, key)).rejects.toMatchObject({ code: 'INVALID_SOURCE' })
    }
    expect(getObject).not.toHaveBeenCalled()
    expect(signRead).not.toHaveBeenCalled()
    getObject.mockResolvedValue({ bytes: new Uint8Array([1]), contentType: 'image/png' })
    await expect(loadOwnedObject(user, `generated/${user.id}/local/job/0/transfer.png`)).resolves.toMatchObject({ contentType: 'image/png' })
    await expect(loadOwnedObject(user, `generated/${user.id}/legacy-job/0.png`)).resolves.toMatchObject({ contentType: 'image/png' })
  })

  it('下载文件名带 UTF-8 编码，避免中文被丢掉', () => {
    expect(objectContentDisposition('裂变_2048x2048.png')).toContain("filename*=UTF-8''")
    expect(objectContentDisposition('裂变_2048x2048.png')).toContain(encodeURIComponent('裂变_2048x2048.png'))
  })

  it('仅为本人对象签发短期读取地址', async () => {
    signRead.mockResolvedValue({ url: 'https://r2.test/result', expiresAt: 123 })
    await expect(signOwnedObjectRead(user, 'temporary/erase-results/user-1/1.jpg')).resolves.toEqual({
      url: 'https://r2.test/result', expiresAt: 123,
    })
    expect(signRead).toHaveBeenCalledWith('temporary/erase-results/user-1/1.jpg', 900)
    await expect(signOwnedObjectRead(user, 'temporary/erase-results/other/1.jpg')).rejects.toBeInstanceOf(HttpError)
    for (const route of ['repaint', 'outpaint']) {
      const key = `temporary/${route}-results/user-1/1.jpg`
      await expect(signOwnedObjectRead(user, key)).resolves.toMatchObject({ url: 'https://r2.test/result' })
      await expect(signOwnedObjectRead(user, `temporary/${route}-results/other/1.jpg`)).rejects.toBeInstanceOf(HttpError)
    }
  })

  it('视频对象必须匹配本人仍在保留期的成功任务后才签发', async () => {
    signRead.mockClear()
    signRead.mockResolvedValue({ url: 'https://r2.test/video', expiresAt: 123 })
    const key = `generated/${user.id}/video/job-1/0.mp4`
    sqlRows.value = [{ expires_at: new Date(Date.now() + 86400_000) }]
    await expect(signOwnedObjectRead(user, key)).resolves.toEqual({ url: 'https://r2.test/video', expiresAt: 123 })
    expect(signRead).toHaveBeenCalledWith(key, 900)

    // 任务过期、缺失或不属于当前用户时一律拒绝，避免把坏地址交给播放器。
    sqlRows.value = []
    await expect(signOwnedObjectRead(user, key)).rejects.toMatchObject({ code: 'VIDEO_EXPIRED' })
    expect(signRead).toHaveBeenCalledTimes(1)
  })

  it('用于复刻的成片元数据包含已保存的帧率', async () => {
    sqlRows.value = [{ expires_at: new Date(Date.now() + 86400_000), result_width: 720, result_height: 1280,
      result_metadata: { durationSeconds: 5, videoCodec: 'avc1.64001E', frameRate: 24 } }]
    await expect(readOwnedVideoMetadata(user, `generated/${user.id}/video/job-1/0.mp4`)).resolves.toMatchObject({
      width: 720, height: 1280, durationSeconds: 5, videoCodec: 'avc1.64001E', frameRate: 24,
    })
  })
})
