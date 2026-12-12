import { useContext, useEffect, useRef, useState } from 'react'
import { UNSAFE_LocationContext } from 'react-router-dom'
import { Alert, App, Button, Image, Popover, Space, Spin, Tag, Tooltip } from 'antd'
import {
  ClockCircleOutlined,
  CloseOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { useTranslation } from 'react-i18next'
import VideoPlayer from '@/components/VideoPlayer'
import VideoPoster from '@/components/VideoPoster'
import type { TaskCenterDetail, TaskCenterMedia, TaskTool } from '@shared/task-center'
import { useRecoveredTask } from './useRecoveredTask'
import { useTaskCenter } from './context'
import {
  formatCaughtError,
  formatTaskErrorMessage,
  localizedTaskBillingLabel,
  localizedTaskStateLabel,
  taskToolLabel,
} from './format'
import { assertRecoveryActor, prepareRecoveryParameters, readRecoveryImage, type PreparedRecoveryParameters } from './recoveryMedia'
import type { TaskActor } from './client'
import { useUserStore } from '@/store/useUserStore'

export interface RecoveryActionContext { actor: TaskActor; signal: AbortSignal }
interface Props {
  tools: readonly TaskTool[]
  projectId?: string
  /** 原画布在本机不可用时，允许在当前画布以独立模式恢复任意画布任务。 */
  allowDetachedCanvas?: boolean
  onUseImage?: (result: TaskCenterMedia, image: Awaited<ReturnType<typeof readRecoveryImage>>, detail: TaskCenterDetail, context: RecoveryActionContext) => Promise<void> | void
  onLoadParameters?: (prepared: PreparedRecoveryParameters, detail: TaskCenterDetail, context: RecoveryActionContext) => Promise<void | boolean> | void | boolean
  onAddResult?: (result: TaskCenterMedia, detail: TaskCenterDetail, context: RecoveryActionContext) => Promise<void> | void
  blockedReason?: string
  onObserve?: (detail: TaskCenterDetail, context: RecoveryActionContext) => Promise<void>
}

export default function TaskRecoveryPanel(props: Props) {
  const location = useContext(UNSAFE_LocationContext)
  const owner = useUserStore(state => state.userId), scope = useUserStore(state => state.account?.runtimeScope)
  if (!location || !new URLSearchParams(location.location.search).has('task')) return null
  return <RecoveryPanelContent key={`${owner}:${scope}:${location.location.pathname}:${new URLSearchParams(location.location.search).get('task')}`} {...props}/>
}

function RecoveryPanelContent({ tools, projectId, allowDetachedCanvas, onUseImage, onLoadParameters, onAddResult, blockedReason, onObserve }: Props) {
  const { t } = useTranslation('taskCenter')
  const recovery = useRecoveredTask(tools, projectId, true, allowDetachedCanvas), center = useTaskCenter()
  const { message } = App.useApp()
  const [busy, setBusy] = useState(false), [actionError, setActionError] = useState<string>()
  const controller = useRef<AbortController>()
  const version = `${recovery.actor?.owner}:${recovery.actor?.scope}:${recovery.identity?.taskKey}`
  useEffect(() => { const request = new AbortController(); controller.current = request; return () => request.abort() }, [version])
  useEffect(() => {
    if (!recovery.data || !recovery.actor || !onObserve || !controller.current) return
    const context = { actor: recovery.actor, signal: controller.current.signal }
    void onObserve(recovery.data, context).catch(error => {
      if (!context.signal.aborted) {
        setActionError(formatCaughtError(error, 'taskCenter:errors.recoveryFailed'))
      }
    })
  }, [recovery.data, onObserve, recovery.actor])

  if (!recovery.present) return null

  if (recovery.invalid) {
    return (
      <div className="task-recovery-panel task-recovery-banner">
        <Alert
          type="error"
          showIcon
          message={t('recovery.invalidLink')}
          action={<Button size="small" type="text" onClick={recovery.close}>{t('actions.close')}</Button>}
          style={{ width: '100%' }}
        />
      </div>
    )
  }

  if (!recovery.enabled) {
    return (
      <div className="task-recovery-panel task-recovery-banner">
        <Alert
          type="info"
          showIcon
          message={t('recovery.serviceUnavailable')}
          action={<Button size="small" type="text" onClick={recovery.close}>{t('actions.close')}</Button>}
          style={{ width: '100%' }}
        />
      </div>
    )
  }

  if (recovery.loading) {
    return (
      <div className="task-recovery-panel task-recovery-banner is-loading">
        <Spin size="small" />
        <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{t('recovery.loading')}</span>
      </div>
    )
  }

  if (recovery.error) {
    return (
      <div className="task-recovery-panel task-recovery-banner">
        <Alert
          type="warning"
          showIcon
          message={t('recovery.detailLoadFailed')}
          description={formatCaughtError(recovery.error, 'taskCenter:errors.detailLoadFailed')}
          action={
            <Space size="small">
              <Button size="small" onClick={recovery.refresh}>{t('actions.reload')}</Button>
              <Button size="small" type="text" onClick={recovery.close}>{t('actions.close')}</Button>
            </Space>
          }
          style={{ width: '100%' }}
        />
      </div>
    )
  }

  const detail = recovery.data
  if (!detail) return null

  const run = async (operation: (context: RecoveryActionContext) => Promise<void>) => {
    if (!recovery.actor || !controller.current || blockedReason || busy) return
    const context = { actor: recovery.actor, signal: controller.current.signal }
    setBusy(true); setActionError(undefined)
    try { await operation(context); assertRecoveryActor(context.actor, context.signal) }
    catch (error) {
      if (!context.signal.aborted) {
        const msg = formatCaughtError(error, 'taskCenter:errors.actionFailed')
        setActionError(msg)
        message.error(msg)
      }
    }
    finally { if (!context.signal.aborted) setBusy(false) }
  }

  const medias = detail.results.filter((result): result is TaskCenterMedia => result.kind !== 'text')
  const textResults = detail.results.filter(result => result.kind === 'text')

  const loadParameters = () => void run(async context => {
    if (!detail || !onLoadParameters) return
    const prepared = await prepareRecoveryParameters(detail, context.actor, context.signal)
    const applied = await onLoadParameters(prepared, detail, context)
    assertRecoveryActor(context.actor, context.signal)
    if (applied !== false) {
      requestAnimationFrame(() => {
        if (!context.signal.aborted) {
          const button = document.querySelector<HTMLElement>('[data-task-generate]')
          button?.scrollIntoView({ block: 'center', behavior: 'smooth' })
          button?.focus()
        }
      })
      message.success(t('recovery.paramsRestored'))
    }
  })

  const applyMedia = (result: TaskCenterMedia) => void run(async context => {
    if (!onUseImage || result.kind !== 'image') return
    const measured = await readRecoveryImage(result, context.actor, context.signal)
    await onUseImage(result, measured, detail, context)
  })

  const addResult = (result: TaskCenterMedia) => void run(async context => {
    if (!onAddResult) return
    await onAddResult(result, detail, context)
  })

  const detached = !!allowDetachedCanvas && detail.task.origin?.entry === 'canvas' && detail.task.origin.projectId !== projectId
  const toolName = taskToolLabel(detail.task.tool, 'history')
  const billingLabel = localizedTaskBillingLabel(detail.task)
  const detailError = formatTaskErrorMessage(detail.task, detail.errorMessage)

  return (
    <div className="task-recovery-panel task-recovery-banner" role="region" aria-label={t('recovery.bannerAria')}>
      <div className="task-recovery-banner-main">
        <div className="task-recovery-banner-left">
          <ClockCircleOutlined className="task-recovery-banner-icon" />
          <span className="task-recovery-banner-title">
            {t('recovery.bannerPrefix')}<strong>{toolName}</strong>
          </span>
          <Tag
            bordered={false}
            color={detail.task.state === 'succeeded' ? 'success' : detail.task.state === 'failed' ? 'error' : 'default'}
            style={{ margin: 0, fontSize: 12, lineHeight: '20px', padding: '0 6px' }}
          >
            {localizedTaskStateLabel(detail.task)}
          </Tag>
          {medias.length > 0 ? (
            <span className="task-recovery-meta-tag">{t('recovery.mediaCount', { count: medias.length })}</span>
          ) : null}
          {billingLabel ? (
            <span className="task-recovery-meta-tag">{billingLabel}</span>
          ) : null}
          {detached ? (
            <span className="task-recovery-meta-tag" title={t('recovery.detachedNotice')}>{t('recovery.detachedTag')}</span>
          ) : detail.task.origin?.entry === 'canvas' && detail.task.origin.sceneId !== undefined ? (
            <span className="task-recovery-meta-tag">{t('recovery.originScene', { sceneId: detail.task.origin.sceneId })}</span>
          ) : null}
        </div>

        <div className="task-recovery-banner-actions">
          {onLoadParameters ? (
            <Tooltip title={!detail.params ? t('recovery.noParamsTooltip') : undefined}>
              <Button
                size="small"
                type="primary"
                disabled={!detail.params || !!blockedReason}
                loading={busy}
                onClick={loadParameters}
              >
                {t('recovery.restoreParams')}
              </Button>
            </Tooltip>
          ) : null}

          {medias.length === 1 ? (
            <div className="task-recovery-single-media">
              {medias[0].availability === 'available' ? (
                <Popover
                  content={
                    <div style={{ textAlign: 'center' }}>
                      {medias[0].kind === 'video' ? (
                        <VideoPlayer
                          reference={{
                            objectKey: medias[0].objectKey,
                            url: medias[0].url,
                            expiresAt: Date.parse(medias[0].urlExpiresAt),
                            retentionExpiresAt: detail.task.resultExpiresAt ?? undefined,
                          }}
                          ownerId={recovery.actor?.owner}
                        />
                      ) : (
                        <Image
                          src={medias[0].url}
                          alt={t('recovery.resultAlt')}
                          width={140}
                          height={140}
                          style={{ objectFit: 'contain', borderRadius: 4 }}
                        />
                      )}
                    </div>
                  }
                  placement="bottom"
                >
                  {medias[0].kind === 'video' ? (
                    <span className="task-recovery-thumb-single is-video">
                      <VideoPoster variant="cover" posterKey={medias[0].video?.posterKey} videoKey={medias[0].objectKey} ownerId={recovery.actor?.owner} retentionExpiresAt={detail.task.resultExpiresAt ?? undefined} />
                    </span>
                  ) : (
                    <img
                      src={medias[0].url}
                      alt={t('recovery.resultAlt')}
                      className="task-recovery-thumb-single"
                    />
                  )}
                </Popover>
              ) : null}
              {onUseImage && medias[0].kind === 'image' && medias[0].availability === 'available' ? (
                <Button
                  size="small"
                  disabled={!!blockedReason}
                  loading={busy}
                  onClick={() => applyMedia(medias[0])}
                >
                  {t('recovery.useImageToEdit')}
                </Button>
              ) : null}
              {onAddResult && medias[0].availability === 'available' ? (
                <Button
                  size="small"
                  disabled={!!blockedReason}
                  loading={busy}
                  onClick={() => addResult(medias[0])}
                >
                  {t('recovery.addToCanvas')}
                </Button>
              ) : null}
            </div>
          ) : medias.length > 1 ? (
            <div className="task-recovery-media-strip">
              {medias.map(result => (
                <Popover
                  key={`${result.ordinal}:${result.objectKey}`}
                  placement="bottom"
                  content={
                    <div style={{ textAlign: 'center', maxWidth: 180 }}>
                      {result.availability !== 'available' ? (
                        <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          {result.availability === 'expired'
                            ? t('recovery.resultExpired', { index: result.ordinal + 1 })
                            : t('recovery.resultUnavailable', { index: result.ordinal + 1 })}
                        </p>
                      ) : (
                        <>
                          {result.kind === 'video' ? (
                            <VideoPlayer
                              reference={{
                                objectKey: result.objectKey,
                                url: result.url,
                                expiresAt: Date.parse(result.urlExpiresAt),
                                retentionExpiresAt: detail.task.resultExpiresAt ?? undefined,
                              }}
                              ownerId={recovery.actor?.owner}
                            />
                          ) : (
                            <Image
                              src={result.url}
                              alt={t('recovery.indexedResultAlt', { index: result.ordinal + 1 })}
                              width={140}
                              height={140}
                              style={{ objectFit: 'contain', borderRadius: 4 }}
                            />
                          )}
                          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {onUseImage && result.kind === 'image' ? (
                              <Button
                                size="small"
                                type="primary"
                                disabled={!!blockedReason}
                                loading={busy}
                                onClick={() => applyMedia(result)}
                              >
                                {t('recovery.useImageToEdit')}
                              </Button>
                            ) : null}
                            {onAddResult ? (
                              <Button
                                size="small"
                                disabled={!!blockedReason}
                                loading={busy}
                                onClick={() => addResult(result)}
                              >
                                {t('recovery.addToCanvas')}
                              </Button>
                            ) : null}
                          </div>
                        </>
                      )}
                    </div>
                  }
                >
                  <div
                    className="task-recovery-thumb-item"
                    role="button"
                    tabIndex={0}
                    title={t('recovery.thumbTooltip', { index: result.ordinal + 1 })}
                  >
                    {result.kind === 'video'
                      ? <span className="task-recovery-video-thumb"><VideoPoster variant="cover" posterKey={result.video?.posterKey} videoKey={result.objectKey} ownerId={recovery.actor?.owner} retentionExpiresAt={detail.task.resultExpiresAt ?? undefined} /></span>
                      : <img src={result.url} alt={t('recovery.indexedResultAlt', { index: result.ordinal + 1 })} />}
                    <span className="task-recovery-thumb-index">{result.ordinal + 1}</span>
                  </div>
                </Popover>
              ))}
            </div>
          ) : null}

          {textResults.map((result, index) => (
            <Button
              key={index}
              size="small"
              onClick={() => void run(async context => {
                assertRecoveryActor(context.actor, context.signal)
                await navigator.clipboard.writeText(result.editedText ?? result.text)
                message.success(t('recovery.resultCopied'))
              })}
            >
              {t('actions.copyResult')}
            </Button>
          ))}

          <Button
            size="small"
            onClick={() => center?.show(detail.task)}
            title={t('recovery.viewDetailsTooltip')}
          >
            {t('recovery.viewDetails')}
          </Button>

          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={recovery.refresh}
            title={t('recovery.reloadTooltip')}
          />

          <Button
            size="small"
            type="text"
            className="task-recovery-banner-close"
            icon={<CloseOutlined />}
            onClick={recovery.close}
            disabled={busy}
            title={t('recovery.exitTooltip')}
          >
            {t('recovery.exit')}
          </Button>
        </div>
      </div>

      {detailError ? (
        <Alert type="warning" showIcon message={detailError} style={{ margin: 0 }} />
      ) : null}
      {detached ? <Alert type="info" showIcon message={t('recovery.detachedNotice')} style={{ margin: 0 }} /> : null}
      {blockedReason ? (
        <Alert type="info" showIcon message={blockedReason} style={{ margin: 0 }} />
      ) : null}
      {actionError ? (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => setActionError(undefined)}
          message={actionError}
          style={{ margin: 0 }}
        />
      ) : null}
    </div>
  )
}
