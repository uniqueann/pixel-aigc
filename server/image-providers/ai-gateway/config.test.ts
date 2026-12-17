import { afterEach, describe, expect, it } from 'vitest'
import { GPT_IMAGE_26_MODEL, NANO_BANANA_3_MODEL } from '../../../shared/image-models.js'
import {
  DEFAULT_AI_GATEWAY_BASE_URL,
  aiGatewayGptImageAvailable,
  aiGatewayGptImageEnabled,
  aiGatewayGptImageSettings,
  aiGatewayImageAvailable,
  aiGatewayImageEnabled,
  aiGatewayImageSettings,
  aiGatewayNanoBanana3Available,
  aiGatewayNanoBanana3Enabled,
  aiGatewayNanoBanana3Settings,
} from './config.js'

const KEYS = [
  'AI_GATEWAY_API_KEY',
  'AI_GATEWAY_IMAGE_ENABLED',
  'AI_GATEWAY_GPT_IMAGE_ENABLED',
  'AI_GATEWAY_NANO_BANANA_3_ENABLED',
  'AI_GATEWAY_BASE_URL',
  'AI_GATEWAY_IMAGE_REQUEST_TIMEOUT_MS',
  'AI_GATEWAY_IMAGE_MAX_PARALLEL',
  'VERCEL_OIDC_TOKEN',
  'VERCEL',
] as const
const previous = Object.fromEntries(KEYS.map(key => [key, process.env[key]]))

afterEach(() => {
  for (const key of KEYS) {
    const value = previous[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('AI Gateway 图片配置', () => {
  it('缺少凭证或开关不是精确的 true 时不可用', () => {
    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.AI_GATEWAY_IMAGE_ENABLED
    delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
    delete process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED
    delete process.env.VERCEL_OIDC_TOKEN
    delete process.env.VERCEL
    expect(aiGatewayImageEnabled()).toBe(false)
    expect(aiGatewayImageSettings()).toBeNull()
    expect(aiGatewayImageAvailable()).toBe(false)

    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'false'
    expect(aiGatewayImageAvailable()).toBe(false)
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'TRUE'
    expect(aiGatewayImageAvailable()).toBe(false)
    delete process.env.AI_GATEWAY_API_KEY
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    expect(aiGatewayImageAvailable()).toBe(false)
  })

  it('开关和 API Key 都就绪后才可用，并忽略非 https 地址', () => {
    process.env.AI_GATEWAY_API_KEY = '  gw-test-key  '
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.AI_GATEWAY_BASE_URL = 'http://evil.example/v1'
    process.env.AI_GATEWAY_IMAGE_REQUEST_TIMEOUT_MS = '10'
    process.env.AI_GATEWAY_IMAGE_MAX_PARALLEL = '9'
    const settings = aiGatewayImageSettings()
    expect(aiGatewayImageAvailable()).toBe(true)
    expect(settings).toMatchObject({
      apiKey: 'gw-test-key',
      baseUrl: DEFAULT_AI_GATEWAY_BASE_URL,
      model: 'google/gemini-nano-banana-2.1',
      requestTimeoutMs: 5_000,
      maxParallel: 4,
    })
    process.env.AI_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1/'
    expect(aiGatewayImageSettings()?.baseUrl).toBe('https://ai-gateway.vercel.sh/v1')
  })

  it('没有 API Key 时，OIDC 令牌或 Vercel 运行时可以退回', () => {
    delete process.env.AI_GATEWAY_API_KEY
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.VERCEL_OIDC_TOKEN = 'oidc-from-env'
    expect(aiGatewayImageSettings()).toMatchObject({
      baseUrl: DEFAULT_AI_GATEWAY_BASE_URL,
      model: 'google/gemini-nano-banana-2.1',
    })
    expect(aiGatewayImageSettings()?.apiKey).toBeUndefined()

    delete process.env.VERCEL_OIDC_TOKEN
    process.env.VERCEL = '1'
    expect(aiGatewayImageAvailable()).toBe(true)
    expect(aiGatewayImageSettings()?.apiKey).toBeUndefined()
  })

  it('GPT Image 2.6 使用独立开关，不跟随 Nano Banana', () => {
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
    expect(aiGatewayGptImageEnabled()).toBe(false)
    expect(aiGatewayGptImageAvailable()).toBe(false)
    expect(aiGatewayImageAvailable()).toBe(true)

    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'TRUE'
    expect(aiGatewayGptImageAvailable()).toBe(false)
    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_IMAGE_ENABLED
    expect(aiGatewayImageAvailable()).toBe(false)
    expect(aiGatewayGptImageSettings()).toMatchObject({
      apiKey: 'gw-test-key',
      baseUrl: DEFAULT_AI_GATEWAY_BASE_URL,
      model: GPT_IMAGE_26_MODEL,
    })

    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.VERCEL
    delete process.env.VERCEL_OIDC_TOKEN
    expect(aiGatewayGptImageAvailable()).toBe(false)
    process.env.VERCEL_OIDC_TOKEN = 'oidc-from-env'
    expect(aiGatewayGptImageAvailable()).toBe(true)
    expect(aiGatewayGptImageSettings()?.apiKey).toBeUndefined()
    expect(aiGatewayImageAvailable()).toBe(false)
  })

  it('Nano Banana 3 使用独立开关，不跟随 2.1 或 GPT Image 2.6', () => {
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED
    expect(aiGatewayNanoBanana3Enabled()).toBe(false)
    expect(aiGatewayNanoBanana3Available()).toBe(false)
    expect(aiGatewayNanoBanana3Settings()).toBeNull()
    expect(aiGatewayImageAvailable()).toBe(true)
    expect(aiGatewayGptImageAvailable()).toBe(true)

    process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED = 'TRUE'
    expect(aiGatewayNanoBanana3Available()).toBe(false)
    process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED = 'false'
    expect(aiGatewayNanoBanana3Available()).toBe(false)

    process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED = 'true'
    delete process.env.AI_GATEWAY_IMAGE_ENABLED
    delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
    process.env.AI_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1/'
    process.env.AI_GATEWAY_IMAGE_REQUEST_TIMEOUT_MS = '10'
    expect(aiGatewayImageAvailable()).toBe(false)
    expect(aiGatewayGptImageAvailable()).toBe(false)
    expect(aiGatewayNanoBanana3Available()).toBe(true)
    expect(aiGatewayNanoBanana3Settings()).toMatchObject({
      apiKey: 'gw-test-key',
      baseUrl: 'https://ai-gateway.vercel.sh/v1',
      model: NANO_BANANA_3_MODEL,
      requestTimeoutMs: 5_000,
    })

    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.VERCEL
    delete process.env.VERCEL_OIDC_TOKEN
    expect(aiGatewayNanoBanana3Available()).toBe(false)
    process.env.VERCEL_OIDC_TOKEN = 'oidc-from-env'
    expect(aiGatewayNanoBanana3Available()).toBe(true)
    expect(aiGatewayNanoBanana3Settings()?.apiKey).toBeUndefined()
    delete process.env.VERCEL_OIDC_TOKEN
    process.env.VERCEL = '1'
    expect(aiGatewayNanoBanana3Available()).toBe(true)
  })
})
