import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProviderContext } from '../../image-providers/types.js'
import type { VideoSubmitInput } from '../types.js'
import { falVideoProvider } from './index.js'

const requestId = 'req_12345678'
const statusUrl = `https://queue.fal.run/alibaba/happy-wan/requests/${requestId}/status`
const responseUrl = `https://queue.fal.run/alibaba/happy-wan/requests/${requestId}`
const accepted = { request_id: requestId, status_url: statusUrl, response_url: responseUrl, cancel_url: `${responseUrl}/cancel` }
const input: VideoSubmitInput = { model: 'alibaba/happy-wan', prompt: '雨夜城市', durationSeconds: 5,
  resolution: '720p', ratio: '16:9', generateAudio: true, idempotencyKey: 'request-key' }
const replicaEndpoint = 'alibaba/happy-wan/reference-to-video'
const referenceMedia = { videoUrl: 'https://r2.test/reference.mp4?signature=test',
  productImageUrl: 'https://r2.test/product.png?signature=test', productImageMime: 'image/png' }
const replicaInput: VideoSubmitInput = { ...input, model: replicaEndpoint, prompt: '用 Image 1 的商品重拍 Video 1',
  durationSeconds: 7, ratio: '9:16', generateAudio: false, referenceMedia }
function context() {
  return { fetch: vi.fn(), now: Date.now, sleep: async () => {}, log: vi.fn() } satisfies ProviderContext
}
beforeEach(() => vi.stubEnv('FAL_KEY', 'test-fal-key'))
afterEach(() => vi.unstubAllEnvs())

describe('fal HappyWan 队列适配器', () => {
  it('文生显式传递分辨率、比例、时长与声音，持久化同源队列地址', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValue(Response.json(accepted))
    const result = await falVideoProvider.submit(input, ctx)
    expect(result).toEqual({ providerTaskId: requestId, operation: {
      endpointId: 'alibaba/happy-wan/text-to-video', modelId: 'alibaba/happy-wan', statusUrl, responseUrl, cancelUrl: `${responseUrl}/cancel` } })
    expect(ctx.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://queue.fal.run/alibaba/happy-wan/text-to-video')
    expect(init.redirect).toBe('manual')
    expect(new Headers(init.headers).get('authorization')).toBe('Key test-fal-key')
    expect(new Headers(init.headers).get('x-fal-no-retry')).toBe('1')
    expect(JSON.parse(init.body as string)).toEqual({ prompt: '雨夜城市', resolution: '720p', aspect_ratio: '16:9',
      duration: 5, audio: true, enable_safety_checker: true })
  })
  it('图生切换端点并只使用 start_image_url 首帧', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValue(Response.json(accepted))
    const result = await falVideoProvider.submit({ ...input, ratio: 'adaptive', generateAudio: false,
      sourceImageUrl: 'https://r2.test/input.png?signature=test' }, ctx)
    expect(result.operation).toMatchObject({ endpointId: 'alibaba/happy-wan/image-to-video' })
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://queue.fal.run/alibaba/happy-wan/image-to-video')
    const body = JSON.parse(init.body as string)
    expect(body).toMatchObject({ start_image_url: 'https://r2.test/input.png?signature=test', aspect_ratio: 'adaptive',
      resolution: '720p', duration: 5, audio: false, enable_safety_checker: true })
    expect(body).not.toHaveProperty('image')
    expect(body).not.toHaveProperty('generate_audio')
  })
  it('复刻同传两种参考素材，记录独立模型与端点，沿用 fal 队列结果地址', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json(accepted))
      .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ video: { url: 'https://fal.media/result.mp4' } }))
    const result = await falVideoProvider.submit(replicaInput, ctx)
    expect(result.operation).toMatchObject({ modelId: replicaEndpoint, endpointId: replicaEndpoint, statusUrl, responseUrl })
    expect(ctx.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`https://queue.fal.run/${replicaEndpoint}`)
    expect(JSON.parse(init.body as string)).toEqual({ prompt: replicaInput.prompt, resolution: '720p', aspect_ratio: '9:16',
      duration: 7, audio: false, enable_safety_checker: true, reference_image_urls: [referenceMedia.productImageUrl],
      reference_video_urls: [referenceMedia.videoUrl] })
    await expect(falVideoProvider.getStatus(result.providerTaskId, ctx, result.operation)).resolves.toMatchObject({
      model: replicaEndpoint, state: 'succeeded', videoUrl: 'https://fal.media/result.mp4',
    })
    expect(ctx.fetch.mock.calls.slice(1).map(([url]) => url)).toEqual([statusUrl, responseUrl])
  })
  it('复刻缺素材或规格超界时拒绝提交', async () => {
    const ctx = context()
    const invalid: VideoSubmitInput[] = [
      { ...replicaInput, referenceMedia: undefined },
      { ...replicaInput, sourceImageUrl: referenceMedia.productImageUrl },
      { ...replicaInput, referenceMedia: { ...referenceMedia, videoUrl: 'http://r2.test/a.mp4' } },
      { ...replicaInput, referenceMedia: { ...referenceMedia, productImageUrl: 'https://user:pass@r2.test/a.png' } },
      { ...replicaInput, generateAudio: true },
      { ...replicaInput, resolution: '1080p' },
      { ...replicaInput, ratio: 'adaptive' },
      { ...replicaInput, ratio: '4:3' },
      { ...replicaInput, durationSeconds: 3 },
      { ...replicaInput, durationSeconds: 4.5 },
      { ...replicaInput, durationSeconds: 16 },
    ]
    for (const input of invalid) await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'VIDEO_PARAMS_INVALID' })
    expect(ctx.fetch).not.toHaveBeenCalled()
  })
  it('拒绝不支持的模型、档位、时长、模式与首帧地址，且不发起请求', async () => {
    const ctx = context()
    for (const invalid of [
      { ...input, model: 'alibaba/happy-wan-prime' },
      { ...input, resolution: '480p' as never },
      { ...input, resolution: '768p' as never },
      { ...input, resolution: '2k' as never },
      { ...input, durationSeconds: 7 },
      { ...input, ratio: 'adaptive' as const },
      { ...input, sourceImageUrl: 'https://r2.test/a.png' },
      { ...input, ratio: 'adaptive' as const, sourceImageUrl: 'http://r2.test/a.png' },
      { ...input, ratio: 'adaptive' as const, sourceImageUrl: 'https://user:pass@r2.test/a.png' },
      { ...input, referenceMedia: { videoUrl: 'https://r2.test/a.mp4', productImageUrl: 'https://r2.test/a.png', productImageMime: 'image/png' } },
    ]) {
      await expect(falVideoProvider.submit(invalid, ctx)).rejects.toMatchObject({ code: 'VIDEO_PARAMS_INVALID' })
    }
    expect(ctx.fetch).not.toHaveBeenCalled()
  })
  it('拒绝跨 origin、带凭证或非法的队列地址与任务标识', async () => {
    const ctx = context()
    for (const bad of [
      { ...accepted, status_url: 'https://evil.test/requests/1/status' },
      { ...accepted, response_url: 'https://user:pass@queue.fal.run/requests/1' },
      { ...accepted, cancel_url: 'https://other.test/requests/1/cancel' },
      { ...accepted, request_id: 'bad id!' },
      { ...accepted, request_id: 'short' },
    ]) {
      ctx.fetch.mockResolvedValueOnce(Response.json(bad))
      await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE', ambiguous: true })
    }
    expect(ctx.fetch).toHaveBeenCalledTimes(5)
  })
  it.each([
    [401, 'INVALID_KEY', false, false], [403, 'INVALID_KEY', false, false], [402, 'PROVIDER_BALANCE', false, false],
    [429, 'RATE_LIMIT', false, false], [307, 'BAD_RESPONSE', true, true],
    [500, 'UPSTREAM_UNAVAILABLE', true, true],
  ] as const)('提交 %i 映射 %s，且不自动重试', async (status, code, retryable, ambiguous) => {
    const ctx = context()
    ctx.fetch.mockResolvedValue(Response.json({ detail: 'quota' }, { status }))
    await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code, retryable, ambiguous })
    expect(ctx.fetch).toHaveBeenCalledTimes(1)
  })
  it('内容审核与参数错误都是明确失败，网络异常保持不确定', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ detail: [{ loc: ['body'], msg: 'rejected', type: 'content_policy_violation' }] }, { status: 422 }))
      .mockResolvedValueOnce(Response.json({ detail: 'invalid duration' }, { status: 400 }))
      .mockRejectedValueOnce(new TypeError('连接断开'))
    await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'CONTENT_REJECTED', retryable: false, ambiguous: false })
    await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'GENERATION_FAILED', retryable: false, ambiguous: false })
    await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', retryable: true, ambiguous: true })
    expect(ctx.fetch).toHaveBeenCalledTimes(3)
  })
  it('成功状态携带非对象响应时按损坏响应处理，提交仍保持不确定', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json(null)).mockResolvedValueOnce(Response.json([]))
    await expect(falVideoProvider.submit(input, ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE', retryable: true, ambiguous: true })
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE', retryable: true, ambiguous: false })
    expect(ctx.fetch).toHaveBeenCalledTimes(2)
  })
  it('两段式轮询：状态推进后从 response_url 取结果与计费单位', async () => {
    const ctx = context()
    const operation = { statusUrl, responseUrl }
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'IN_QUEUE' }))
      .mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
      .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ video: { url: 'https://fal.media/result.mp4' }, seed: 7 },
        { headers: { 'x-fal-billable-units': '2', 'x-fal-request-id': 'gen-test' } }))
    await expect(falVideoProvider.getStatus(requestId, ctx, operation)).resolves.toMatchObject({ state: 'queued', model: 'alibaba/happy-wan' })
    await expect(falVideoProvider.getStatus(requestId, ctx, operation)).resolves.toMatchObject({ state: 'processing' })
    await expect(falVideoProvider.getStatus(requestId, ctx, operation)).resolves.toEqual({ state: 'succeeded', model: 'alibaba/happy-wan',
      videoUrl: 'https://fal.media/result.mp4', usage: { billableUnits: 2 }, generationId: 'gen-test' })
    const calls = ctx.fetch.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0][0]).toBe(statusUrl)
    expect(calls[1][0]).toBe(statusUrl)
    expect(calls[2][0]).toBe(statusUrl)
    expect(calls[3][0]).toBe(responseUrl)
    expect(new Headers(calls[0][1].headers).get('authorization')).toBe('Key test-fal-key')
  })
  it('缺少 operation 时按 fal 规范重建状态与结果地址', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'processing' })
    expect((ctx.fetch.mock.calls[0] as unknown as [string])[0]).toBe(statusUrl)
  })
  it('复刻追踪地址缺失时按已保存的复刻模型重建地址', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
    await expect(falVideoProvider.getStatus(requestId, ctx, { modelId: replicaEndpoint })).resolves.toEqual({
      model: replicaEndpoint, state: 'processing',
    })
    expect(ctx.fetch.mock.calls[0][0]).toBe(`https://queue.fal.run/${replicaEndpoint}/requests/${requestId}/status`)
  })
  it('状态响应自带错误时直接终止并映射内容审核', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED', error: 'request failed', error_type: 'content_policy_violation' }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'CONTENT_REJECTED' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED', error_type: 'generation_error' }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'GENERATION_FAILED' })
  })
  it('结果 400/422 是终态失败，404 归类任务过期', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ detail: 'safety checker rejected' }, { status: 400 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'CONTENT_REJECTED' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ detail: 'bad params' }, { status: 422 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'GENERATION_FAILED' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ detail: 'insufficient credits' }, { status: 400 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'PROVIDER_BALANCE' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ detail: 'not found' }, { status: 404 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'TASK_TIMEOUT' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ detail: 'not found' }, { status: 404 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).resolves.toMatchObject({ state: 'failed', code: 'TASK_TIMEOUT' })
  })
  it('状态查询的限流与上游异常保留任务继续轮询，鉴权错误明确失败', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ detail: 'slow down' }, { status: 429 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'RATE_LIMIT', retryable: true, ambiguous: false })
    ctx.fetch.mockResolvedValueOnce(Response.json({ detail: 'unavailable' }, { status: 503 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', retryable: true, ambiguous: false })
    ctx.fetch.mockRejectedValueOnce(new TypeError('连接断开'))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'UPSTREAM_UNAVAILABLE', retryable: true })
    ctx.fetch.mockResolvedValueOnce(Response.json({ detail: 'forbidden' }, { status: 401 }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'INVALID_KEY', retryable: false })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'UNKNOWN' }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE', retryable: true })
  })
  it('校验任务标识并拒绝没有结果地址的完成响应', async () => {
    const ctx = context()
    await expect(falVideoProvider.getStatus('bad id!', ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE' })
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'COMPLETED' })).mockResolvedValueOnce(Response.json({ video: {} }))
    await expect(falVideoProvider.getStatus(requestId, ctx)).rejects.toMatchObject({ code: 'BAD_RESPONSE', retryable: true })
  })
})

describe('fal Kling 4.5 Preview 队列适配器', () => {
  const klingBase = 'kling/v4.5-preview'
  const klingStatusUrl = `https://queue.fal.run/${klingBase}/requests/${requestId}/status`
  const klingResponseUrl = `https://queue.fal.run/${klingBase}/requests/${requestId}`
  const klingAccepted = {
    request_id: requestId,
    status_url: klingStatusUrl,
    response_url: klingResponseUrl,
    cancel_url: `${klingResponseUrl}/cancel`,
  }
  const klingInput: VideoSubmitInput = {
    model: klingBase,
    prompt: '霓虹雨夜穿过城市街道',
    durationSeconds: 5,
    resolution: '480p',
    ratio: '16:9',
    generateAudio: true,
    idempotencyKey: 'kling-request-key',
  }

  it('文生提交显式传 resolution 与 duration，不传 audio，持久化同源队列地址', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValue(Response.json(klingAccepted))
    const result = await falVideoProvider.submit(klingInput, ctx)
    expect(result).toEqual({
      providerTaskId: requestId,
      operation: {
        endpointId: `${klingBase}/text-to-video`,
        modelId: klingBase,
        statusUrl: klingStatusUrl,
        responseUrl: klingResponseUrl,
        cancelUrl: `${klingResponseUrl}/cancel`,
      },
    })
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`https://queue.fal.run/${klingBase}/text-to-video`)
    expect(init.redirect).toBe('manual')
    expect(new Headers(init.headers).get('authorization')).toBe('Key test-fal-key')
    expect(new Headers(init.headers).get('x-fal-no-retry')).toBe('1')
    const body = JSON.parse(init.body as string)
    expect(body).toEqual({
      prompt: '霓虹雨夜穿过城市街道',
      aspect_ratio: '16:9',
      resolution: '480p',
      duration: 5,
      enable_safety_checker: true,
    })
    expect(body).not.toHaveProperty('audio')
    expect(body).not.toHaveProperty('generate_audio')
    expect(body).not.toHaveProperty('end_image_url')
  })

  it('图生切换端点、只传 start_image_url，且绝不传 aspect_ratio 与 audio', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValue(Response.json(klingAccepted))
    const result = await falVideoProvider.submit({
      ...klingInput,
      resolution: '1080p',
      durationSeconds: 10,
      ratio: 'adaptive',
      sourceImageUrl: 'https://r2.test/kling-first.png?signature=test',
    }, ctx)
    expect(result.operation).toMatchObject({ endpointId: `${klingBase}/image-to-video`, modelId: klingBase })
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`https://queue.fal.run/${klingBase}/image-to-video`)
    const body = JSON.parse(init.body as string)
    expect(body).toEqual({
      prompt: '霓虹雨夜穿过城市街道',
      start_image_url: 'https://r2.test/kling-first.png?signature=test',
      resolution: '1080p',
      duration: 10,
      enable_safety_checker: true,
    })
    expect(body).not.toHaveProperty('aspect_ratio')
    expect(body).not.toHaveProperty('audio')
    expect(body).not.toHaveProperty('generate_audio')
    expect(body).not.toHaveProperty('end_image_url')
  })

  it('拒绝 Kling 不支持的音频、档位、时长、比例与非法首帧地址且不发起请求', async () => {
    const ctx = context()
    for (const invalid of [
      { ...klingInput, generateAudio: false },
      { ...klingInput, resolution: '720p' as never },
      { ...klingInput, resolution: '768p' as never },
      { ...klingInput, resolution: '2k' as never },
      { ...klingInput, durationSeconds: 7 },
      { ...klingInput, ratio: 'adaptive' as const },
      { ...klingInput, sourceImageUrl: 'https://r2.test/a.png' },
      { ...klingInput, ratio: 'adaptive' as const, sourceImageUrl: 'http://r2.test/a.png' },
      { ...klingInput, ratio: 'adaptive' as const, sourceImageUrl: 'https://user:pass@r2.test/a.png' },
      { ...klingInput, referenceMedia },
    ]) {
      await expect(falVideoProvider.submit(invalid, ctx)).rejects.toMatchObject({ code: 'VIDEO_PARAMS_INVALID' })
    }
    expect(ctx.fetch).not.toHaveBeenCalled()
  })

  it('Kling 轮询与追踪地址缺失时按 kling/v4.5-preview 重建队列地址并提取计费单位', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
      .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ video: { url: 'https://v3b.fal.media/files/kling.mp4' }, draft_id: 'd1' },
        { headers: { 'x-fal-billable-units': '5', 'x-fal-request-id': 'kling-gen-1' } }))
    await expect(falVideoProvider.getStatus(requestId, ctx, { modelId: klingBase })).resolves.toEqual({
      model: klingBase,
      state: 'processing',
    })
    await expect(falVideoProvider.getStatus(requestId, ctx, { modelId: klingBase })).resolves.toEqual({
      model: klingBase,
      state: 'succeeded',
      videoUrl: 'https://v3b.fal.media/files/kling.mp4',
      usage: { billableUnits: 5 },
      generationId: 'kling-gen-1',
    })
    expect(ctx.fetch.mock.calls.map(([url]) => url)).toEqual([
      klingStatusUrl,
      klingStatusUrl,
      klingResponseUrl,
    ])
  })
})

describe('fal Kling 4.0 Flash 视频复刻队列适配器', () => {
  const klingReplicaEndpoint = 'kling/v4/flash/reference-to-video'
  const klingReplicaStatusUrl = `https://queue.fal.run/${klingReplicaEndpoint}/requests/${requestId}/status`
  const klingReplicaResponseUrl = `https://queue.fal.run/${klingReplicaEndpoint}/requests/${requestId}`
  const klingReplicaAccepted = {
    request_id: requestId,
    status_url: klingReplicaStatusUrl,
    response_url: klingReplicaResponseUrl,
    cancel_url: `${klingReplicaResponseUrl}/cancel`,
  }
  const klingReplicaInput: VideoSubmitInput = {
    model: klingReplicaEndpoint,
    prompt: '以 @Image1 中的商品为唯一主体，借鉴 @Video1 的镜头顺序。',
    durationSeconds: 5,
    resolution: '720p',
    ratio: '16:9',
    generateAudio: true,
    referenceMedia,
    idempotencyKey: 'kling-replica-key',
  }

  it('提交体严格只含约定字段，keep_audio 为 false，不含 audio 或安全开关字段', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json(klingReplicaAccepted))
    const result = await falVideoProvider.submit(klingReplicaInput, ctx)
    expect(result).toEqual({
      providerTaskId: requestId,
      operation: {
        endpointId: klingReplicaEndpoint,
        modelId: klingReplicaEndpoint,
        statusUrl: klingReplicaStatusUrl,
        responseUrl: klingReplicaResponseUrl,
        cancelUrl: `${klingReplicaResponseUrl}/cancel`,
      },
    })
    const [url, init] = ctx.fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(`https://queue.fal.run/${klingReplicaEndpoint}`)
    expect(init.redirect).toBe('manual')
    expect(new Headers(init.headers).get('authorization')).toBe('Key test-fal-key')
    expect(new Headers(init.headers).get('x-fal-no-retry')).toBe('1')
    const body = JSON.parse(init.body as string)
    expect(body).toEqual({
      prompt: klingReplicaInput.prompt,
      video_urls: [referenceMedia.videoUrl],
      image_urls: [referenceMedia.productImageUrl],
      aspect_ratio: '16:9',
      resolution: '720p',
      duration: 5,
      keep_audio: false,
    })
    for (const forbidden of ['audio', 'generate_audio', 'enable_safety_checker', 'generate_safety_checker', 'start_image_url', 'elements']) {
      expect(body).not.toHaveProperty(forbidden)
    }
  })

  it('拒绝非法复刻参数且不发起请求', async () => {
    const ctx = context()
    const invalid: VideoSubmitInput[] = [
      { ...klingReplicaInput, referenceMedia: undefined },
      { ...klingReplicaInput, sourceImageUrl: referenceMedia.productImageUrl },
      { ...klingReplicaInput, referenceMedia: { ...referenceMedia, videoUrl: 'http://r2.test/a.mp4' } },
      { ...klingReplicaInput, referenceMedia: { ...referenceMedia, productImageUrl: 'https://user:pass@r2.test/a.png' } },
      { ...klingReplicaInput, generateAudio: false },
      { ...klingReplicaInput, resolution: '1080p' },
      { ...klingReplicaInput, resolution: '480p' as never },
      { ...klingReplicaInput, ratio: 'adaptive' },
      { ...klingReplicaInput, ratio: '4:3' },
      { ...klingReplicaInput, durationSeconds: 3 },
      { ...klingReplicaInput, durationSeconds: 4.5 },
      { ...klingReplicaInput, durationSeconds: 16 },
    ]
    for (const candidate of invalid) {
      await expect(falVideoProvider.submit(candidate, ctx)).rejects.toMatchObject({ code: 'VIDEO_PARAMS_INVALID' })
    }
    expect(ctx.fetch).not.toHaveBeenCalled()
  })

  it('缺少追踪地址时按 kling/v4/flash/reference-to-video 回退轮询并提取结果与追踪头', async () => {
    const ctx = context()
    ctx.fetch.mockResolvedValueOnce(Response.json({ status: 'IN_PROGRESS' }))
      .mockResolvedValueOnce(Response.json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(Response.json({ video: { url: 'https://v3b.fal.media/files/kling-r2v.mp4' } },
        { headers: { 'x-fal-billable-units': '10', 'x-fal-request-id': 'kling-r2v-gen-1' } }))
    await expect(falVideoProvider.getStatus(requestId, ctx, { modelId: klingReplicaEndpoint })).resolves.toEqual({
      model: klingReplicaEndpoint,
      state: 'processing',
    })
    await expect(falVideoProvider.getStatus(requestId, ctx, { modelId: klingReplicaEndpoint })).resolves.toEqual({
      model: klingReplicaEndpoint,
      state: 'succeeded',
      videoUrl: 'https://v3b.fal.media/files/kling-r2v.mp4',
      usage: { billableUnits: 10 },
      generationId: 'kling-r2v-gen-1',
    })
    expect(ctx.fetch.mock.calls.map(([url]) => url)).toEqual([
      klingReplicaStatusUrl,
      klingReplicaStatusUrl,
      klingReplicaResponseUrl,
    ])
  })
})
