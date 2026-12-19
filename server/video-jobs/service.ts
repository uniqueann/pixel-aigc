import { createHash, randomUUID } from 'node:crypto'
import { taskOriginSchema, validTaskOrigin } from '../../shared/task-center.js'
import sharp from 'sharp'
import { z } from 'zod'
import { VIDEO_PROMPT_MAX } from '../../shared/prompt-limits.js'
import { HAPPY_WAN_REPLICATION_PROFILE, HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, SEEDANCE_VIDEO_MODEL, VIDEO_RATIOS, VIDEO_RESOLUTIONS, videoModel, videoModelModes, videoModelCredits, videoGenerateAudio, type VideoResult } from '../../shared/video-models.js'
import { VIDEO_REPLICATION_RATIOS, VIDEO_REPLICATION_SIZES, videoReplicationCredits } from '../../shared/video-replication.js'
import { resolveVideoReference } from './reference-video.js'
import { videoReplicationPricing } from './replication-pricing.js'
import type { authenticate } from '../auth.js'
import { runtimeScope, withIdentity } from '../db.js'
import { HttpError } from '../errors.js'
import { requireActive } from '../members.js'
import { getObjectLimited, putObject } from '../storage.js'
import { noopBilling, createSqlBilling } from '../image-jobs/billing.js'
import { reserveAndCreateJob } from '../image-jobs/lifecycle.js'
import { createSqlStore } from '../image-jobs/repository.js'
import { defaultImageJobRuntime, finalizeJob, isSafeObjectKey, type ImageJobRuntime } from '../image-jobs/service.js'
import type { ImageJobBundle, ImageJobStore, ImageJobItemRow } from '../image-jobs/types.js'
import { seedanceProvider } from '../video-providers/seedance/index.js'
import { videoCallbackUrl } from '../video-providers/seedance/config.js'
import { videoProviderById, videoModelAvailable } from '../video-providers/registry.js'
import { VIDEO_MAX_BYTES } from '../video-providers/download.js'
import { validH3VideoShape } from '../video-providers/ai-gateway/validation.js'
import { validFalVideoShape } from '../video-providers/fal/validation.js'
import { probeVideo } from '../video-providers/metadata.js'
import { VideoProviderError, type VideoProvider } from '../video-providers/types.js'

type User = Awaited<ReturnType<typeof authenticate>>
export const VIDEO_DEADLINE_MS = 75 * 60 * 1000
export const VIDEO_TRANSFER_WINDOW_MS = 15 * 60 * 1000
export const VIDEO_USER_CONCURRENCY = 1
export const VIDEO_HOURLY_LIMIT = 6
export const VIDEO_GLOBAL_CONCURRENCY = 5

const common = {
  prompt: z.string().trim().min(1, '请填写视频描述').max(VIDEO_PROMPT_MAX, `视频描述不能超过 ${VIDEO_PROMPT_MAX} 字`),
  size: z.object({ width: z.number().int().positive().max(20000), height: z.number().int().positive().max(20000) }).strict(),
  count: z.literal(1), durationSeconds: z.union([z.literal(5), z.literal(10)]),
  resolution: z.enum(VIDEO_RESOLUTIONS), generateAudio: z.boolean().optional(),
}
export const createVideoTaskSchema = z.object({
  capability: z.literal('text_to_video'), requestId: z.uuid(),
  origin: taskOriginSchema.optional(),
  modelProfileId: z.string().min(1).default(SEEDANCE_VIDEO_MODEL.id),
  priceVersion: z.string().min(1),
  params: z.discriminatedUnion('mode', [
    z.object({ ...common, mode: z.literal('text_to_video'), ratio: z.enum(VIDEO_RATIOS) }).strict(),
    z.object({ ...common, mode: z.literal('video_replication'), ratio: z.enum(VIDEO_REPLICATION_RATIOS),
      prompt: z.string().trim().max(VIDEO_PROMPT_MAX), durationSeconds: z.number().int().min(4).max(15),
      resolution: z.literal('720p'), generateAudio: z.boolean(), referenceVideoKey: z.string().min(1).max(512),
      sourceImageKey: z.string().min(1).max(512) }).strict(),
    z.object({ ...common, mode: z.literal('image_to_video'), ratio: z.literal('adaptive'),
      sourceImageKey: z.string().min(1).max(512), sourceImageUrl: z.string().max(4000).optional() }).strict(),
  ]),
}).strict().superRefine((value,ctx) => {
  if (!validTaskOrigin(value.origin,value.capability,value.params.mode)) ctx.addIssue({ code: 'custom',message: '视频任务来源无效',path: ['origin'] })
  const profile = videoModel(value.modelProfileId)
  const params = value.params
  const replica = params.mode === 'video_replication'
  if (replica) {
    const expected = VIDEO_REPLICATION_SIZES[params.ratio]
    if (value.origin?.entry !== 'canvas' || value.origin.projectSource !== 'local'
      || params.size.width !== expected.width || params.size.height !== expected.height) {
      ctx.addIssue({ code: 'custom', message: '视频复刻需要本地画布来源和正确的输出画幅', path: ['params'] })
    }
    if (profile && videoModelModes(profile).includes('video_replication')) {
      const expectsAudio = profile.audioMode === 'native'
      if (params.generateAudio !== expectsAudio) {
        ctx.addIssue({
          code: 'custom',
          message: expectsAudio
            ? `${profile.label} 仅提供原生有声视频，请修改声音设置后重新生成`
            : `${profile.label} 视频复刻仅支持无声输出`,
          path: ['params', 'generateAudio'],
        })
      }
    }
  }
  if (!profile || !videoModelModes(profile).includes(params.mode)
    || (!replica && videoModelCredits(profile, params.resolution, params.durationSeconds) === undefined)) {
    ctx.addIssue({ code: 'custom', message: '所选模型不支持此生成方式、分辨率或时长', path: ['params'] })
  }
})
type VideoRequest = z.infer<typeof createVideoTaskSchema>

export interface VideoJobRuntime extends ImageJobRuntime {
  videoProvider: VideoProvider
  readSource: typeof getObjectLimited
  writeVideo: typeof putObject
  probe: typeof probeVideo
  callbackUrl: (jobId: string, scope: string) => string
}

export function defaultVideoJobRuntime(): VideoJobRuntime {
  return { ...defaultImageJobRuntime(), videoProvider: seedanceProvider, readSource: getObjectLimited,
    writeVideo: putObject, probe: probeVideo, callbackUrl: videoCallbackUrl }
}

interface PreparedVideoSource {
  url: string
  width: number
  height: number
  mimeType?: string
  reference?: { url: string; durationSeconds: number }
}

function requireVideoPrice(parsed: VideoRequest) {
  const replication = parsed.params.mode === 'video_replication'
  const pricing = replication ? videoReplicationPricing(process.env, parsed.modelProfileId) : undefined
  const expected = replication ? pricing?.version : videoModel(parsed.modelProfileId)?.pricing.version
  if (parsed.priceVersion !== expected) throw new HttpError(409, '视频价格已更新，请刷新配置后重新确认', 'VIDEO_PRICE_CHANGED')
  return pricing
}

function providerFor(id: string, runtime: VideoJobRuntime) {
  return runtime.videoProvider.id === id ? runtime.videoProvider : videoProviderById(id)
}

export function videoFingerprint(parsed: VideoRequest, previousAudio?: boolean) {
  // 临时签名地址会变化，幂等只使用持久的对象标识和生成参数。
  // 保留原有字段顺序，旧请求缺省的声音设置按原任务比较，不改变历史指纹。
  const values = parsed.params
  const params = { prompt: values.prompt, size: values.size, count: values.count, durationSeconds: values.durationSeconds,
    resolution: values.resolution, generateAudio: values.generateAudio ?? previousAudio ?? videoGenerateAudio(videoModel(parsed.modelProfileId)),
    mode: values.mode, ratio: values.ratio, ...('sourceImageKey' in values ? { sourceImageKey: values.sourceImageKey } : {}),
    ...(values.mode === 'video_replication' ? { referenceVideoKey: values.referenceVideoKey } : {}) }
  return createHash('sha256').update(JSON.stringify({ params, modelProfileId: parsed.modelProfileId, priceVersion: parsed.priceVersion })).digest('hex')
}

async function existingVideo(store: ImageJobStore, parsed: VideoRequest) {
  const job = await store.findByRequestId(parsed.requestId)
  if (!job) return undefined
  if (job.capability !== 'text_to_video' || job.request_fingerprint !== videoFingerprint(parsed, job.params.generateAudio === true)) {
    throw new HttpError(409, '请求标识已用于其他任务', 'REQUEST_CONFLICT')
  }
  return { job, items: await store.listItems(job.id) }
}

function validateNewAudio(parsed: VideoRequest) {
  const profile = videoModel(parsed.modelProfileId)
  if (profile?.audioMode === 'native' && parsed.params.generateAudio === false) {
    throw new HttpError(400, `${profile.label} 仅提供原生有声视频，请修改声音设置后重新生成`, 'VIDEO_PARAMS_INVALID')
  }
  if (parsed.params.mode === 'video_replication' && profile && profile.audioMode !== 'native' && parsed.params.generateAudio !== false) {
    throw new HttpError(400, `${profile.label} 视频复刻仅支持无声输出`, 'VIDEO_PARAMS_INVALID')
  }
}

export async function prepareVideoSource(userId: string, parsed: VideoRequest, runtime: VideoJobRuntime): Promise<PreparedVideoSource | undefined> {
  if (parsed.params.mode === 'text_to_video') return undefined
  const key = parsed.params.sourceImageKey
  if (!isSafeObjectKey(userId, key) || key.includes('/video/')) throw new HttpError(400, '原图对象无效或无权访问', 'INVALID_SOURCE')
  const object = await runtime.readSource(key, 20 * 1024 * 1024, AbortSignal.timeout(20_000))
  const metadata = await sharp(object.bytes, { limitInputPixels: 40_000_000 }).metadata().catch(() => undefined)
  const rotated = metadata?.orientation !== undefined && metadata.orientation >= 5
  const width = (rotated ? metadata?.height : metadata?.width) ?? 0, height = (rotated ? metadata?.width : metadata?.height) ?? 0
  const profile = videoModel(parsed.modelProfileId)
  const constrained = parsed.params.mode === 'image_to_video' && (profile?.provider === 'ai-gateway' || profile?.provider === 'fal')
  const min256 = parsed.params.mode === 'image_to_video'
    && (profile?.provider === 'ai-gateway' || profile?.id === HAPPY_WAN_VIDEO_MODEL.id)
  const min = min256 ? 256 : 300, max = constrained ? 5760 : 6000
  if (!metadata || !['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) > 1
    || width < min || height < min || width > max || height > max || width / height < .4 || width / height > 2.5) {
    throw new HttpError(400, `请使用静态 JPEG、PNG 或 WebP 图片，每边 ${min}–${max} 像素，宽高比在 0.4–2.5 之间`, 'VIDEO_IMAGE_NOT_SUPPORTED')
  }
  return { url: (await runtime.signRead(key, 7200)).url, width, height,
    ...(parsed.params.mode === 'video_replication' ? { mimeType: `image/${metadata.format}` } : {}) }
}

export async function createVideoJobInStore(store: ImageJobStore, user: Pick<User, 'id'>, parsed: VideoRequest, runtime: VideoJobRuntime, source?: PreparedVideoSource) {
  const existing = await existingVideo(store, parsed)
  if (existing) return { bundle: existing, created: false }
  const profile = videoModel(parsed.modelProfileId)
  if (!profile) throw new HttpError(400, '视频模型不存在', 'VIDEO_PARAMS_INVALID')
  validateNewAudio(parsed)
  if ((profile.provider === 'ai-gateway' || profile.provider === 'fal') && parsed.params.mode === 'image_to_video' && !source) {
    throw new HttpError(400, '视频首帧尚未校验', 'VIDEO_IMAGE_NOT_SUPPORTED')
  }
  const pricing = requireVideoPrice(parsed)
  await store.expireUserOverdue(new Date(runtime.now()))
  if (await store.hourlyCount() >= VIDEO_HOURLY_LIMIT) throw new HttpError(429, '每小时最多创建 6 个视频任务，请稍后重试', 'RATE_LIMIT')
  if (await store.userActiveCount() >= VIDEO_USER_CONCURRENCY) throw new HttpError(429, '已有视频正在生成，请完成后再试', 'USER_CONCURRENCY')
  if (await store.globalActiveCount() >= VIDEO_GLOBAL_CONCURRENCY) throw new HttpError(429, '视频服务当前任务较多，请稍后重试', 'GLOBAL_CONCURRENCY')
  const params = { ...parsed.params, generateAudio: videoGenerateAudio(profile, parsed.params.generateAudio) }
  if ('sourceImageUrl' in params) delete params.sourceImageUrl
  const amount = params.mode === 'video_replication'
    ? videoReplicationCredits(pricing, source?.reference?.durationSeconds ?? 0, params.durationSeconds)
    : videoModelCredits(profile, params.resolution, params.durationSeconds)
  if (amount === undefined) throw new HttpError(400, '视频报价不可用', 'VIDEO_PARAMS_INVALID')
  const bundle = await reserveAndCreateJob(store, runtime.billing, user.id, {
    id: randomUUID(), requestId: parsed.requestId, fingerprint: videoFingerprint(parsed),
    origin: parsed.origin,
    capability: 'text_to_video', modelProfileId: parsed.modelProfileId, provider: profile.provider,
    params, providerParams: { model: profile.model, priceVersion: parsed.priceVersion,
      ...(source ? { sourceDimensions: { width: source.width, height: source.height } } : {}),
      unitPrice: amount, phase: 'submitting' }, requestedCount: 1, warnings: [],
    creditsReserved: amount, billingState: 'reserved', deadlineAt: new Date(runtime.now() + VIDEO_DEADLINE_MS),
    nextPollAt: new Date(runtime.now() + 60_000),
  }, { capability: 'text_to_video', modelProfileId: parsed.modelProfileId, durationSeconds: params.durationSeconds,
    resolution: params.resolution, generateAudio: params.generateAudio, priceVersion: parsed.priceVersion, unitPrice: amount,
    ...(source?.reference ? { mode: params.mode, referenceDurationSeconds: source.reference.durationSeconds } : {}) })
  // 提交意图先落盘；进程中断后也不会再次创建上游任务。
  bundle.items[0] = await store.updateItem(bundle.job.id, 0, { status: 'submitted', attempts: 1 })
  return { bundle, created: true }
}

export function videoResultReference(bundle: ImageJobBundle): Omit<VideoResult, 'url' | 'expiresAt'> | undefined {
  const item = bundle.items[0]
  if (!item?.result_object_key || item.status !== 'succeeded') return undefined
  const meta = item.result_metadata ?? {}
  return { objectKey: item.result_object_key, ordinal: 0, width: item.result_width ?? 0, height: item.result_height ?? 0,
    mimeType: 'video/mp4', durationSeconds: Number(meta.durationSeconds), sizeBytes: Number(meta.sizeBytes),
    hasAudio: meta.hasAudio === true, posterKey: typeof meta.posterKey === 'string' ? meta.posterKey : undefined,
    retentionExpiresAt: new Date(bundle.job.expires_at).toISOString() }
}

export async function toClientVideoTask(bundle: ImageJobBundle, runtime: VideoJobRuntime = defaultVideoJobRuntime()) {
  const reference = videoResultReference(bundle)
  const ttl = Math.min(900, Math.floor((new Date(bundle.job.expires_at).getTime() - runtime.now()) / 1000))
  const videos: VideoResult[] = reference && ttl > 0
    ? [{ ...reference, ...await runtime.signRead(reference.objectKey, ttl) }] : []
  const failed = ['failed', 'expired'].includes(bundle.job.status)
  const errorMessage = failed ? bundle.job.error_message : undefined
  const refundedMessage = failed && bundle.job.billing_state === 'released' && bundle.job.credits_reserved > 0
    ? `${(errorMessage ?? '视频生成失败').replace('积分将退回', '积分已退回')}；本次预扣积分已退回` : errorMessage
  return {
    id: bundle.job.id, requestId: bundle.job.request_id, capability: 'text_to_video', status: bundle.job.status === 'expired' ? 'failed' : bundle.job.status,
    phase: ['queued', 'processing'].includes(bundle.job.status) ? bundle.job.provider_params.phase : undefined,
    params: bundle.job.params, modelProfileId: bundle.job.model_profile_id, resultVideos: videos,
    resultUrls: videos.map(video => video.url), warnings: bundle.job.warnings,
    errorCode: ['failed', 'expired'].includes(bundle.job.status) ? bundle.job.error_code : undefined,
    errorMessage: refundedMessage,
    creditsCost: bundle.job.credits_charged, retentionExpiresAt: new Date(bundle.job.expires_at).toISOString(),
    createdAt: new Date(bundle.job.created_at).toISOString(), updatedAt: new Date(bundle.job.updated_at).toISOString(),
  }
}

/** 提交返回与回调共享行锁；补齐标识时保留正在转存的租约和阶段。 */
export async function applyVideoSubmission(
  store: ImageJobStore, jobId: string, runtime: VideoJobRuntime,
  providerTaskId?: string, failure?: VideoProviderError, operation?: unknown,
) {
  const job = await store.findById(jobId)
  if (!job) throw new HttpError(404, '视频任务不存在', 'TASK_NOT_FOUND')
  const items = await store.listItems(job.id)
  if (providerTaskId) {
    const candidate = items[0].provider_task_id ?? job.provider_params.callbackTaskId
    if (candidate && candidate !== providerTaskId) throw new HttpError(409, '视频任务标识冲突', 'REQUEST_CONFLICT')
    items[0] = await store.updateItem(job.id, 0, { provider_task_id: providerTaskId })
  }
  if (['succeeded', 'failed', 'expired'].includes(job.status)) return { job, items }
  if (failure && !failure.ambiguous && !items[0].provider_task_id && !job.provider_params.callbackTaskId) {
    items[0] = await store.updateItem(job.id, 0, { status: 'failed', error_code: failure.code, error_message: failure.message })
    return finalizeJob(store, job, items, runtime, false)
  }
  const phase = job.provider_params.phase === 'submitting' && providerTaskId ? 'queued' : job.provider_params.phase
  const next = await store.updateJob(job.id, { provider_params: { ...job.provider_params, phase,
    ...(operation !== undefined ? { operation } : {}) }, next_poll_at: new Date(runtime.now()) })
  return { job: next, items }
}

export async function submitVideoTask(user: User, body: unknown, runtime = defaultVideoJobRuntime()) {
  const parsed = createVideoTaskSchema.parse(body)
  const existing = await withIdentity(user.id, user.email, async sql => {
    await requireActive(sql, user.id)
    return existingVideo(createSqlStore(sql, user.id, 'video'), parsed)
  })
  if (existing) return toClientVideoTask(existing, runtime)
  const profile = videoModel(parsed.modelProfileId)!
  validateNewAudio(parsed)
  if (!videoModelAvailable(profile.id, parsed.params.mode)) throw new HttpError(503, '所选视频模型尚未开放或配置不完整', 'VIDEO_UNAVAILABLE')
  requireVideoPrice(parsed)
  const source = await prepareVideoSource(user.id, parsed, runtime)
  if (source && parsed.params.mode === 'video_replication') {
    source.reference = await resolveVideoReference(user, parsed.params.referenceVideoKey, 7200, {
      requireHappyWanFrameRate: profile.id === HAPPY_WAN_REPLICATION_PROFILE.id,
      requireKlingV4Reference: profile.id === KLING_4_0_FLASH_REPLICATION_PROFILE.id,
    })
  }
  const created = await withIdentity(user.id, user.email, async sql => {
    await requireActive(sql, user.id)
    await sql`select pg_advisory_xact_lock(91517003)`
    return createVideoJobInStore(createSqlStore(sql, user.id, 'video'), user, parsed,
      { ...runtime, billing: runtime.billing === noopBilling ? createSqlBilling(sql) : runtime.billing }, source)
  })
  if (!created.created) return toClientVideoTask(created.bundle, runtime)
  let providerTaskId: string | undefined
  let operation: unknown
  let failure: VideoProviderError | undefined
  try {
    const references = source?.reference
    const isKlingReplica = profile.id === KLING_4_0_FLASH_REPLICATION_PROFILE.id
    const imageReference = isKlingReplica ? '@Image1' : profile.provider === 'fal' ? 'Image 1' : '[Image 1]'
    const videoReference = isKlingReplica ? '@Video1' : profile.provider === 'fal' ? 'Video 1' : '[Video 1]'
    const audioRule = isKlingReplica
      ? '声音自然匹配画面，不要复刻参考片的配音、音乐或品牌音频。'
      : '输出无声。'
    const prompt = references
      ? [`以 ${imageReference} 中的商品为唯一主体，保持其包装、轮廓、主色和可辨识标识。`,
        `借鉴 ${videoReference} 的镜头顺序、运镜和节奏。画面使用新商品，避免原片商品、品牌标识、水印和字幕。${audioRule}`,
        parsed.params.prompt ? `补充要求（优先保留商品外观）：${parsed.params.prompt}` : ''].filter(Boolean).join('\n')
      : parsed.params.prompt
    const result = await providerFor(created.bundle.job.provider, runtime).submit({ model: profile.model, ...parsed.params, prompt,
      generateAudio: videoGenerateAudio(profile, parsed.params.generateAudio),
      ...(references && source ? { referenceMedia: { videoUrl: references.url, productImageUrl: source.url, productImageMime: source.mimeType ?? 'image/jpeg' } }
        : { sourceImageUrl: source?.url }),
      ...(profile.provider === 'seedance' ? { callbackUrl: runtime.callbackUrl(created.bundle.job.id, runtimeScope()) } : {}),
      idempotencyKey: createHash('sha256').update(`${runtimeScope()}:${user.id}:${parsed.requestId}`).digest('hex') },
    { fetch: runtime.fetch, now: runtime.now, sleep: runtime.sleep, log: runtime.log, requestId: parsed.requestId })
    providerTaskId = result.providerTaskId
    operation = result.operation
  } catch (error) {
    failure = error instanceof VideoProviderError ? error : new VideoProviderError('UPSTREAM_UNAVAILABLE', '正在确认视频任务状态', true, true)
  }
  const bundle = await withIdentity(user.id, user.email, async sql => {
    const store = createSqlStore(sql, user.id, 'video')
    await sql`select id from aigc.image_jobs where id=${created.bundle.job.id} for update`
    return applyVideoSubmission(store, created.bundle.job.id,
      { ...runtime, billing: runtime.billing === noopBilling ? createSqlBilling(sql) : runtime.billing }, providerTaskId, failure, operation)
  })
  runtime.log({ stage: 'video-submit', jobId: bundle.job.id, provider: bundle.job.provider, model: bundle.job.provider_params.model,
    code: failure?.code, confirmed: !!providerTaskId })
  return toClientVideoTask(bundle, runtime)
}

export async function collectVideoOutcome(
  bundle: ImageJobBundle, runtime: VideoJobRuntime,
  beforeTransfer: (providerParams: Record<string, unknown>) => Promise<void> = async () => {},
) {
  const job = bundle.job, item = bundle.items[0]
  let providerParams = { ...job.provider_params }
  let patch: Partial<ImageJobItemRow> = {}
  const overdue = runtime.now() >= new Date(job.deadline_at).getTime()
  if (overdue && job.status !== 'expired') return { providerParams, patch: { status: 'expired' } as Partial<ImageJobItemRow> }
  const id = item.provider_task_id ?? (typeof providerParams.callbackTaskId === 'string' ? providerParams.callbackTaskId : undefined)
  if (!id) return { providerParams, patch }
  const signal = AbortSignal.timeout(overdue ? 100_000 : Math.max(1, Math.min(100_000, new Date(job.deadline_at).getTime() - runtime.now())))
  const ctx = { fetch: runtime.fetch, now: runtime.now, sleep: runtime.sleep, log: runtime.log, signal, requestId: job.request_id }
  try {
    const provider = providerFor(job.provider, runtime)
    const state = await provider.getStatus(id, ctx, providerParams.operation)
    if (state.model !== job.provider_params.model) throw new VideoProviderError('BAD_RESPONSE', '供应商视频模型与任务不匹配')
    if (state.resolution !== undefined && state.resolution !== job.params.resolution) throw new VideoProviderError('VIDEO_RESULT_INVALID', '视频档位与所选配置不匹配，积分将退回')
    patch.provider_task_id = id
    providerParams.vendor = state.usage ?? providerParams.vendor
    if (state.generationId) providerParams.vendor = { ...(providerParams.vendor as Record<string, unknown> ?? {}), generationId: state.generationId }
    if (state.state === 'failed') return { providerParams, patch: { ...patch, status: 'failed', error_code: state.code, error_message: state.message } }
    if (state.state !== 'succeeded') {
      providerParams.phase = state.state === 'queued' ? 'queued' : 'generating'
      return { providerParams, patch: { ...patch, status: overdue ? 'expired' : 'processing' } }
    }
    const startedAt = Number(providerParams.transferStartedAt ?? runtime.now())
    if (runtime.now() - startedAt >= VIDEO_TRANSFER_WINDOW_MS) throw new VideoProviderError('VIDEO_RESULT_TIMEOUT', '视频保存超时，积分将退回')
    providerParams = { ...providerParams, phase: 'transferring', transferStartedAt: startedAt,
      transferAttempts: Number(providerParams.transferAttempts ?? 0) + 1 }
    await beforeTransfer(providerParams)
    const started = runtime.now()
    const bytes = state.videoBytes ?? (state.videoUrl ? await provider.fetchResult(state.videoUrl, ctx) : undefined)
    if (!bytes || bytes.byteLength > VIDEO_MAX_BYTES) throw new VideoProviderError('VIDEO_RESULT_INVALID', '视频结果无效或超过大小限制')
    runtime.log({ stage: 'video-download', jobId: job.id, ms: runtime.now() - started, bytes: bytes.byteLength })
    const probeStarted = runtime.now()
    const measured = runtime.probe(bytes)
    runtime.log({ stage: 'video-probe', jobId: job.id, ms: runtime.now() - probeStarted })
    if (measured.hasAudio !== (job.params.generateAudio === true)) throw new VideoProviderError('VIDEO_RESULT_INVALID', '视频声音与所选配置不匹配，积分将退回')
    const replicaRatio = VIDEO_REPLICATION_SIZES[job.params.ratio as keyof typeof VIDEO_REPLICATION_SIZES]
    const invalidReplica = job.params.mode === 'video_replication' && (!replicaRatio
      || Math.abs(measured.width / measured.height / (replicaRatio.width / replicaRatio.height) - 1) > .03
      || Math.abs(measured.durationSeconds - Number(job.params.durationSeconds)) > .25
      || Math.min(measured.width, measured.height) < 700)
    const invalidProvider = (job.provider === 'ai-gateway' && job.params.mode !== 'video_replication'
      && !validH3VideoShape(measured, job.params, providerParams.sourceDimensions))
      || (job.provider === 'fal' && !validFalVideoShape(job.provider_params.model, measured, job.params, providerParams.sourceDimensions))
    if (invalidReplica || invalidProvider) {
      throw new VideoProviderError('VIDEO_RESULT_INVALID', '视频尺寸或时长与所选配置不匹配，积分将退回')
    }
    const objectKey = `generated/${job.user_id}/video/${job.id}/0.mp4`
    const writeStarted = runtime.now()
    await runtime.writeVideo(objectKey, bytes, 'video/mp4', signal)
    runtime.log({ stage: 'video-upload', jobId: job.id, ms: runtime.now() - writeStarted, bytes: bytes.byteLength })
    let posterKey: string | undefined
    if (state.posterUrl && !signal.aborted) {
      try {
        const poster = await provider.fetchResult(state.posterUrl, ctx, 10 * 1024 * 1024)
        const thumbnail = await sharp(poster, { limitInputPixels: 40_000_000 }).resize(320, 320, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()
        posterKey = `generated/${job.user_id}/video/${job.id}/poster.jpg`
        await runtime.writeVideo(posterKey, thumbnail, 'image/jpeg', signal)
      } catch { runtime.log({ stage: 'video-poster', jobId: job.id, code: 'POSTER_UNAVAILABLE' }); posterKey = undefined }
    }
    patch = { ...patch, status: 'succeeded', result_object_key: objectKey, result_mime_type: 'video/mp4',
      result_width: measured.width, result_height: measured.height, result_metadata: { ...measured, posterKey },
      error_code: null, error_message: null }
  } catch (error) {
    const failure = error instanceof VideoProviderError ? error : new VideoProviderError('VIDEO_RESULT_STORAGE', '视频保存暂时失败，正在重试', true)
    const transferExpired = providerParams.transferStartedAt !== undefined && runtime.now() - Number(providerParams.transferStartedAt) >= VIDEO_TRANSFER_WINDOW_MS
    runtime.log({ stage: 'video-advance', jobId: job.id, code: failure.code, retryable: failure.retryable })
    if (!failure.retryable || transferExpired) patch = { ...patch, status: 'failed', error_code: failure.code, error_message: failure.message }
  }
  return { providerParams, patch }
}
