import { randomUUID } from 'node:crypto'
import { readVercelOidcToken } from '../../ai-gateway-auth.js'
export { readVercelOidcToken } from '../../ai-gateway-auth.js'
import type { NormalizedImageRequest } from '../../../shared/image-generation.js'
import { HttpError } from '../../errors.js'
import { getObject, putObject } from '../../storage.js'
import { isAbortOrTimeout, operationSignal, requestHost } from '../http.js'
import type {
  ImageProvider,
  ProviderCapabilities,
  ProviderContext,
  ProviderSubmitInput,
  ProviderTaskState,
  ProviderVendorUsage,
} from '../types.js'
import { ProviderError } from '../types.js'
import {
  AI_GATEWAY_MAX_REFERENCE_IMAGES,
  DEFAULT_AI_GATEWAY_INITIAL_POLL_DELAY_MS,
  DEFAULT_AI_GATEWAY_MAX_PARALLEL,
  DEFAULT_AI_GATEWAY_POLL_INTERVAL_MS,
  DEFAULT_AI_GATEWAY_TASK_TIMEOUT_MS,
  aiGatewayGptImageSettings,
  aiGatewayImageAvailable,
  aiGatewayImageSettings,
  aiGatewayNanoBanana3Settings,
  type AiGatewayImageSettings,
} from './config.js'
import { classifyAiGatewayFailure, clipGatewayLog, readGatewayFailure } from './errors.js'
import {
  GPT_IMAGE_CAPABILITIES,
  GPT_IMAGE_MAX_REFERENCE_IMAGES,
  GPT_IMAGE_QUALITY,
  buildGptImageRequest,
  isAllowedGptImageSize,
  isGptImageModel,
  mapGptImageRequest,
  withGptImageTokenCost,
} from './gpt-image.js'
import {
  AI_GATEWAY_IMAGE_CAPABILITIES,
  AI_GATEWAY_IMAGE_RATIOS,
  buildAiGatewayChatBody,
  buildNanoBanana3ChatBody,
  isNanoBanana3Model,
  mapAiGatewayImageRequest,
} from './mapping.js'
import {
  aiGatewayResultKey,
  aiGatewayResultUrl,
  decodeAiGatewayTask,
  encodeAiGatewayTask,
  parseAiGatewayImageResponse,
  parseAiGatewayImagesApiResponse,
  type ParsedAiGatewayUsage,
} from './response.js'

export interface AiGatewayResultStore {
  putObject(key: string, bytes: Uint8Array, contentType: string,signal?: AbortSignal): Promise<void>
  getObject(key: string,signal?: AbortSignal): Promise<{ bytes: Uint8Array; contentType?: string } | undefined>
}

const inflight = new Map<string, Promise<{ providerTaskId: string }>>()

export function r2AiGatewayResultStore(): AiGatewayResultStore {
  return {
    async putObject(key, bytes, contentType,signal) {
      await putObject(key, bytes, contentType,signal)
    },
    async getObject(key,signal) {
      try {
        const object = await getObject(key,signal)
        return { bytes: object.bytes, contentType: object.contentType }
      } catch (error) {
        if (error instanceof HttpError && error.status === 404) return undefined
        throw error
      }
    },
  }
}

function vendorOf(usage: ParsedAiGatewayUsage | undefined): ProviderVendorUsage {
  return {
    outputImageCount: 1,
    ...(usage?.promptTokens !== undefined ? { promptTokens: usage.promptTokens } : {}),
    ...(usage?.completionTokens !== undefined ? { completionTokens: usage.completionTokens } : {}),
    ...(usage?.totalTokens !== undefined ? { totalTokens: usage.totalTokens } : {}),
    ...(usage?.cost !== undefined ? { cost: usage.cost, currency: 'USD' } : {}),
  }
}

function usageLog(usage: ParsedAiGatewayUsage | undefined) {
  return {
    ...(usage?.promptTokens !== undefined ? { promptTokens: usage.promptTokens } : {}),
    ...(usage?.completionTokens !== undefined ? { completionTokens: usage.completionTokens } : {}),
    ...(usage?.totalTokens !== undefined ? { totalTokens: usage.totalTokens } : {}),
    ...(usage?.cost !== undefined ? { cost: usage.cost, currency: 'USD' } : {}),
  }
}

function safeRequestId(requestId: string | undefined) {
  return requestId && /^[0-9a-f-]{36}$/i.test(requestId) ? requestId : randomUUID()
}

function imageKey(requestId: string, ordinal: number,ctx?: ProviderContext) {
  const identity = ctx?.execution
  if (identity) return `temporary/ai-gateway-results/${identity.scope}/${identity.userId}/${identity.jobId}/${identity.attemptId}/${ordinal}.img`
  return `temporary/ai-gateway-results/${requestId}/${ordinal}.img`
}

function usageKey(key: string) {
  return key.replace(/\.img$/, '.usage.json')
}

function isImageSize(value: unknown): value is '1K' | '2K' | '4K' {
  return value === '1K' || value === '2K' || value === '4K'
}

function isRatio(value: unknown): value is string {
  return typeof value === 'string' && (AI_GATEWAY_IMAGE_RATIOS as readonly string[]).includes(value)
}

async function readUsage(store: AiGatewayResultStore, key: string,signal?: AbortSignal) {
  const object = await store.getObject(usageKey(key),signal)
  if (!object) return undefined
  try {
    const parsed: unknown = JSON.parse(Buffer.from(object.bytes).toString('utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
    const record = parsed as ParsedAiGatewayUsage
    const usage: ParsedAiGatewayUsage = {
      ...(typeof record.promptTokens === 'number' ? { promptTokens: record.promptTokens } : {}),
      ...(typeof record.completionTokens === 'number' ? { completionTokens: record.completionTokens } : {}),
      ...(typeof record.totalTokens === 'number' ? { totalTokens: record.totalTokens } : {}),
      ...(typeof record.cost === 'number' ? { cost: record.cost } : {}),
    }
    return usage.promptTokens !== undefined || usage.completionTokens !== undefined || usage.totalTokens !== undefined || usage.cost !== undefined
      ? usage
      : undefined
  } catch {
    return undefined
  }
}

async function bearerToken(settings: AiGatewayImageSettings, readOidc: () => Promise<string>) {
  if (settings.apiKey) return settings.apiKey
  try {
    const token = (await readOidc()).trim()
    if (token) return token
  } catch {
    // OIDC 刷新失败时按未配置处理，避免把令牌或堆栈带回给用户。
  }
  throw new ProviderError('INVALID_KEY', '尚未配置 AI Gateway 凭证', false, 503)
}

export function createAiGatewayImageProvider(
  readConfig: (env?: NodeJS.ProcessEnv) => AiGatewayImageSettings | null = aiGatewayImageSettings,
  store: AiGatewayResultStore = r2AiGatewayResultStore(),
  readOidc: () => Promise<string> = readVercelOidcToken,
  readGptConfig: (env?: NodeJS.ProcessEnv) => AiGatewayImageSettings | null = aiGatewayGptImageSettings,
  readNanoBanana3Config: (env?: NodeJS.ProcessEnv) => AiGatewayImageSettings | null = aiGatewayNanoBanana3Settings,
): ImageProvider {
  const settingsOf = (env?: NodeJS.ProcessEnv) => {
    const settings = readConfig(env)
    if (!settings) throw new ProviderError('INVALID_KEY', '尚未配置 AI Gateway 凭证', false, 503)
    return settings
  }

  async function postChat(url: string, body: unknown, settings: AiGatewayImageSettings, token: string, ctx: ProviderContext) {
    const started = ctx.now()
    let response: Response
    try {
      response = await ctx.fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: operationSignal(ctx,settings.requestTimeoutMs),
      })
    } catch (error) {
      const timeout = isAbortOrTimeout(error)
      ctx.log({
        stage: 'ai-gateway-image-submit',
        retry: false,
        host: requestHost(url),
        ms: ctx.now() - started,
        requestId: ctx.requestId,
        error: error instanceof Error ? error.name : 'error',
      })
      throw new ProviderError(
        timeout ? 'TIMEOUT' : 'UPSTREAM_UNAVAILABLE',
        timeout ? '图片服务请求超时，请稍后重试' : '图片服务连接失败，请稍后重试',
        false,
        timeout ? 504 : 502,
      )
    }
    const payload: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const details = readGatewayFailure(payload)
      const failure = classifyAiGatewayFailure(response.status, payload)
      ctx.log({
        stage: 'ai-gateway-image-submit',
        status: response.status,
        host: requestHost(url),
        ms: ctx.now() - started,
        requestId: ctx.requestId,
        code: failure.code,
        errorType: details.type || null,
        upstreamMessage: clipGatewayLog(details.message, [settings.apiKey, token]),
      })
      if (response.status < 500 && ['INVALID_KEY','INSUFFICIENT_BALANCE','INVALID_PARAMS','CONTENT_REJECTED','PROVIDER_FORBIDDEN','RATE_LIMIT'].includes(failure.code)) failure.definiteNotAccepted = true
      throw failure
    }
    return { payload, started }
  }

  function settingsFor(model: string | undefined) {
    if (isGptImageModel(model)) {
      const gpt = readGptConfig()
      if (!gpt) throw new ProviderError('INVALID_KEY', '尚未配置 AI Gateway 凭证', false, 503)
      return gpt
    }
    if (isNanoBanana3Model(model)) {
      const nb3 = readNanoBanana3Config()
      if (!nb3) throw new ProviderError('INVALID_KEY', '尚未配置 AI Gateway 凭证', false, 503)
      return nb3
    }
    return settingsOf()
  }

  async function replay(ctx: ProviderContext, key: string, ordinal: number) {
    const existing = await store.getObject(key, ctx.signal)
    if (!existing?.bytes.byteLength) return undefined
    const usage = await readUsage(store, key, ctx.signal)
    ctx.log({ stage: 'ai-gateway-image-replay', requestId: ctx.requestId, ordinal, ...usageLog(usage) })
    return {
      providerTaskId: encodeAiGatewayTask({
        key,
        mimeType: existing.contentType?.startsWith('image/') ? existing.contentType : 'image/png',
        ...(usage ? { usage } : {}),
      }),
    }
  }

  async function storeUsage(key: string, usage: ParsedAiGatewayUsage | undefined, ctx: ProviderContext) {
    if (!usage) return
    try {
      await store.putObject(usageKey(key), Buffer.from(JSON.stringify(usage)), 'application/json', ctx.signal)
    } catch (error) {
      ctx.log({
        stage: 'ai-gateway-image-usage-store',
        requestId: ctx.requestId,
        error: error instanceof Error ? error.name : 'error',
      })
    }
  }

  function referenceUrl(url: string) {
    if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(url)) return url
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:') return url
    } catch {
      return undefined
    }
    return undefined
  }

  async function generateGpt(input: ProviderSubmitInput, ctx: ProviderContext, key: string) {
    const cached = await replay(ctx, key, input.ordinal ?? 0)
    if (cached) return cached
    const size = input.providerParams.size
    if (typeof size !== 'string' || !isAllowedGptImageSize(size)) {
      throw new ProviderError('INVALID_PARAMS', '图片尺寸不被支持', false, 400)
    }
    if (input.providerParams.quality !== undefined && input.providerParams.quality !== GPT_IMAGE_QUALITY) {
      throw new ProviderError('INVALID_PARAMS', '图片质量不被支持', false, 400)
    }
    const images = input.images.map(image => referenceUrl(image.url))
    if (images.some(url => !url)) throw new ProviderError('INVALID_PARAMS', '参考图地址无效', false, 400)
    const settings = settingsFor(input.model)
    const token = await bearerToken(settings, readOidc)
    const request = buildGptImageRequest({
      model: input.model || settings.model,
      prompt: input.prompt,
      images: images.filter((url): url is string => Boolean(url)).map(url => ({ url })),
      size,
    })
    const url = `${settings.baseUrl}/${request.path}`
    const { payload, started } = await postChat(url, request.body, settings, token, ctx)
    const parsed = parseAiGatewayImagesApiResponse(payload)
    let image = parsed.images[0]
    if (!image && parsed.remoteUrl) {
      try {
        const downloaded = await ctx.fetch(parsed.remoteUrl, { signal: operationSignal(ctx, settings.requestTimeoutMs) })
        if (!downloaded.ok) throw new ProviderError('BAD_RESPONSE', '图片服务没有返回图片', false, 502)
        const bytes = new Uint8Array(await downloaded.arrayBuffer())
        const mimeType = downloaded.headers.get('content-type')?.split(';')[0]?.trim() || 'image/png'
        if (bytes.byteLength && mimeType.startsWith('image/')) image = { bytes, mimeType }
      } catch (error) {
        if (error instanceof ProviderError) throw error
        const timeout = isAbortOrTimeout(error)
        throw new ProviderError(
          timeout ? 'TIMEOUT' : 'BAD_RESPONSE',
          timeout ? '图片服务请求超时，请稍后重试' : '图片服务没有返回图片',
          false,
          timeout ? 504 : 502,
        )
      }
    }
    const usage = withGptImageTokenCost(parsed.usage)
    ctx.log({
      stage: 'ai-gateway-image-submit',
      status: 200,
      host: requestHost(url),
      ms: ctx.now() - started,
      requestId: ctx.requestId,
      size,
      quality: GPT_IMAGE_QUALITY,
      referenceCount: input.images.length,
      imageCount: image ? 1 : 0,
      ...(parsed.shape ? { imageShape: parsed.shape } : {}),
      ...usageLog(usage),
    })
    if (!image) throw new ProviderError('BAD_RESPONSE', '图片服务没有返回图片', false, 502)
    await store.putObject(key, image.bytes, image.mimeType, ctx.signal)
    await storeUsage(key, usage, ctx)
    return { providerTaskId: encodeAiGatewayTask({ key, mimeType: image.mimeType, ...(usage ? { usage } : {}) }) }
  }

  async function generate(input: ProviderSubmitInput, ctx: ProviderContext, key: string) {
    const cached = await replay(ctx, key, input.ordinal ?? 0)
    if (cached) return cached
    const settings = settingsFor(input.model)
    const aspectRatio = input.providerParams.aspectRatio
    const imageSize = input.providerParams.imageSize
    if (!isRatio(aspectRatio) || !isImageSize(imageSize)) {
      throw new ProviderError('INVALID_PARAMS', '图片尺寸不被支持', false, 400)
    }
    const token = await bearerToken(settings, readOidc)
    const model = input.model || settings.model
    const body = isNanoBanana3Model(model)
      ? buildNanoBanana3ChatBody({
          model,
          prompt: input.prompt,
          images: input.images,
          aspectRatio,
          imageSize,
        })
      : buildAiGatewayChatBody({
          model,
          prompt: input.prompt,
          images: input.images,
          aspectRatio,
          imageSize,
        })
    const url = `${settings.baseUrl}/chat/completions`
    const { payload, started } = await postChat(url, body, settings, token, ctx)
    const parsed = parseAiGatewayImageResponse(payload)
    ctx.log({
      stage: 'ai-gateway-image-submit',
      status: 200,
      host: requestHost(url),
      ms: ctx.now() - started,
      requestId: ctx.requestId,
      aspectRatio,
      imageSize,
      referenceCount: input.images.length,
      imageCount: parsed.images.length,
      ...(parsed.shape ? { imageShape: parsed.shape } : {}),
      ...usageLog(parsed.usage),
    })
    const image = parsed.images[0]
    if (!image) throw new ProviderError('BAD_RESPONSE', '图片服务没有返回图片', false, 502)
    await store.putObject(key, image.bytes, image.mimeType,ctx.signal)
    await storeUsage(key, parsed.usage, ctx)
    return { providerTaskId: encodeAiGatewayTask({ key, mimeType: image.mimeType, ...(parsed.usage ? { usage: parsed.usage } : {}) }) }
  }

  return {
    id: 'ai-gateway',
    capabilities(model: string): ProviderCapabilities {
      const source = isGptImageModel(model) ? GPT_IMAGE_CAPABILITIES : AI_GATEWAY_IMAGE_CAPABILITIES
      return {
        ...source,
        operations: [...source.operations],
        ratios: [...source.ratios],
        resolutions: [...source.resolutions],
      }
    },
    configured(env?: NodeJS.ProcessEnv) {
      return readConfig(env) !== null || readGptConfig(env) !== null || readNanoBanana3Config(env) !== null
    },
    acceptsModel(model: string, env?: NodeJS.ProcessEnv) {
      if (isGptImageModel(model)) return readGptConfig(env) !== null
      if (isNanoBanana3Model(model)) {
        const nb3 = readNanoBanana3Config(env)
        return nb3 !== null && nb3.model === model
      }
      const settings = readConfig(env)
      return aiGatewayImageAvailable(env) && settings?.model === model
    },
    mapRequest(req: NormalizedImageRequest, model: string) {
      if (isGptImageModel(model)) return mapGptImageRequest(req, model)
      return mapAiGatewayImageRequest(req, model)
    },
    jobPolicy(env?: NodeJS.ProcessEnv) {
      const settings = readConfig(env) ?? readGptConfig(env) ?? readNanoBanana3Config(env)
      return {
        taskTimeoutMs: settings?.taskTimeoutMs ?? DEFAULT_AI_GATEWAY_TASK_TIMEOUT_MS,
        pollIntervalMs: settings?.pollIntervalMs ?? DEFAULT_AI_GATEWAY_POLL_INTERVAL_MS,
        initialPollDelayMs: settings?.initialPollDelayMs ?? DEFAULT_AI_GATEWAY_INITIAL_POLL_DELAY_MS,
        maxParallel: settings?.maxParallel ?? DEFAULT_AI_GATEWAY_MAX_PARALLEL,
      }
    },
    async submit(input, ctx) {
      if (input.mask) throw new ProviderError('INVALID_PARAMS', '当前模型不支持蒙版', false, 400)
      const gpt = isGptImageModel(input.model)
      const maxRefs = gpt ? GPT_IMAGE_MAX_REFERENCE_IMAGES : AI_GATEWAY_MAX_REFERENCE_IMAGES
      if (input.images.length > maxRefs) {
        throw new ProviderError('INVALID_PARAMS', '参考图数量超过上限', false, 400)
      }
      if (!input.prompt.trim()) throw new ProviderError('INVALID_PARAMS', '请填写画面描述', false, 400)
      const ordinal = Number.isInteger(input.ordinal) && (input.ordinal ?? 0) >= 0 ? input.ordinal ?? 0 : 0
      const key = imageKey(safeRequestId(ctx.requestId),ordinal,ctx)
      const pending = inflight.get(key)
      if (pending) return pending
      const run = (gpt ? generateGpt(input, ctx, key) : generate(input, ctx, key)).finally(() => { inflight.delete(key) })
      inflight.set(key, run)
      return run
    },
    async recoverSubmission(ordinal,ctx) {
      if (!ctx.execution) return undefined
      const key = imageKey('',ordinal,ctx)
      const object = await store.getObject(key,ctx.signal)
      if (!object?.bytes.byteLength || !object.contentType?.startsWith('image/')) return undefined
      const usage = await readUsage(store,key,ctx.signal)
      return { providerTaskId: encodeAiGatewayTask({ key,mimeType: object.contentType,...(usage ? { usage } : {}) }) }
    },
    async getStatus(providerTaskId: string,ctx: ProviderContext): Promise<ProviderTaskState> {
      const task = decodeAiGatewayTask(providerTaskId)
      const key = task ? aiGatewayResultKey(aiGatewayResultUrl(task.key)) : undefined
      if (!task || !key) {
        return { state: 'failed', code: 'BAD_RESPONSE', message: '图片任务编号无效', retryable: false }
      }
      const object = await store.getObject(key,ctx.signal)
      if (!object?.bytes.byteLength) {
        return { state: 'failed', code: 'BAD_RESPONSE', message: '图片服务没有返回图片', retryable: false }
      }
      return { state: 'succeeded', resultUrls: [aiGatewayResultUrl(key)], vendor: vendorOf(task.usage) }
    },
    async fetchResult(url: string,ctx: ProviderContext) {
      const key = aiGatewayResultKey(url)
      if (!key) throw new ProviderError('BAD_RESPONSE', '结果图片地址无效', false, 502)
      const object = await store.getObject(key,ctx.signal)
      const mimeType = object?.contentType?.split(';')[0]?.trim() ?? ''
      if (!object?.bytes.byteLength || !mimeType.startsWith('image/')) {
        throw new ProviderError('BAD_RESPONSE', '结果不是有效图片', false, 502)
      }
      return { bytes: object.bytes, mimeType }
    },
  }
}

export const aiGatewayImageProvider = createAiGatewayImageProvider()
