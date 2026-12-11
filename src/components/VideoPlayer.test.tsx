// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUserStore } from '@/store/useUserStore'
import VideoPlayer from './VideoPlayer'

const OWNER = '11111111-1111-4111-8111-111111111111'
const signed = vi.hoisted(() => vi.fn())
vi.mock('@/cloud/client', () => ({ authEnabled: true }))
vi.mock('@/services/api/objects', () => ({ signedOwnedObject: signed }))
beforeEach(() => {
  useUserStore.setState({ userId: OWNER })
  signed.mockReset().mockResolvedValue({ url: 'https://r2.test/video', expiresAt: Date.now() + 900_000 })
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); useUserStore.setState({ userId: null }) })

describe('共用视频播放器', () => {
  it('只请求签名地址，关闭时暂停并释放源，默认只预加载元数据', async () => {
    const { unmount } = render(<VideoPlayer reference={{ objectKey: 'video-key' }} ownerId={OWNER} />)
    const video = screen.getByLabelText('视频预览') as HTMLVideoElement
    await waitFor(() => expect(video.src).toBe('https://r2.test/video'))
    expect(video.preload).toBe('metadata')
    expect(signed).toHaveBeenCalledTimes(1)
    unmount()
    expect(video.pause).toHaveBeenCalled()
    expect(video.getAttribute('src')).toBeNull()
    expect(video.load).toHaveBeenCalled()
  })
  it('缺少 R2 对象键时显示明确错误，不回退到供应商临时地址', async () => {
    render(<VideoPlayer reference={{ url: 'https://provider.test/expired.mp4' }} ownerId={OWNER} />)
    await screen.findByText('视频对象标识缺失，请刷新页面后重试')
    expect(screen.getByLabelText('视频预览').getAttribute('src')).toBeNull()
    expect(signed).not.toHaveBeenCalled()
  })
  it('签名失败显示错误，重试后恢复播放地址', async () => {
    signed.mockRejectedValueOnce(new Error('签名失败')).mockResolvedValueOnce({ url: 'https://r2.test/retry', expiresAt: Date.now() + 900_000 })
    render(<VideoPlayer reference={{ objectKey: 'video-key' }} ownerId={OWNER} />)
    await screen.findByText('签名失败')
    expect(screen.getByLabelText('视频预览').getAttribute('src')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '重试读取' }))
    await waitFor(() => expect((screen.getByLabelText('视频预览') as HTMLVideoElement).src).toBe('https://r2.test/retry'))
    expect(signed).toHaveBeenCalledTimes(2)
  })
  it('媒体加载失败自动换签一次，再失败才提示', async () => {
    signed.mockResolvedValueOnce({ url: 'https://r2.test/expired', expiresAt: Date.now() + 900_000 })
      .mockResolvedValueOnce({ url: 'https://r2.test/renewed', expiresAt: Date.now() + 900_000 })
    render(<VideoPlayer reference={{ objectKey: 'video-key' }} ownerId={OWNER} />)
    const video = screen.getByLabelText('视频预览') as HTMLVideoElement
    await waitFor(() => expect(video.src).toBe('https://r2.test/expired'))

    fireEvent.play(video)
    fireEvent.error(video)
    await waitFor(() => expect(video.src).toBe('https://r2.test/renewed'))
    expect(signed).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(video.play).toHaveBeenCalledTimes(1))

    // 元数据能加载但媒体数据仍损坏时，重试次数不能在每次 loadedmetadata 后被清零。
    fireEvent.loadedMetadata(video)
    fireEvent.error(video)
    await screen.findByText('视频播放失败，请重试读取')
    expect(signed).toHaveBeenCalledTimes(2)
  })
  it('账号切换清空旧源，不读取其他账号的视频', async () => {
    render(<VideoPlayer reference={{ objectKey: 'video-key' }} ownerId={OWNER} />)
    await waitFor(() => expect((screen.getByLabelText('视频预览') as HTMLVideoElement).src).toBe('https://r2.test/video'))
    await act(async () => useUserStore.setState({ userId: '22222222-2222-4222-8222-222222222222' }))
    await screen.findByText('账号已切换，无法读取视频')
    expect(screen.getByLabelText('视频预览').getAttribute('src')).toBeNull()
    expect(signed).toHaveBeenCalledTimes(1)
  })
  it('签名到期前续签；超过保留期后不继续获取地址', async () => {
    vi.useFakeTimers()
    signed.mockImplementation(async () => ({ url: 'https://r2.test/video', expiresAt: Date.now() + 2000 }))
    const expiry = new Date(Date.now() + 3000).toISOString()
    await act(async () => render(<VideoPlayer reference={{ objectKey: 'video-key', retentionExpiresAt: expiry }} ownerId={OWNER} />))
    await act(async () => vi.advanceTimersByTime(1000))
    expect(signed).toHaveBeenCalledTimes(2)
    await act(async () => vi.advanceTimersByTime(2000))
    expect(screen.getByRole('alert').textContent).toContain('视频已过期')
    expect(screen.getByLabelText('视频预览').getAttribute('src')).toBeNull()
    const count = signed.mock.calls.length
    await act(async () => vi.advanceTimersByTime(60_000))
    expect(signed).toHaveBeenCalledTimes(count)
  })
})
