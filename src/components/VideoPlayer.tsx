import { useEffect, useRef, useState } from 'react'
import { Button, Spin } from 'antd'
import { useTranslation } from 'react-i18next'
import { readOwnedVideoUrl, type OwnedVideoReference } from '@/services/api/ownedVideos'
import { useUserStore } from '@/store/useUserStore'

export default function VideoPlayer({ reference, ownerId }: { reference: OwnedVideoReference; ownerId?: string }) {
  const { t } = useTranslation('common')
  const userId = useUserStore(state => state.userId)
  const video = useRef<HTMLVideoElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [source, setSource] = useState<{ url: string; expiresAt?: number }>()
  const [error, setError] = useState<string>()
  /** 媒体加载失败只自动换签一次，避免坏文件造成无限重试。 */
  const autoRetryRef = useRef(0)
  /** 换签前正在播放时，换签成功后恢复播放；用户手势仍在有效期内。 */
  const playingRef = useRef(false)
  const resumeRef = useRef(false)
  const { objectKey, retentionExpiresAt } = reference
  useEffect(() => { autoRetryRef.current = 0 }, [objectKey])
  useEffect(() => {
    const controller = new AbortController()
    const element = video.current
    let timer: ReturnType<typeof setTimeout> | undefined
    if (!objectKey) {
      // 资产预览只接受 R2 对象键，不回退到可能已过期的供应商临时地址。
      queueMicrotask(() => { if (!controller.signal.aborted) { setSource(undefined); setError(t('preview.videoMissingObject')) } })
      return () => controller.abort()
    }
    queueMicrotask(() => { if (!controller.signal.aborted) { setSource(undefined); setError(undefined) } })
    void readOwnedVideoUrl({ objectKey, retentionExpiresAt }, { ownerId, signal: controller.signal })
      .then(signed => {
        if (controller.signal.aborted) return
        setSource({ url: signed.url, expiresAt: signed.expiresAt })
        const expiry = Math.min(signed.expiresAt ?? Infinity, retentionExpiresAt ? new Date(retentionExpiresAt).getTime() : Infinity)
        // 后台标签页的计时器可能被节流；回到前台后 onError 会再兜底换签一次。
        if (Number.isFinite(expiry)) timer = setTimeout(() => setAttempt(value => value + 1), Math.max(1000, expiry - Date.now() - 1000))
      }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : t('preview.videoLoadFailed')) })
    return () => {
      controller.abort()
      clearTimeout(timer)
      element?.pause()
      element?.removeAttribute('src')
      element?.load()
    }
  }, [objectKey, retentionExpiresAt, ownerId, userId, attempt, t])

  const onError = () => {
    // 清理源时 load() 也会触发 error，此时元素已没有 src，不应再发起签名请求。
    if (!video.current?.getAttribute('src')) return
    if (objectKey && autoRetryRef.current < 1) {
      autoRetryRef.current += 1
      resumeRef.current = playingRef.current
      setAttempt(value => value + 1)
      return
    }
    setError(t('preview.videoPlayFailed'))
  }

  useEffect(() => {
    if (!source || !resumeRef.current) return
    resumeRef.current = false
    void video.current?.play().catch(() => undefined)
  }, [source])

  return <div className="preview-video-frame">
    {!source && !error && <Spin />}
    {error && <div role="alert">{error}<Button onClick={() => { autoRetryRef.current = 0; setAttempt(value => value + 1) }}>{t('actions.retryLoad')}</Button></div>}
    <video ref={video} src={source?.url} controls playsInline preload="metadata" aria-label={t('preview.videoPreviewAria')}
      onPlay={() => { playingRef.current = true }} onPause={() => { playingRef.current = false }}
      onPlaying={() => { autoRetryRef.current = 0 }} onError={onError} style={{ maxWidth: '80vw', maxHeight: '75vh' }} />
  </div>
}
