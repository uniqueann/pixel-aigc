// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as ownedVideos from '@/services/api/ownedVideos'
import VideoPoster from './VideoPoster'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('视频海报', () => {
  it('封面变体：海报加载后同时渲染铺底与海报', async () => {
    vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockResolvedValue({ url: 'https://r2.test/poster.jpg' })
    const { container } = render(<VideoPoster posterKey="poster.jpg" ownerId="anonymous" variant="cover" />)

    const poster = await waitFor(() => {
      const img = container.querySelector<HTMLImageElement>('img:not(.cover-backdrop)')
      expect(img?.getAttribute('src')).toBe('https://r2.test/poster.jpg')
      return img!
    })
    // 封面在带 aria-label 的按钮内，海报是装饰图；结果条仍保留「视频封面」描述。
    expect(poster.getAttribute('alt')).toBe('')
    expect(poster.getAttribute('decoding')).toBe('async')
    expect(container.querySelector('.cover-backdrop')?.getAttribute('src')).toBe('https://r2.test/poster.jpg')
  })

  it('封面变体：取不到海报时用统一占位', async () => {
    vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockRejectedValue(new Error('不可用'))
    const { container } = render(<VideoPoster posterKey="poster.jpg" ownerId="anonymous" variant="cover" />)

    await waitFor(() => expect(container.querySelector('.cover-placeholder')).toBeTruthy())
    expect(container.querySelector('.cover-backdrop')).toBeNull()
    expect(container.querySelector('.preview-video-poster')).toBeNull()
  })

  it('封面变体：海报加载失败后回到占位', async () => {
    vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockResolvedValue({ url: 'https://r2.test/poster.jpg' })
    const { container } = render(<VideoPoster posterKey="poster.jpg" ownerId="anonymous" variant="cover" />)

    const poster = await waitFor(() => {
      const img = container.querySelector<HTMLImageElement>('img:not(.cover-backdrop)')
      expect(img).toBeTruthy()
      return img!
    })
    fireEvent.error(poster)
    await waitFor(() => expect(container.querySelector('.cover-placeholder')).toBeTruthy())
    expect(container.querySelector('.cover-backdrop')).toBeNull()
  })

  it('结果条变体保持原有深绿占位', () => {
    vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockRejectedValue(new Error('不可用'))
    const { container } = render(<VideoPoster posterKey="poster.jpg" ownerId="anonymous" />)

    expect(container.querySelector('.preview-video-poster')?.textContent).toContain('视频')
    expect(container.querySelector('.cover-placeholder')).toBeNull()
  })

  it('没有服务端海报时用签名视频的暂停首帧兜底', async () => {
    const read = vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockResolvedValue({ url: 'https://r2.test/video.mp4' })
    const { container } = render(
      <VideoPoster videoKey="videos/first.mp4" ownerId="anonymous" retentionExpiresAt="2099-01-01T00:00:00Z" variant="cover" />,
    )

    const video = await waitFor(() => {
      const node = container.querySelector<HTMLVideoElement>('video.assets-cover-video')
      expect(node?.getAttribute('src')).toBe('https://r2.test/video.mp4')
      return node!
    })
    expect(read).toHaveBeenCalledWith(
      { objectKey: 'videos/first.mp4', retentionExpiresAt: '2099-01-01T00:00:00Z' },
      expect.objectContaining({ ownerId: 'anonymous' }),
    )
    expect(video.preload).toBe('metadata')
    expect(video.muted).toBe(true)
    expect(video.controls).toBe(false)
    expect(video.getAttribute('tabindex')).toBe('-1')
    expect(video.getAttribute('aria-hidden')).toBe('true')

    Object.defineProperty(video, 'duration', { configurable: true, value: 5 })
    Object.defineProperty(video, 'currentTime', { configurable: true, writable: true, value: 0 })
    fireEvent.loadedMetadata(video)
    expect(video.currentTime).toBeCloseTo(0.1)
  })

  it('既没有海报也没有视频键时保持统一占位', () => {
    const read = vi.spyOn(ownedVideos, 'readOwnedVideoUrl')
    const { container } = render(<VideoPoster ownerId="anonymous" variant="cover" />)

    expect(container.querySelector('.cover-placeholder')).toBeTruthy()
    expect(container.querySelector('video')).toBeNull()
    expect(read).not.toHaveBeenCalled()
  })

  it('首帧加载失败后回到统一占位', async () => {
    vi.spyOn(ownedVideos, 'readOwnedVideoUrl').mockResolvedValue({ url: 'https://r2.test/video.mp4' })
    const { container } = render(<VideoPoster videoKey="videos/broken.mp4" ownerId="anonymous" variant="cover" />)

    const video = await waitFor(() => {
      const node = container.querySelector<HTMLVideoElement>('video.assets-cover-video')
      expect(node).toBeTruthy()
      return node!
    })
    fireEvent.error(video)
    await waitFor(() => expect(container.querySelector('.cover-placeholder')).toBeTruthy())
    expect(container.querySelector('video')).toBeNull()
  })
})
