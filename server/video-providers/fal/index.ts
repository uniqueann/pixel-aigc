import { HAPPY_WAN_REPLICATION_PROFILE, HAPPY_WAN_VIDEO_MODEL, KLING_4_0_FLASH_REPLICATION_PROFILE, KLING_4_5_PREVIEW_VIDEO_MODEL, VIDEO_RATIOS } from '../../../shared/video-models.js'
import { VIDEO_REPLICATION_RATIOS } from '../../../shared/video-replication.js'
import type { ProviderContext } from '../../image-providers/types.js'
import { downloadVideoResult } from '../download.js'
import { VideoProviderError, type VideoProvider, type VideoSubmitInput, type VideoTaskState } from '../types.js'
import { falConfig } from './config.js'

const HAPPY_WAN_BASE = HAPPY_WAN_VIDEO_MODEL.model
const KLING_4_5_BASE = KLING_4_5_PREVIEW_VIDEO_MODEL.model
const ENDPOINTS = {
  happy_wan_text_to_video: `${HAPPY_WAN_BASE}/text-to-video`,
  happy_wan_image_to_video: `${HAPPY_WAN_BASE}/image-to-video`,
  happy_wan_video_replication: HAPPY_WAN_REPLICATION_PROFILE.model,
  kling_text_to_video: `${KLING_4_5_BASE}/text-to-video`,
  kling_image_to_video: `${KLING_4_5_BASE}/image-to-video`,
  kling_v4_flash_video_replication: KLING_4_0_FLASH_REPLICATION_PROFILE.model,
} as const
const KNOWN_FAL_MODELS = new Set<string>([
  HAPPY_WAN_BASE,
  HAPPY_WAN_REPLICATION_PROFILE.model,
  KLING_4_5_BASE,
  KLING_4_0_FLASH_REPLICATION_PROFILE.model,
])
const REQUEST_ID = /^[a-zA-Z0-9_-]{8,128}$/
const CONTENT_REJECTED = /content.?policy|safety|nsfw|moderation|审核|违规|敏感/i
const BALANCE_HINT = /balance|quota|credit|insufficient|余额|额度/i

/** fal 返回的追踪地址必须与队列地址同源，避免把鉴权头发往其他主机。 */
function queueUrl(value: unknown, queueBaseUrl: string) {
  if (typeof value !== 'string' || !value) return undefined
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.origin !== new URL(queueBaseUrl).origin) return undefined
    return url.toString()
  } catch { return undefined }
}

function errorFields(value: unknown) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  const error = value as Record<string, unknown>
  return [error.msg, error.message, error.type, error.code].filter(field => typeof field === 'string').join(' ')
}

/** 同时读取机器错误码与说明，FastAPI 的 detail 可以是字符串或校验错误数组。 */
function errorText(data?: Record<string, unknown>) {
  if (!data) return ''
  const details: unknown[] = Array.isArray(data.detail) ? data.detail : [data.detail]
  return [...details, data.error_type, data.error, data.message].map(errorFields).join(' ').trim()
}

function failure(data: Record<string, unknown> | undefined, status: number, submitting: boolean) {
  if (status === 401 || status === 403) return new VideoProviderError('INVALID_KEY', '视频服务鉴权失败，请联系管理员')
  if (status === 429) return new VideoProviderError('RATE_LIMIT', '视频服务当前繁忙，请稍后重试', !submitting)
  if (status >= 500) {
    return new VideoProviderError('UPSTREAM_UNAVAILABLE',
      submitting ? '视频服务暂时未响应，正在确认任务状态' : '视频状态暂时无法查询', true, submitting)
  }
  if (status >= 300 && status < 400) return badResponse(submitting)
  const text = errorText(data)
  if (status === 402 || BALANCE_HINT.test(text)) return new VideoProviderError('PROVIDER_BALANCE', '平台视频服务额度暂不可用')
  if (CONTENT_REJECTED.test(text)) return new VideoProviderError('CONTENT_REJECTED', '视频内容未通过供应商审核，请调整描述或图片')
  return new VideoProviderError('GENERATION_FAILED', '视频参数或内容未被供应商接受')
}

function badResponse(submitting: boolean, message = '视频服务返回异常，正在确认任务状态') {
  return new VideoProviderError('BAD_RESPONSE', message, true, submitting)
}

function validMediaUrl(value: string) {
  const url = URL.parse(value)
  return url?.protocol === 'https:' && !url.username && !url.password
}

function endpointFor(input: VideoSubmitInput) {
  const { referenceMedia, sourceImageUrl } = input
  if (input.model === ENDPOINTS.kling_v4_flash_video_replication) {
    if (!referenceMedia || sourceImageUrl !== undefined || input.generateAudio !== true || input.resolution !== '720p'
      || !VIDEO_REPLICATION_RATIOS.some(ratio => ratio === input.ratio)
      || !Number.isInteger(input.durationSeconds) || input.durationSeconds < 4 || input.durationSeconds > 15) {
      throw new VideoProviderError('VIDEO_PARAMS_INVALID', 'Kling 4.0 Flash 复刻需要参考视频、商品图和有效的原生有声 720p 输出参数')
    }
    if (!validMediaUrl(referenceMedia.videoUrl) || !validMediaUrl(referenceMedia.productImageUrl)) {
      throw new VideoProviderError('VIDEO_PARAMS_INVALID', '复刻素材地址无效')
    }
    return ENDPOINTS.kling_v4_flash_video_replication
  }
  if (input.model === ENDPOINTS.happy_wan_video_replication) {
    if (!referenceMedia || sourceImageUrl !== undefined || input.generateAudio || input.resolution !== '720p'
      || !VIDEO_REPLICATION_RATIOS.some(ratio => ratio === input.ratio)
      || !Number.isInteger(input.durationSeconds) || input.durationSeconds < 4 || input.durationSeconds > 15) {
      throw new VideoProviderError('VIDEO_PARAMS_INVALID', 'HappyWan 复刻需要参考视频、商品图和有效的输出参数')
    }
    if (!validMediaUrl(referenceMedia.videoUrl) || !validMediaUrl(referenceMedia.productImageUrl)) {
      throw new VideoProviderError('VIDEO_PARAMS_INVALID', '复刻素材地址无效')
    }
    return ENDPOINTS.happy_wan_video_replication
  }
  const image = sourceImageUrl !== undefined
  if (input.model === KLING_4_5_BASE) {
    if ((input.resolution !== '480p' && input.resolution !== '1080p')
      || (input.durationSeconds !== 5 && input.durationSeconds !== 10) || input.generateAudio !== true || referenceMedia
      || (image ? input.ratio !== 'adaptive' : !VIDEO_RATIOS.some(ratio => ratio === input.ratio))) {
      throw new VideoProviderError('VIDEO_PARAMS_INVALID', 'Kling 4.5 Preview 支持 480p 或 1080p 原生有声的文生视频与单图首帧视频')
    }
    if (!image) return ENDPOINTS.kling_text_to_video
    if (!validMediaUrl(sourceImageUrl)) throw new VideoProviderError('VIDEO_PARAMS_INVALID', '视频首帧地址无效')
    return ENDPOINTS.kling_image_to_video
  }
  if (input.model !== HAPPY_WAN_BASE || (input.resolution !== '720p' && input.resolution !== '1080p')
    || (input.durationSeconds !== 5 && input.durationSeconds !== 10) || referenceMedia
    || (image ? input.ratio !== 'adaptive' : !VIDEO_RATIOS.some(ratio => ratio === input.ratio))) {
    throw new VideoProviderError('VIDEO_PARAMS_INVALID', 'HappyWan 支持 720p 或 1080p 的文生视频与单图首帧视频')
  }
  if (!image) return ENDPOINTS.happy_wan_text_to_video
  if (!validMediaUrl(sourceImageUrl)) throw new VideoProviderError('VIDEO_PARAMS_INVALID', '视频首帧地址无效')
  return ENDPOINTS.happy_wan_image_to_video
}

function buildSubmitBody(input: VideoSubmitInput): Record<string, unknown> {
  const { referenceMedia, sourceImageUrl } = input
  if (input.model === ENDPOINTS.kling_v4_flash_video_replication) {
    if (!referenceMedia) throw new VideoProviderError('VIDEO_PARAMS_INVALID', 'Kling 4.0 Flash 复刻缺少参考素材')
    return {
      prompt: input.prompt,
      video_urls: [referenceMedia.videoUrl],
      image_urls: [referenceMedia.productImageUrl],
      aspect_ratio: input.ratio,
      resolution: '720p',
      duration: input.durationSeconds,
      keep_audio: false,
    }
  }
  if (input.model === KLING_4_5_BASE) {
    return {
      prompt: input.prompt,
      ...(sourceImageUrl ? { start_image_url: sourceImageUrl } : { aspect_ratio: input.ratio }),
      resolution: input.resolution,
      duration: input.durationSeconds,
      enable_safety_checker: true,
    }
  }
  return {
    prompt: input.prompt,
    ...(sourceImageUrl ? { start_image_url: sourceImageUrl } : {}),
    ...(referenceMedia ? {
      reference_image_urls: [referenceMedia.productImageUrl],
      reference_video_urls: [referenceMedia.videoUrl],
    } : {}),
    resolution: input.resolution,
    aspect_ratio: input.ratio,
    duration: input.durationSeconds,
    audio: input.generateAudio === true,
    enable_safety_checker: true,
  }
}

async function queueRequest(url: string, apiKey: string, ctx: ProviderContext, body?: Record<string, unknown>) {
  const submitting = body !== undefined
  const timeout = AbortSignal.timeout(20_000)
  try {
    // 禁止重定向，确保鉴权头只发往校验过的地址，且创建请求只发送一次。
    return await ctx.fetch(url, {
      method: submitting ? 'POST' : 'GET', redirect: 'manual',
      headers: { Authorization: `Key ${apiKey}`, ...(submitting ? { 'Content-Type': 'application/json', 'X-Fal-No-Retry': '1' } : {}) },
      body: submitting ? JSON.stringify(body) : undefined,
      signal: ctx.signal ? AbortSignal.any([ctx.signal, timeout]) : timeout,
    })
  } catch {
    throw new VideoProviderError('UPSTREAM_UNAVAILABLE',
      submitting ? '视频服务暂时未响应，正在确认任务状态' : '视频状态暂时无法查询', true, submitting)
  }
}

async function readJson(response: Response) {
  try {
    const data: unknown = await response.json()
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>
  } catch { return undefined }
}

function traceHeaders(response: Response) {
  const rawUnits = response.headers.get('x-fal-billable-units')
  const units = rawUnits === null || rawUnits.trim() === '' ? Number.NaN : Number(rawUnits)
  const generationId = response.headers.get('x-fal-request-id') || undefined
  return {
    ...(Number.isFinite(units) && units >= 0 ? { usage: { billableUnits: units } } : {}),
    ...(generationId ? { generationId } : {}),
  }
}

export const falVideoProvider: VideoProvider = {
  id: 'fal',
  async submit(input, ctx) {
    const endpointId = endpointFor(input)
    const config = falConfig()
    if (!config) throw new VideoProviderError('VIDEO_UNAVAILABLE', '视频服务配置不完整')
    const body = buildSubmitBody(input)
    const response = await queueRequest(`${config.queueBaseUrl}/${endpointId}`, config.apiKey, ctx, body)
    const data = await readJson(response)
    if (!response.ok) throw failure(data, response.status, true)
    if (!data) throw badResponse(true)
    const requestId = data.request_id
    if (typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) {
      throw badResponse(true, '视频服务未返回任务标识，正在确认状态')
    }
    const statusUrl = queueUrl(data.status_url, config.queueBaseUrl)
    const responseUrl = queueUrl(data.response_url, config.queueBaseUrl)
    const cancelUrl = queueUrl(data.cancel_url, config.queueBaseUrl)
    if (!statusUrl || !responseUrl || (data.cancel_url !== undefined && !cancelUrl)) {
      throw badResponse(true, '视频服务返回了无效的队列地址，正在确认状态')
    }
    return {
      providerTaskId: requestId,
      operation: { endpointId, modelId: input.model, statusUrl, responseUrl, ...(cancelUrl ? { cancelUrl } : {}) },
    }
  },
  async getStatus(id, ctx, stored): Promise<VideoTaskState> {
    if (!REQUEST_ID.test(id)) throw new VideoProviderError('BAD_RESPONSE', '视频任务标识无效')
    const config = falConfig()
    if (!config) throw new VideoProviderError('VIDEO_UNAVAILABLE', '视频服务配置不完整')
    const operation = stored && typeof stored === 'object' ? stored as { modelId?: unknown; statusUrl?: unknown; responseUrl?: unknown } : undefined
    const model = typeof operation?.modelId === 'string' && KNOWN_FAL_MODELS.has(operation.modelId)
      ? operation.modelId
      : HAPPY_WAN_BASE
    const base = `${config.queueBaseUrl}/${model}/requests/${encodeURIComponent(id)}`
    const statusUrl = queueUrl(operation?.statusUrl, config.queueBaseUrl) ?? `${base}/status`
    const responseUrl = queueUrl(operation?.responseUrl, config.queueBaseUrl) ?? base
    const common = { model }

    const expired = { ...common, state: 'failed', code: 'TASK_TIMEOUT', message: '视频任务已过期或不存在，积分将退回' } as const
    const statusResponse = await queueRequest(statusUrl, config.apiKey, ctx)
    if (statusResponse.status === 404) {
      return expired
    }
    const queue = await readJson(statusResponse)
    if (!statusResponse.ok) throw failure(queue, statusResponse.status, false)
    if (!queue) throw badResponse(false)
    if (queue.status === 'IN_QUEUE') return { ...common, state: 'queued' }
    if (queue.status === 'IN_PROGRESS') return { ...common, state: 'processing' }
    if (queue.status !== 'COMPLETED') throw badResponse(false, '视频服务返回未知状态')
    if (errorFields(queue.error).trim() || errorFields(queue.error_type).trim()) {
      const { code, message } = failure(queue, 422, false)
      return { ...common, ...traceHeaders(statusResponse), state: 'failed', code, message }
    }
    const resultResponse = await queueRequest(responseUrl, config.apiKey, ctx)
    const trace = traceHeaders(resultResponse)
    if (resultResponse.status === 404) return { ...expired, ...trace }
    const result = await readJson(resultResponse)
    if (!resultResponse.ok) {
      const error = failure(result, resultResponse.status, false)
      if (resultResponse.status === 400 || resultResponse.status === 422) {
        return { ...common, ...trace, state: 'failed', code: error.code, message: error.message }
      }
      throw error
    }
    if (!result) throw badResponse(false)
    const video = result.video
    const videoUrl = video && typeof video === 'object' && 'url' in video ? (video as { url?: unknown }).url : undefined
    if (typeof videoUrl !== 'string' || !videoUrl.trim()) {
      throw badResponse(false, '视频服务没有返回结果地址')
    }
    return { ...common, ...trace, state: 'succeeded', videoUrl }
  },
  fetchResult: downloadVideoResult,
}
