import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import { HAPPY_WAN_REPLICATION_PROFILE, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL, MINIMAX_H3_VIDEO_MODEL, HAPPY_WAN_VIDEO_MODEL, SEEDANCE_VIDEO_MODEL, VIDEO_RETENTION_MS } from '../../shared/video-models.js'
import { videoReplicationPricing } from './replication-pricing.js'
import { VIDEO_REPLICATION_MODEL_ID } from '../../shared/video-replication.js'
import { createMemoryStore } from '../image-jobs/memory-store.js'
import { defaultImageJobRuntime, finalizeJob } from '../image-jobs/service.js'
import { VideoProviderError } from '../video-providers/types.js'
import { probeVideo } from '../video-providers/metadata.js'
import { applyVideoSubmission, collectVideoOutcome, createVideoJobInStore, createVideoTaskSchema, prepareVideoSource, toClientVideoTask,
  VIDEO_DEADLINE_MS, VIDEO_TRANSFER_WINDOW_MS, videoFingerprint, type VideoJobRuntime } from './service.js'

const user = { id: '00000000-0000-4000-8000-000000000001' }
const sourceKey = `temporary/task-inputs/${user.id}/source`
function payload(durationSeconds: 5 | 10 = 5, overrides: Record<string, unknown> = {}) {
  return createVideoTaskSchema.parse({ capability: 'text_to_video', requestId: '00000000-0000-4000-8000-000000000002',
    modelProfileId: SEEDANCE_VIDEO_MODEL.id, priceVersion: SEEDANCE_VIDEO_MODEL.pricing.version,
    params: { mode: 'text_to_video', prompt: '雨夜城市', ratio: '16:9', resolution: '720p', count: 1, size: { width: 1280, height: 720 }, durationSeconds, generateAudio: false, ...overrides } })
}
function happyPayload(durationSeconds: 5 | 10 = 5, overrides: Record<string, unknown> = {}) {
  return createVideoTaskSchema.parse({ capability: 'text_to_video', requestId: '00000000-0000-4000-8000-000000000004',
    modelProfileId: HAPPY_WAN_VIDEO_MODEL.id, priceVersion: HAPPY_WAN_VIDEO_MODEL.pricing.version,
    params: { mode: 'text_to_video', prompt: '雨夜城市', ratio: '16:9', resolution: '720p', count: 1, size: { width: 1280, height: 720 }, durationSeconds, generateAudio: false, ...overrides } })
}
function klingPayload(durationSeconds: 5 | 10 = 5, overrides: Record<string, unknown> = {}) {
  return createVideoTaskSchema.parse({ capability: 'text_to_video', requestId: '00000000-0000-4000-8000-000000000005',
    modelProfileId: KLING_4_5_PREVIEW_VIDEO_MODEL.id, priceVersion: KLING_4_5_PREVIEW_VIDEO_MODEL.pricing.version,
    params: { mode: 'text_to_video', prompt: '雨夜城市', ratio: '9:16', resolution: '480p', count: 1, size: { width: 720, height: 1280 }, durationSeconds, generateAudio: true, ...overrides } })
}
function runtime() {
  let now = Date.now()
  const rt = { ...defaultImageJobRuntime(), now: () => now, setNow: (value: number) => { now = value },
    billing: { reserve: vi.fn(async () => ({ ok: true as const })), settle: vi.fn(async () => {}), release: vi.fn(async () => {}) },
    videoProvider: { id: 'seedance', submit: vi.fn(async () => ({ providerTaskId: 'cgt-task' })),
      getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: SEEDANCE_VIDEO_MODEL.model, videoUrl: 'https://a.volces.com/video.mp4' })),
      fetchResult: vi.fn(async () => readFileSync('public/mock/text-to-video-5s.mp4')) },
    readSource: vi.fn(), writeVideo: vi.fn(async () => {}), probe: probeVideo,
    callbackUrl: () => 'https://example.test/callback', log: vi.fn(),
    signRead: vi.fn(async (key: string, ttl = 900) => ({ url: `https://r2.test/${key}`, expiresAt: now + ttl * 1000 })),
  } satisfies VideoJobRuntime & { setNow: (value: number) => void }
  return rt
}
async function created(rt = runtime()) {
  const store = createMemoryStore(user.id)
  const { bundle } = await createVideoJobInStore(store, user, payload(), rt)
  await applyVideoSubmission(store, bundle.job.id, rt, 'cgt-task')
  return { rt, store, bundle: { job: (await store.findById(bundle.job.id))!, items: await store.listItems(bundle.job.id) } }
}

describe('视频任务提交、转存与共用计费', () => {
  it('新 H3 缺省为有声，无声在预扣前拒绝，旧请求及其指纹仍可查询', async () => {
    const store = createMemoryStore(user.id), rt = runtime()
    const request = createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3', priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { ...payload().params, resolution: '2k', generateAudio: undefined } })
    const first = await createVideoJobInStore(store, user, request, rt)
    expect(first.bundle.job.params.generateAudio).toBe(true)
    const oldRequest = createVideoTaskSchema.parse({ ...request, params: { ...request.params, generateAudio: false } })
    const oldFingerprint = createHash('sha256').update(JSON.stringify({ params: oldRequest.params, modelProfileId: oldRequest.modelProfileId, priceVersion: oldRequest.priceVersion })).digest('hex')
    expect(videoFingerprint(oldRequest)).toBe(oldFingerprint)
    await store.updateJob(first.bundle.job.id, { params: oldRequest.params, request_fingerprint: oldFingerprint })
    expect((await createVideoJobInStore(store, user, oldRequest, rt)).created).toBe(false)
    expect((await createVideoJobInStore(store, user, request, rt)).created).toBe(false)
    await expect(createVideoJobInStore(store, user, { ...oldRequest, requestId: '00000000-0000-4000-8000-000000000003' }, rt)).rejects.toMatchObject({ code: 'VIDEO_PARAMS_INVALID', message: expect.stringContaining('MiniMax H3') })
    expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
  })
  it('H3 首帧用实测尺寸验证，任意原图比例转存后才按 2K 报价结算', async () => {
    const rt = runtime(), store = createMemoryStore(user.id)
    const request = createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3', priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { ...payload().params, mode: 'image_to_video', ratio: 'adaptive', resolution: '2k', sourceImageKey: sourceKey, generateAudio: true } })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 800, height: 1000, channels: 3, background: 'red' } }).png().toBuffer() })
    const source = await prepareVideoSource(user.id, request, rt)
    const first = await createVideoJobInStore(store, user, request, rt, source)
    expect(first.bundle.job.provider_params.sourceDimensions).toEqual({ width: 800, height: 1000 })
    expect(first.bundle.job.params.size).toEqual({ width: 1280, height: 720 })
    const bundle = await applyVideoSubmission(store, first.bundle.job.id, rt, 'job_image', undefined, { reference: { gatewayJobId: 'job_image' } })
    const provider = { ...rt.videoProvider, id: 'ai-gateway' as const, getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: 'minimax/minimax-h3', resolution: '2k' as const, videoBytes: new Uint8Array([1]) })) }
    const outcome = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 2048, height: 2560, durationSeconds: 5, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.42', audioCodec: 'mp4a.40.2' }) })
    expect(outcome.patch).toMatchObject({ status: 'succeeded', result_width: 2048, result_height: 2560 })
    expect(rt.billing.settle).not.toHaveBeenCalled()
    const item = await store.updateItem(bundle.job.id, 0, outcome.patch)
    await finalizeJob(store, { ...bundle.job, provider_params: outcome.providerParams }, [item], rt, false)
    expect(rt.billing.settle).toHaveBeenCalledWith({ jobId: bundle.job.id, charged: 80 })
  })
  it.each([['768p', 5, 50], ['768p', 10, 100], ['2k', 5, 80], ['2k', 10, 160]] as const)('H3 %s %i 秒按独立报价预扣 %i，重复请求不多扣', async (resolution, durationSeconds, amount) => {
    const store = createMemoryStore(user.id), rt = runtime()
    const request = createVideoTaskSchema.parse({ ...payload(), modelProfileId: MINIMAX_H3_VIDEO_MODEL.id,
      priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version, params: { ...payload().params, resolution, durationSeconds, generateAudio: true } })
    const first = await createVideoJobInStore(store, user, request, rt)
    expect(first.bundle.job).toMatchObject({ provider: 'ai-gateway', credits_reserved: amount,
      provider_params: { model: 'minimax/minimax-h3', unitPrice: amount } })
    const operation = { reference: { gatewayJobId: 'job_h3' } }
    const applied = await applyVideoSubmission(store, first.bundle.job.id, rt, 'job_h3', undefined, operation)
    expect(applied.job.provider_params.operation).toEqual(operation)
    expect((await toClientVideoTask(applied, rt))).not.toHaveProperty('operation')
    expect((await createVideoJobInStore(store, user, request, rt)).created).toBe(false)
    expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
  })
  it('拒绝 H3 720p 以及 Seedance 的 2K 请求', () => {
    expect(() => createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3', params: { ...payload().params, mode: 'image_to_video', ratio: 'adaptive', sourceImageKey: sourceKey } })).toThrow()
    expect(() => createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3' })).toThrow()
    expect(() => payload(5, { resolution: '2k' })).toThrow()
  })
  it('H3 恢复使用原 operation，错档不转存、不结算', async () => {
    const rt = runtime(), store = createMemoryStore(user.id)
    const request = createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3', priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { ...payload().params, resolution: '2k', generateAudio: true } })
    const first = await createVideoJobInStore(store, user, request, rt)
    const operation = { reference: { gatewayJobId: 'job_h3' } }
    const bundle = await applyVideoSubmission(store, first.bundle.job.id, rt, 'job_h3', undefined, operation)
    const getStatus = vi.fn(async () => ({ state: 'succeeded' as const, model: 'minimax/minimax-h3', videoBytes: new Uint8Array([1]) }))
    const provider = { ...rt.videoProvider, id: 'ai-gateway' as const, getStatus }
    const outcome = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 768, height: 768, durationSeconds: 5, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.42', audioCodec: 'mp4a.40.2' }) })
    expect(getStatus).toHaveBeenCalledWith('job_h3', expect.any(Object), operation)
    expect(outcome.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    expect(rt.writeVideo).not.toHaveBeenCalled()
    expect(rt.billing.settle).not.toHaveBeenCalled()
  })
  it.each([[5, 50], [10, 100]] as const)('%i 秒预扣 %i 积分，重复请求不再次预扣', async (duration, credits) => {
    const store = createMemoryStore(user.id), rt = runtime(), request = payload(duration)
    const first = await createVideoJobInStore(store, user, request, rt)
    const repeated = await createVideoJobInStore(store, user, request, rt)
    expect(repeated.created).toBe(false)
    expect(first.bundle.job.credits_reserved).toBe(credits)
    expect(first.bundle.items[0]).toMatchObject({ status: 'submitted', attempts: 1 })
    expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
    expect(request.params.mode).toBe('text_to_video')
    if (request.params.mode === 'text_to_video') {
      await expect(createVideoJobInStore(store, user, { ...request, params: { ...request.params, generateAudio: true } }, rt)).rejects.toMatchObject({ code: 'REQUEST_CONFLICT' })
    }
  })
  it('复刻按已核验参考片和成片分别分档，同一请求只预扣一次', async () => {
    vi.stubEnv('VIDEO_REPLICATION_PRICING', JSON.stringify({ version: '测试报价', credits: [[11, 12, 13], [21, 22, 23], [31, 32, 33]] }))
    try {
      const rt = runtime(), store = createMemoryStore(user.id)
      const request = createVideoTaskSchema.parse({ capability: 'text_to_video',
        requestId: '00000000-0000-4000-8000-000000000002', modelProfileId: VIDEO_REPLICATION_MODEL_ID, priceVersion: videoReplicationPricing()?.version,
        origin: { entry: 'canvas', tool: 'video-replication', projectId: 'project', sceneId: 'scene', projectSource: 'local' },
        params: { mode: 'video_replication', sourceImageKey: sourceKey, referenceVideoKey: 'reference-original',
          prompt: '', ratio: '9:16', resolution: '720p', generateAudio: false, count: 1, durationSeconds: 12, size: { width: 720, height: 1280 } },
      })
      const source = { url: 'https://r2.test/product.png', width: 800, height: 800, mimeType: 'image/png',
        reference: { url: 'https://r2.test/reference.mp4', durationSeconds: 5.1 } }
      await expect(createVideoJobInStore(store, user, { ...request, priceVersion: '过期报价' }, rt, source)).rejects.toMatchObject({ code: 'VIDEO_PRICE_CHANGED' })
      const first = await createVideoJobInStore(store, user, request, rt, source)
      expect(first.bundle.job).toMatchObject({ credits_reserved: 23, billing_state: 'reserved' })
      expect((await createVideoJobInStore(store, user, request, rt)).created).toBe(false)
      if (request.params.mode !== 'video_replication') throw new Error('复刻参数解析结果无效')
      await expect(createVideoJobInStore(store, user, { ...request, params: { ...request.params, referenceVideoKey: 'reference-other' } }, rt))
        .rejects.toMatchObject({ code: 'REQUEST_CONFLICT' })
      expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
      const provider = { ...rt.videoProvider, id: 'ai-gateway' as const,
        getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: 'bytedance/seedance-2.0-fast', videoBytes: new Uint8Array([1]) })) }
      const saved = await applyVideoSubmission(store, first.bundle.job.id, rt, 'job_replica')
      const outcome = await collectVideoOutcome(saved, { ...rt, videoProvider: provider })
      expect(outcome.patch.status).toBe('failed')
      await store.updateItem(saved.job.id, 0, outcome.patch)
      await finalizeJob(store, saved.job, await store.listItems(saved.job.id), rt, false)
      expect(rt.billing.release).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('价格版本不匹配、参数越界和余额不足都不创建任务', async () => {
    const rt = runtime(), store = createMemoryStore(user.id)
    await expect(createVideoJobInStore(store, user, { ...payload(), priceVersion: '旧价格' }, rt)).rejects.toMatchObject({ code: 'VIDEO_PRICE_CHANGED' })
    expect(() => payload(5, { resolution: '1080p' })).toThrow()
    expect(() => payload(5, { count: 2 })).toThrow()
    expect(() => payload(5, { sourceImageUrl: 'https://evil.test/a' })).toThrow()
    rt.billing.reserve.mockResolvedValueOnce({ ok: false, code: 'INSUFFICIENT_CREDITS', message: '积分不足', required: 50, balance: 0 } as never)
    await expect(createVideoJobInStore(store, user, payload(), rt)).rejects.toMatchObject({ status: 402 })
    expect(store.jobs.size).toBe(0)
  })
  it('图生输入检查所有权和真实尺寸，忽略客户端提供的外部 URL', async () => {
    const rt = runtime()
    const request = payload(5, { mode: 'image_to_video', ratio: 'adaptive', sourceImageKey: sourceKey, sourceImageUrl: 'https://evil.test/a' })
    const bytes = await sharp({ create: { width: 600, height: 400, channels: 3, background: 'red' } }).png().toBuffer()
    rt.readSource.mockResolvedValue({ bytes, contentType: 'image/png' })
    await expect(prepareVideoSource(user.id, request, rt)).resolves.toEqual({ url: `https://r2.test/${sourceKey}`, width: 600, height: 400 })
    expect(rt.signRead).toHaveBeenCalledWith(sourceKey, 7200)
    await expect(prepareVideoSource('其他账号', request, rt)).rejects.toMatchObject({ code: 'INVALID_SOURCE' })
    rt.readSource.mockResolvedValue({ bytes: await sharp(bytes).resize(100, 100).png().toBuffer() })
    await expect(prepareVideoSource(user.id, request, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    expect(rt.billing.reserve).not.toHaveBeenCalled()
  })
  it('H3 使用自身首帧尺寸限制，并按 EXIF 方向记录有效宽高', async () => {
    const rt = runtime()
    const request = createVideoTaskSchema.parse({ ...payload(), modelProfileId: 'minimax-h3', priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { ...payload().params, mode: 'image_to_video', sourceImageKey: sourceKey, ratio: 'adaptive', resolution: '768p', generateAudio: true } })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 256, height: 256, channels: 3, background: 'red' } }).png().toBuffer() })
    expect(await prepareVideoSource(user.id, request, rt)).toMatchObject({ width: 256, height: 256 })
    await expect(prepareVideoSource(user.id, { ...request, modelProfileId: SEEDANCE_VIDEO_MODEL.id }, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 5761, height: 3000, channels: 3, background: 'red' } }).png().toBuffer() })
    await expect(prepareVideoSource(user.id, request, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 600, height: 400, channels: 3, background: 'red' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer() })
    expect(await prepareVideoSource(user.id, request, rt)).toMatchObject({ width: 400, height: 600 })
    expect(rt.billing.reserve).not.toHaveBeenCalled()
  })
  it('提交响应迟于回调时保留转存租约；不确定失败不会退款或重新 POST', async () => {
    const { rt, store, bundle } = await created()
    const lease = new Date(rt.now() + 120_000)
    await store.updateJob(bundle.job.id, { lease_until: lease, provider_params: { ...bundle.job.provider_params, phase: 'transferring', callbackTaskId: 'cgt-task' } })
    const applied = await applyVideoSubmission(store, bundle.job.id, rt, 'cgt-task')
    expect(applied.job.lease_until).toEqual(lease)
    expect(applied.job.provider_params.phase).toBe('transferring')
    await applyVideoSubmission(store, bundle.job.id, rt, undefined, new VideoProviderError('UPSTREAM_UNAVAILABLE', '确认中', true, true))
    expect(rt.billing.release).not.toHaveBeenCalled()
    expect(rt.videoProvider.submit).not.toHaveBeenCalled()
  })
  it('已转存真实字节后才结算，并以交付时间计算 30 天保留期', async () => {
    const { rt, store, bundle } = await created()
    const checkpoint = vi.fn(async () => {})
    const outcome = await collectVideoOutcome(bundle, rt, checkpoint)
    expect(checkpoint).toHaveBeenCalledWith(expect.objectContaining({ phase: 'transferring', transferAttempts: 1 }))
    expect(rt.billing.settle).not.toHaveBeenCalled()
    const item = await store.updateItem(bundle.job.id, 0, outcome.patch)
    const final = await finalizeJob(store, { ...bundle.job, provider_params: outcome.providerParams }, [item], rt, false)
    expect(rt.writeVideo).toHaveBeenCalledWith(expect.stringContaining('/video/'), expect.any(Uint8Array), 'video/mp4', expect.any(AbortSignal))
    expect(rt.billing.settle).toHaveBeenCalledWith({ jobId: bundle.job.id, charged: 50 })
    expect(new Date(final.job.expires_at).getTime()).toBe(rt.now() + VIDEO_RETENTION_MS)
    expect((await toClientVideoTask(final, rt)).resultVideos[0]).toMatchObject({ width: 640, height: 360, durationSeconds: 5, sizeBytes: 6319, hasAudio: false })
    await finalizeJob(store, final.job, final.items, rt, false)
    expect(rt.billing.settle).toHaveBeenCalledTimes(1)
  })
  it('存储暂时失败保留重试窗口，窗口截止或声音不匹配则退款', async () => {
    const { rt, store, bundle } = await created()
    rt.writeVideo.mockRejectedValue(new Error('存储故障'))
    const first = await collectVideoOutcome(bundle, rt)
    expect(first.patch.status).toBeUndefined()
    expect(first.providerParams.transferStartedAt).toBe(rt.now())
    rt.setNow(rt.now() + VIDEO_TRANSFER_WINDOW_MS)
    const timedOut = await collectVideoOutcome({ ...bundle, job: { ...bundle.job, provider_params: first.providerParams } }, rt)
    expect(timedOut.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_TIMEOUT' })
    const item = await store.updateItem(bundle.job.id, 0, timedOut.patch)
    await finalizeJob(store, bundle.job, [item], rt, false)
    expect(rt.billing.release).toHaveBeenCalledTimes(1)
    const audio = await created()
    const invalid = await collectVideoOutcome({ ...audio.bundle, job: { ...audio.bundle.job, params: { ...audio.bundle.job.params, generateAudio: true } } }, audio.rt)
    expect(invalid.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    expect(audio.rt.writeVideo).not.toHaveBeenCalled()
  })
  it('75 分钟截止退款一次，随后补回的结果免费交付', async () => {
    const { rt, store, bundle } = await created()
    rt.setNow(rt.now() + VIDEO_DEADLINE_MS + 1)
    const expired = await collectVideoOutcome(bundle, rt)
    expect(rt.videoProvider.getStatus).not.toHaveBeenCalled()
    const item = await store.updateItem(bundle.job.id, 0, expired.patch)
    const refunded = await finalizeJob(store, bundle.job, [item], rt, false)
    expect(refunded.job).toMatchObject({ status: 'expired', billing_state: 'released', credits_charged: 0 })
    expect((await toClientVideoTask(refunded, rt)).errorMessage).toContain('本次预扣积分已退回')
    const late = await collectVideoOutcome(refunded, rt)
    const delivered = await store.updateItem(bundle.job.id, 0, late.patch)
    const final = await finalizeJob(store, { ...refunded.job, provider_params: late.providerParams }, [delivered], rt, true)
    expect(final.job).toMatchObject({ status: 'succeeded', billing_state: 'released', credits_charged: 0, warnings: ['LATE_RESULT_NO_CHARGE'] })
    expect(rt.billing.release).toHaveBeenCalledTimes(1)
    expect(rt.billing.settle).not.toHaveBeenCalled()
  })
  it.each([['720p', 5, 60], ['720p', 10, 120], ['1080p', 5, 120], ['1080p', 10, 240]] as const)(
    'HappyWan %s %i 秒预扣 %i 积分，重复请求不多扣', async (resolution, durationSeconds, amount) => {
      const store = createMemoryStore(user.id), rt = runtime()
      const request = happyPayload(durationSeconds, { resolution })
      const first = await createVideoJobInStore(store, user, request, rt)
      expect(first.bundle.job).toMatchObject({ provider: 'fal', credits_reserved: amount,
        provider_params: { model: 'alibaba/happy-wan', priceVersion: 'happy-wan-video-v1', unitPrice: amount } })
      expect(first.bundle.job.params.generateAudio).toBe(false)
      expect((await createVideoJobInStore(store, user, request, rt)).created).toBe(false)
      expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
    })
  it('HappyWan 声音开关按请求保留，提交后 operation 存进服务端参数', async () => {
    const store = createMemoryStore(user.id), rt = runtime()
    const request = happyPayload(5, { generateAudio: true, resolution: '1080p' })
    const first = await createVideoJobInStore(store, user, request, rt)
    expect(first.bundle.job.params.generateAudio).toBe(true)
    const operation = { endpointId: 'alibaba/happy-wan/text-to-video', modelId: 'alibaba/happy-wan',
      statusUrl: 'https://queue.fal.run/alibaba/happy-wan/requests/req_12345678/status',
      responseUrl: 'https://queue.fal.run/alibaba/happy-wan/requests/req_12345678' }
    const applied = await applyVideoSubmission(store, first.bundle.job.id, rt, 'req_12345678', undefined, operation)
    expect(applied.job.provider_params.operation).toEqual(operation)
    expect(applied.job.provider_params.phase).toBe('queued')
    expect((await toClientVideoTask(applied, rt))).not.toHaveProperty('operation')
  })
  it('拒绝 HappyWan 未开放的档位，Seedance 继续拒绝 1080p 与非法 4k', () => {
    for (const resolution of ['768p', '2k', '4k'] as const) {
      expect(() => happyPayload(5, { resolution })).toThrow()
    }
    expect(() => createVideoTaskSchema.parse({ ...payload(), params: { ...payload().params, resolution: '1080p' } })).toThrow()
    expect(() => payload(5, { resolution: '4k' })).toThrow()
  })
  it('HappyWan 图生使用 256–5760 首帧限制，未校验首帧不能创建任务', async () => {
    const rt = runtime()
    const request = happyPayload(5, { mode: 'image_to_video', ratio: 'adaptive', sourceImageKey: sourceKey, resolution: '1080p' })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 256, height: 256, channels: 3, background: 'red' } }).png().toBuffer() })
    expect(await prepareVideoSource(user.id, request, rt)).toMatchObject({ width: 256, height: 256 })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 5761, height: 3000, channels: 3, background: 'red' } }).png().toBuffer() })
    await expect(prepareVideoSource(user.id, request, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    const store = createMemoryStore(user.id)
    await expect(createVideoJobInStore(store, user, request, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    expect(rt.billing.reserve).not.toHaveBeenCalled()
  })
  it('HappyWan 成片错档或音轨不符退款，正确成片才写入 R2', async () => {
    const store = createMemoryStore(user.id), rt = runtime()
    const first = await createVideoJobInStore(store, user, happyPayload(5, { resolution: '1080p' }), rt)
    const bundle = await applyVideoSubmission(store, first.bundle.job.id, rt, 'req_12345678')
    const provider = { ...rt.videoProvider, id: 'fal' as const,
      getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: 'alibaba/happy-wan', videoBytes: new Uint8Array([1]) })) }
    const wrongTier = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 1280, height: 720, durationSeconds: 5, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }) })
    expect(wrongTier.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    const wrongDuration = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 1920, height: 1080, durationSeconds: 6, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }) })
    expect(wrongDuration.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    const wrongAudio = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 1920, height: 1080, durationSeconds: 5, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.42', audioCodec: 'mp4a.40.2' }) })
    expect(wrongAudio.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    expect(rt.writeVideo).not.toHaveBeenCalled()
    const valid = await collectVideoOutcome(bundle, { ...rt, videoProvider: provider,
      probe: () => ({ width: 1920, height: 1080, durationSeconds: 5, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.42', audioCodec: undefined }) })
    expect(valid.patch).toMatchObject({ status: 'succeeded', result_width: 1920, result_height: 1080 })
    expect(rt.writeVideo).toHaveBeenCalledTimes(1)
  })

  it.each([['480p', 5, 30], ['480p', 10, 60], ['1080p', 5, 120], ['1080p', 10, 240]] as const)(
    'Kling 4.5 Preview %s %i 秒按独立报价预扣 %i 积分且默认有声，重复请求不多扣',
    async (resolution, durationSeconds, amount) => {
      const store = createMemoryStore(user.id), rt = runtime()
      const request = klingPayload(durationSeconds, { resolution, generateAudio: undefined })
      const first = await createVideoJobInStore(store, user, request, rt)
      expect(first.bundle.job).toMatchObject({
        provider: 'fal',
        credits_reserved: amount,
        provider_params: { model: 'kling/v4.5-preview', priceVersion: 'kling-4-5-preview-video-v1', unitPrice: amount },
      })
      expect(first.bundle.job.params.generateAudio).toBe(true)
      expect((await createVideoJobInStore(store, user, request, rt)).created).toBe(false)
      expect(rt.billing.reserve).toHaveBeenCalledTimes(1)
    },
  )

  it('Kling 拒绝无声请求且提示包含模型名，与 Seedance/H3/HappyWan 互相拒绝不兼容分辨率', async () => {
    const store = createMemoryStore(user.id), rt = runtime()
    const silentKling = klingPayload(5, { generateAudio: false })
    await expect(createVideoJobInStore(store, user, silentKling, rt)).rejects.toSatisfy(
      (err: Error & { code?: string }) =>
        err.code === 'VIDEO_PARAMS_INVALID' && err.message.includes('Kling 4.5 Preview') && !err.message.includes('H3'),
    )
    expect(rt.billing.reserve).not.toHaveBeenCalled()
    for (const resolution of ['720p', '768p', '2k', '4k'] as const) {
      expect(() => klingPayload(5, { resolution })).toThrow()
    }
    expect(() => payload(5, { resolution: '480p' })).toThrow()
    expect(() => happyPayload(5, { resolution: '480p' })).toThrow()
    expect(() => createVideoTaskSchema.parse({
      ...payload(),
      modelProfileId: 'minimax-h3',
      priceVersion: MINIMAX_H3_VIDEO_MODEL.pricing.version,
      params: { ...payload().params, resolution: '480p', generateAudio: true },
    })).toThrow()
  })

  it('Kling 图生首帧收紧至 300–5760px（拒绝 280×280），不影响 HappyWan 256px 门槛', async () => {
    const rt = runtime()
    const klingImageReq = klingPayload(5, { mode: 'image_to_video', ratio: 'adaptive', sourceImageKey: sourceKey })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 280, height: 280, channels: 3, background: 'red' } }).png().toBuffer() })
    await expect(prepareVideoSource(user.id, klingImageReq, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 300, height: 300, channels: 3, background: 'red' } }).png().toBuffer() })
    expect(await prepareVideoSource(user.id, klingImageReq, rt)).toMatchObject({ width: 300, height: 300 })
    rt.readSource.mockResolvedValue({ bytes: await sharp({ create: { width: 5761, height: 3000, channels: 3, background: 'red' } }).png().toBuffer() })
    await expect(prepareVideoSource(user.id, klingImageReq, rt)).rejects.toMatchObject({ code: 'VIDEO_IMAGE_NOT_SUPPORTED' })
    expect(rt.billing.reserve).not.toHaveBeenCalled()
  })

  it('Kling 成片实测 480×848 与 1888×1072 含音轨通过并写入 R2，错档或无音轨退款拦截', async () => {
    const store = createMemoryStore(user.id), rt = runtime()
    const first480 = await createVideoJobInStore(store, user, klingPayload(5, { resolution: '480p', ratio: '9:16' }), rt)
    const bundle480 = await applyVideoSubmission(store, first480.bundle.job.id, rt, 'req_kling_480')
    const provider = {
      ...rt.videoProvider,
      id: 'fal' as const,
      getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: 'kling/v4.5-preview', videoBytes: new Uint8Array([1]) })),
    }
    const silent = await collectVideoOutcome(bundle480, {
      ...rt,
      videoProvider: provider,
      probe: () => ({ width: 480, height: 848, durationSeconds: 5.042, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.4d601e', audioCodec: undefined }),
    })
    expect(silent.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    const wrongTier480 = await collectVideoOutcome(bundle480, {
      ...rt,
      videoProvider: provider,
      probe: () => ({ width: 720, height: 1280, durationSeconds: 5.042, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.4d601e', audioCodec: 'mp4a.40.2' }),
    })
    expect(wrongTier480.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    expect(rt.writeVideo).not.toHaveBeenCalled()

    const valid480 = await collectVideoOutcome(bundle480, {
      ...rt,
      videoProvider: provider,
      probe: () => ({ width: 480, height: 848, durationSeconds: 5.042, sizeBytes: 2140000, hasAudio: true, videoCodec: 'avc1.4d601e', audioCodec: 'mp4a.40.2' }),
    })
    expect(valid480.patch).toMatchObject({ status: 'succeeded', result_width: 480, result_height: 848 })

    const store1080 = createMemoryStore(user.id)
    const first1080 = await createVideoJobInStore(store1080, user, {
      ...klingPayload(5, { resolution: '1080p', ratio: '16:9' }),
      requestId: '00000000-0000-4000-8000-000000000006',
    }, rt)
    const bundle1080 = await applyVideoSubmission(store1080, first1080.bundle.job.id, rt, 'req_kling_1080')
    const wrong1080 = await collectVideoOutcome(bundle1080, {
      ...rt,
      videoProvider: provider,
      probe: () => ({ width: 848, height: 480, durationSeconds: 5.042, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.4d601e', audioCodec: 'mp4a.40.2' }),
    })
    expect(wrong1080.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
    const valid1080 = await collectVideoOutcome(bundle1080, {
      ...rt,
      videoProvider: provider,
      probe: () => ({ width: 1888, height: 1072, durationSeconds: 5.042, sizeBytes: 13936347, hasAudio: true, videoCodec: 'avc1.4d6032', audioCodec: 'mp4a.40.2' }),
    })
    expect(valid1080.patch).toMatchObject({ status: 'succeeded', result_width: 1888, result_height: 1072 })
    expect(rt.writeVideo).toHaveBeenCalledTimes(2)
  })

  it('Kling 4.0 Flash 复刻校验音频合同、按方案 A 矩阵预扣并拦截缺音轨或错档成片', async () => {
    vi.stubEnv('FAL_KLING_VIDEO_REPLICATION_PRICING', JSON.stringify({
      version: 'kling-4-0-flash-replication-v1',
      credits: [[80, 160, 240], [120, 160, 240], [160, 200, 240]],
    }))
    try {
      const priceVersion = videoReplicationPricing(process.env, KLING_4_0_FLASH_REPLICATION_PROFILE.id)!.version
      const makeRequest = (overrides: Record<string, unknown> = {}, modelProfileId = KLING_4_0_FLASH_REPLICATION_PROFILE.id) => ({
        capability: 'text_to_video',
        requestId: '00000000-0000-4000-8000-000000000007',
        modelProfileId,
        priceVersion,
        origin: { entry: 'canvas', tool: 'video-replication', projectId: 'project', sceneId: 'scene', projectSource: 'local' },
        params: {
          mode: 'video_replication', sourceImageKey: sourceKey, referenceVideoKey: 'reference-kling',
          prompt: '', ratio: '16:9', resolution: '720p', generateAudio: true, count: 1,
          durationSeconds: 4, size: { width: 1280, height: 720 }, ...overrides,
        },
      })
      expect(() => createVideoTaskSchema.parse(makeRequest({ generateAudio: false }))).toThrow()
      expect(() => createVideoTaskSchema.parse(makeRequest({ generateAudio: true }, VIDEO_REPLICATION_MODEL_ID))).toThrow()
      expect(() => createVideoTaskSchema.parse(makeRequest({ generateAudio: true }, HAPPY_WAN_REPLICATION_PROFILE.id))).toThrow()

      for (const [refSeconds, outSeconds, expectedCredits, reqId] of [
        [4, 4, 80, '00000000-0000-4000-8000-000000000010'],
        [6, 4, 120, '00000000-0000-4000-8000-000000000011'],
        [15, 15, 240, '00000000-0000-4000-8000-000000000012'],
      ] as const) {
        const store = createMemoryStore(user.id), rt = runtime()
        const req = createVideoTaskSchema.parse({ ...makeRequest({ durationSeconds: outSeconds }), requestId: reqId })
        const source = { url: 'https://r2.test/product.png', width: 800, height: 800, mimeType: 'image/png',
          reference: { url: 'https://r2.test/reference.mp4', durationSeconds: refSeconds } }
        const first = await createVideoJobInStore(store, user, req, rt, source)
        expect(first.bundle.job).toMatchObject({ provider: 'fal', credits_reserved: expectedCredits })
        expect(first.bundle.job.params.generateAudio).toBe(true)
      }

      const store = createMemoryStore(user.id), rt = runtime()
      const req = createVideoTaskSchema.parse(makeRequest({ durationSeconds: 5 }))
      const source = { url: 'https://r2.test/product.png', width: 800, height: 800, mimeType: 'image/png',
        reference: { url: 'https://r2.test/reference.mp4', durationSeconds: 5 } }
      const first = await createVideoJobInStore(store, user, req, rt, source)
      const bundle = await applyVideoSubmission(store, first.bundle.job.id, rt, 'req_kling_r2v_1')
      const provider = {
        ...rt.videoProvider,
        id: 'fal' as const,
        getStatus: vi.fn(async () => ({ state: 'succeeded' as const, model: KLING_4_0_FLASH_REPLICATION_PROFILE.model, videoBytes: new Uint8Array([1]) })),
      }
      const noAudio = await collectVideoOutcome(bundle, {
        ...rt, videoProvider: provider,
        probe: () => ({ width: 1280, height: 720, durationSeconds: 5.04, sizeBytes: 1, hasAudio: false, videoCodec: 'avc1.4d601f', audioCodec: undefined }),
      })
      expect(noAudio.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
      for (const badDims of [{ width: 480, height: 848 }, { width: 1920, height: 1080 }] as const) {
        const wrongShape = await collectVideoOutcome(bundle, {
          ...rt, videoProvider: provider,
          probe: () => ({ ...badDims, durationSeconds: 5.04, sizeBytes: 1, hasAudio: true, videoCodec: 'avc1.4d601f', audioCodec: 'mp4a.40.2' }),
        })
        expect(wrongShape.patch).toMatchObject({ status: 'failed', error_code: 'VIDEO_RESULT_INVALID' })
      }
      expect(rt.writeVideo).not.toHaveBeenCalled()
      const valid = await collectVideoOutcome(bundle, {
        ...rt, videoProvider: provider,
        probe: () => ({ width: 1280, height: 720, durationSeconds: 5.04, sizeBytes: 1024, hasAudio: true, videoCodec: 'avc1.4d601f', audioCodec: 'mp4a.40.2' }),
      })
      expect(valid.patch).toMatchObject({ status: 'succeeded', result_width: 1280, result_height: 720 })
      expect(rt.writeVideo).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
