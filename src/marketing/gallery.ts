// 首页缩略图保留直达素材的链接，不支持原生弹窗时仍能查看原图和短片。
export function initProductGallery(): void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-gallery-dialog]')
  if (!dialog?.showModal) return

  const entries = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-gallery-item]'))
  const media = dialog.querySelector<HTMLElement>('[data-gallery-media]')
  const title = dialog.querySelector<HTMLElement>('[data-gallery-title]')
  const description = dialog.querySelector<HTMLElement>('[data-gallery-description]')
  if (!media || !title || !description || !entries.length) return

  let index = 0
  const clear = () => {
    const video = media.querySelector('video')
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
    media.replaceChildren()
  }

  const show = (next: number) => {
    index = (next + entries.length) % entries.length
    const item = entries[index]
    const label = item.querySelector('[data-gallery-label]')?.textContent ?? ''
    const thumbnail = item.querySelector('img')
    if (!thumbnail) return
    clear()
    title.textContent = label
    description.textContent = item.dataset.description ?? ''
    if (!dialog.open) dialog.showModal()

    if (item.dataset.galleryItem === 'video') {
      // 仅在访客打开短片时请求视频。浏览器阻止自动播放时保留原生播放控件。
      const video = document.createElement('video')
      video.controls = true
      video.playsInline = true
      video.muted = true
      video.poster = thumbnail.src
      video.setAttribute('aria-label', label)
      video.addEventListener('error', () => {
        if (!media.contains(video)) return
        const link = document.createElement('a')
        link.href = item.href
        link.textContent = item.dataset.fallback ?? label
        media.replaceChildren(link)
      }, { once: true })
      media.append(video)
      video.src = item.href
      void video.play().catch(() => {})
    } else {
      media.append(thumbnail.cloneNode())
    }
  }

  entries.forEach((item, i) => {
    item.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return
      event.preventDefault()
      show(i)
    })
  })
  dialog.querySelector('[data-gallery-prev]')?.addEventListener('click', () => show(index - 1))
  dialog.querySelector('[data-gallery-next]')?.addEventListener('click', () => show(index + 1))
  dialog.addEventListener('keydown', event => {
    if (event.target instanceof HTMLVideoElement) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    show(index + (event.key === 'ArrowRight' ? 1 : -1))
  })
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close()
  })
  dialog.addEventListener('close', () => {
    if (!dialog.open) clear()
  })
}
