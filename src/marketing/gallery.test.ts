// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { initProductGallery } from './gallery'
import { renderLandingBody } from './render'

describe('首页商品图片与视频预览', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it.each(['zh-CN', 'en'] as const)('%s 首屏提供五个独立入口，无脚本也能访问素材', (locale) => {
    document.body.innerHTML = renderLandingBody(locale)
    const entries = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-gallery-item]'))
    expect(entries.map(entry => entry.dataset.galleryItem)).toEqual(['original', 'main', 'scene', 'detail', 'video'])
    expect(entries.at(-1)?.getAttribute('href')).toBe('/brand/showcase/citrus-demo.mp4')
    expect(document.querySelector('video')).toBeNull()
    expect(document.querySelectorAll('h1')).toHaveLength(1)
    expect(document.querySelector('[data-cta="landing-hero-try"]')?.getAttribute('href')).toBe(locale === 'en' ? '/en/try' : '/try')
    expect(document.querySelector('[data-cta="landing-hero-register"]')?.getAttribute('data-authed-href')).toBe('/dashboard')
    for (const entry of entries) {
      const image = entry.querySelector('img')!
      expect(image.alt).toBeTruthy()
      expect(image.width).toBeGreaterThan(0)
      expect(image.height).toBeGreaterThan(0)
      expect(image.closest('section')?.querySelector('h1')).toBeTruthy()
    }
  })

  it('切换大图、播放短片和关闭时同步媒体状态，保留视频键盘控制', () => {
    document.body.innerHTML = renderLandingBody('zh-CN')
    const dialog = document.querySelector('dialog')!
    dialog.showModal = () => { dialog.open = true }
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
    initProductGallery()
    document.querySelector<HTMLAnchorElement>('[data-gallery-item="original"]')!.click()
    expect(dialog.open).toBe(true)
    expect(dialog.querySelector('img')?.getAttribute('src')).toContain('studio-before')
    expect(play).not.toHaveBeenCalled()
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    const video = dialog.querySelector('video')!
    expect(video.controls).toBe(true)
    expect(play).toHaveBeenCalledOnce()
    video.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(pause).not.toHaveBeenCalled()
    dialog.querySelector<HTMLButtonElement>('[data-gallery-next]')!.click()
    expect(pause).toHaveBeenCalledOnce()
    expect(dialog.querySelector('video')).toBeNull()
    dialog.querySelector<HTMLButtonElement>('[data-gallery-prev]')!.click()
    dialog.open = false
    dialog.dispatchEvent(new Event('close'))
    expect(pause).toHaveBeenCalledTimes(2)
    expect(dialog.querySelector('video')).toBeNull()
  })
})
