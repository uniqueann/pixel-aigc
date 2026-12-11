import { useEffect, useRef, useState } from 'react'
import { PlayCircleOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import { readOwnedVideoUrl } from '@/services/api/ownedVideos'
import { useUserStore } from '@/store/useUserStore'
import CoverPlaceholder from './CoverPlaceholder'

interface SignedPoster { key: string; url: string; userId: string | null; ownerId?: string }

export default function VideoPoster({ posterKey, videoKey, ownerId, retentionExpiresAt, variant = 'strip' }: {
  posterKey?: string
  /** 视频 R2 对象键：没有 posterKey 时用首帧充当封面。 */
  videoKey?: string
  ownerId?: string
  retentionExpiresAt?: string
  /** strip 用于自由画布结果条；cover 用于作品墙封面（同图铺底 + 统一占位）。 */
  variant?: 'strip' | 'cover'
}) {
  const { t } = useTranslation('common')
  const userId = useUserStore(state => state.userId)
  const anchorRef = useRef<HTMLSpanElement>(null)
  /** 作品封面在进入视口后才请求签名，避免一次渲染几十个视频元数据。 */
  const [visible, setVisible] = useState(variant !== 'cover')
  const [media, setMedia] = useState<SignedPoster>()
  const [failedKey, setFailedKey] = useState<string>()
  const mediaKey = posterKey ?? (variant === 'cover' && visible ? videoKey : undefined)

  useEffect(() => {
    if (variant !== 'cover' || !videoKey || posterKey || visible) return
    const target = anchorRef.current?.closest('.assets-cover') ?? anchorRef.current
    if (!target || typeof IntersectionObserver !== 'function') { setVisible(true); return }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect() }
    }, { rootMargin: '200px 0px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [posterKey, variant, videoKey, visible])

  useEffect(() => {
    if (!mediaKey || mediaKey === failedKey) return
    const controller = new AbortController()
    void readOwnedVideoUrl({ objectKey: mediaKey, retentionExpiresAt }, { ownerId, signal: controller.signal })
      .then(signed => { if (!controller.signal.aborted) setMedia({ key: mediaKey, url: signed.url, userId, ownerId }) })
      .catch(() => { if (!controller.signal.aborted) setFailedKey(mediaKey) })
    return () => controller.abort()
  }, [mediaKey, failedKey, ownerId, retentionExpiresAt, userId])

  // 铺底与海报共用同一个守卫：posterKey/videoKey 变化后不会闪上一张的铺底。
  if (!media || !mediaKey || mediaKey === failedKey
    || media.key !== mediaKey || media.userId !== userId || media.ownerId !== ownerId) {
    const placeholder = variant === 'cover'
      ? <CoverPlaceholder icon={<PlayCircleOutlined />} />
      : <span className="preview-video-poster"><PlayCircleOutlined /> {t('preview.videoPosterBadge')}</span>
    // display:contents 不参与布局，只为观察封面是否进入视口。
    return <span ref={anchorRef} className="video-poster-anchor">{placeholder}</span>
  }

  if (media.key === posterKey) {
    return (
      <>
        {variant === 'cover'
          ? <img className="cover-backdrop" src={media.url} alt="" loading="lazy" decoding="async" />
          : null}
        <img
          src={media.url}
          loading="lazy"
          decoding="async"
          alt={variant === 'cover' ? '' : t('preview.videoPosterAlt')}
          onError={() => setFailedKey(mediaKey)}
        />
      </>
    )
  }

  // 没有服务端海报时，用暂停的视频首帧兜底；外层按钮仍负责打开预览。
  return (
    <video
      className="assets-cover-video"
      src={media.url}
      preload="metadata"
      muted
      playsInline
      tabIndex={-1}
      aria-hidden="true"
      onLoadedMetadata={(event) => {
        const video = event.currentTarget
        const target = Number.isFinite(video.duration) ? Math.min(0.1, Math.max(0, video.duration / 2)) : 0.1
        try { video.currentTime = target } catch { /* 元数据未就绪时忽略，浏览器会保留首帧 */ }
      }}
      onError={() => setFailedKey(mediaKey)}
    />
  )
}
