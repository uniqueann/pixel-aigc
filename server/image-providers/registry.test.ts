import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { configuredImageModels, imageModelsAvailable, publicConfiguredImageModels } from './registry.js'

const KEYS = [
  'DRAGONCODE_API_KEY', 'DASHSCOPE_API_KEY', 'QWEN_IMAGE_ENABLED', 'QWEN_IMAGE_API_KEY', 'QWEN_IMAGE_MODELS',
  'OPENROUTER_API_KEY', 'OPENROUTER_IMAGE_ENABLED', 'OPENROUTER_BASE_URL',
  'AI_GATEWAY_API_KEY', 'AI_GATEWAY_IMAGE_ENABLED', 'AI_GATEWAY_GPT_IMAGE_ENABLED', 'AI_GATEWAY_NANO_BANANA_3_ENABLED', 'VERCEL', 'VERCEL_OIDC_TOKEN',
  'AIGC_IMAGE_MOCK_PROVIDER', 'VERCEL_ENV', 'AIGC_RUNTIME_SCOPE',
] as const
const previous = Object.fromEntries(KEYS.map(key => [key, process.env[key]]))

beforeEach(() => {
  delete process.env.OPENROUTER_API_KEY
  delete process.env.OPENROUTER_IMAGE_ENABLED
  delete process.env.OPENROUTER_BASE_URL
  delete process.env.AI_GATEWAY_API_KEY
  delete process.env.AI_GATEWAY_IMAGE_ENABLED
  delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
  delete process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED
  delete process.env.VERCEL_OIDC_TOKEN
  delete process.env.VERCEL
  delete process.env.AIGC_IMAGE_MOCK_PROVIDER
})

afterEach(() => {
  for (const key of KEYS) {
    const value = previous[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

describe('图片模型目录', () => {
  it('验收 Mock 默认隐藏，正式环境即使误开开关也隐藏', () => {
    const base = { AIGC_RUNTIME_SCOPE: 'preview', VERCEL_ENV: 'preview' }
    const mockIds = (env: NodeJS.ProcessEnv) => configuredImageModels('text_to_image', env)
      .filter(model => model.provider === 'mock').map(model => model.id)
    expect(mockIds(base)).toEqual([])
    expect(mockIds({ ...base, AIGC_IMAGE_MOCK_PROVIDER: 'true' })).toEqual(['mock:image-stage2'])
    expect(mockIds({ ...base, AIGC_IMAGE_MOCK_PROVIDER: 'true', VERCEL_ENV: 'production' })).toEqual([])
    expect(mockIds({ ...base, AIGC_IMAGE_MOCK_PROVIDER: 'true', AIGC_RUNTIME_SCOPE: 'production' })).toEqual([])
  })

  it('千问开关关闭时，即使有百炼 Key 也只列出 GPT Image 2', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.DASHSCOPE_API_KEY = 'sk-dash'
    delete process.env.QWEN_IMAGE_ENABLED
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['dragoncode:gpt-image-2'])
    expect(JSON.stringify(models)).not.toContain('vendorCost')
    expect(JSON.stringify(models)).not.toContain('0.18')
    expect(imageModelsAvailable('text_to_image')).toBe(true)
    expect(imageModelsAvailable('image_edit')).toBe(true)
  })

  it('只有百炼 Key 且开关关闭时，文生图能力保持关闭', () => {
    delete process.env.DRAGONCODE_API_KEY
    process.env.DASHSCOPE_API_KEY = 'sk-dash'
    process.env.QWEN_IMAGE_ENABLED = 'false'
    expect(imageModelsAvailable('text_to_image')).toBe(false)
    expect(publicConfiguredImageModels('text_to_image')).toEqual([])
  })

  it('开关打开后列出三个千问模型，编辑和裂变也能选，公开字段不含供应商成本', () => {
    delete process.env.DRAGONCODE_API_KEY
    process.env.DASHSCOPE_API_KEY = 'sk-dash'
    process.env.QWEN_IMAGE_ENABLED = 'true'
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual([
      'bailian:qwen-image-3.0', 'bailian:qwen-image-3.0-pro', 'bailian:qwen-image-2.1-pro',
    ])
    expect(models.map(model => model.pricing.creditsPerImage)).toEqual([
      { '1k': 3, '2k': 3 },
      { '1k': 4, '2k': 8 },
      { '1k': 4, '2k': 4 },
    ])
    expect(models.map(model => model.ui.maxRefImages)).toEqual([3, 3, 10])
    expect(JSON.stringify(models)).not.toContain('vendorCost')
    expect(JSON.stringify(models)).not.toContain('vendorCurrency')
    expect(JSON.stringify(models)).not.toContain('vendorInputImageCost')
    expect(publicConfiguredImageModels('image_edit').map(model => model.id)).toEqual(models.map(model => model.id))
    expect(publicConfiguredImageModels('variation').map(model => model.id)).toEqual(models.map(model => model.id))
    expect(imageModelsAvailable('image_edit')).toBe(true)
    expect(configuredImageModels('text_to_image').every(model => model.provider === 'bailian')).toBe(true)
  })

  it('白名单可以只打开标准版，默认文生图模型仍是列表中的第一个 GPT', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.DASHSCOPE_API_KEY = 'sk-dash'
    process.env.QWEN_IMAGE_ENABLED = 'true'
    process.env.QWEN_IMAGE_MODELS = 'qwen-image-3.0'
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['dragoncode:gpt-image-2', 'bailian:qwen-image-3.0'])
    expect(models[0].defaultFor).toEqual(['image_edit', 'variation'])
  })

  it('没有 OpenRouter Key 或开关关闭时不列出 Nano Banana，其他模型不受影响', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.OPENROUTER_IMAGE_ENABLED = 'true'
    delete process.env.OPENROUTER_API_KEY
    expect(publicConfiguredImageModels('text_to_image').map(model => model.id)).toEqual(['dragoncode:gpt-image-2'])
    process.env.OPENROUTER_API_KEY = 'sk-openrouter'
    process.env.OPENROUTER_IMAGE_ENABLED = 'false'
    expect(publicConfiguredImageModels('text_to_image').map(model => model.id)).toEqual(['dragoncode:gpt-image-2'])
    expect(publicConfiguredImageModels('image_edit').map(model => model.id)).toEqual(['dragoncode:gpt-image-2'])
    expect(imageModelsAvailable('variation')).toBe(true)
  })

  it('开关和 Key 都就绪后列出 Nano Banana，报价为 4/6/14 且不含供应商成本', () => {
    delete process.env.DRAGONCODE_API_KEY
    process.env.OPENROUTER_API_KEY = 'sk-openrouter'
    process.env.OPENROUTER_IMAGE_ENABLED = 'true'
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['gemini-nano-banana-2.1'])
    expect(models[0].pricing.creditsPerImage).toEqual({ '1k': 4, '2k': 6, '4k': 14 })
    expect(models[0].label).toBe('Nano Banana 2.1')
    expect(JSON.stringify(models)).not.toContain('vendorCost')
    expect(JSON.stringify(models)).not.toContain('0.039359')
    expect(publicConfiguredImageModels('image_edit').map(model => model.id)).toEqual(['gemini-nano-banana-2.1'])
    expect(publicConfiguredImageModels('variation').map(model => model.id)).toEqual(['gemini-nano-banana-2.1'])
    expect(configuredImageModels('text_to_image')[0].provider).toBe('openrouter')
  })

  it('AI Gateway 开关打开后 Nano Banana 改走 Gateway，同时开着 OpenRouter 也不再打它', () => {
    delete process.env.DRAGONCODE_API_KEY
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.OPENROUTER_API_KEY = 'sk-openrouter'
    process.env.OPENROUTER_IMAGE_ENABLED = 'true'
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['gemini-nano-banana-2.1'])
    expect(models[0].pricing.creditsPerImage).toEqual({ '1k': 4, '2k': 6, '4k': 14 })
    expect(configuredImageModels('text_to_image')[0].provider).toBe('ai-gateway')
    expect(JSON.stringify(models)).not.toContain('vendorCost')
    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.VERCEL
    delete process.env.VERCEL_OIDC_TOKEN
    expect(configuredImageModels('text_to_image')[0].provider).toBe('openrouter')
  })

  it('GPT Image 开关关闭时，即使 Gateway 已配置也不列出 2.6，Nano Banana 也不受影响', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['dragoncode:gpt-image-2', 'gemini-nano-banana-2.1'])
    expect(models[0].hints?.text_to_image).toBe('支持 4K')
    expect(models[0].defaultFor).toEqual(['image_edit', 'variation'])
    expect(configuredImageModels('text_to_image').map(model => model.provider)).toEqual(['dragoncode', 'ai-gateway'])
  })

  it('GPT Image 开关和凭证就绪后列出 2.6，DragonCode 仍是默认并提示可改更快的模型', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_IMAGE_ENABLED
    delete process.env.OPENROUTER_API_KEY
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['dragoncode:gpt-image-2', 'gpt-image-2.6-flare'])
    expect(models.map(model => model.label)).toEqual(['GPT Image 2', 'GPT Image 2.6'])
    expect(models[1].label).not.toMatch(/flare/i)
    expect(models[0].defaultFor).toEqual(['image_edit', 'variation'])
    expect(models[1].defaultFor).toBeUndefined()
    expect(models[0].hints).toEqual({ text_to_image: '更快请选 2.6', image_input: '更快请选 2.6', single_image: '更快请选 2.6' })
    expect(models[1].hints?.text_to_image).toBe('生成更快')
    expect(models[1].pricing.creditsPerImage).toEqual({ '1k': 10, '2k': 18, '4k': 32 })
    expect(models[1].ui.supportsMask).toBe(false)
    expect(JSON.stringify(models)).not.toContain('vendorCost')
    expect(configuredImageModels('text_to_image').map(model => [model.id, model.provider])).toEqual([
      ['dragoncode:gpt-image-2', 'dragoncode'],
      ['gpt-image-2.6-flare', 'ai-gateway'],
    ])
    expect(publicConfiguredImageModels('image_edit').map(model => model.id)).toEqual(models.map(model => model.id))
    expect(publicConfiguredImageModels('variation').map(model => model.id)).toEqual(models.map(model => model.id))
    expect(publicConfiguredImageModels('text_to_image').some(model => model.id === 'gemini-nano-banana-2.1')).toBe(false)
  })

  it('Nano Banana 3 开关关闭时即使 2.1/2.6/OpenRouter 打开也不列出', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'true'
    process.env.OPENROUTER_API_KEY = 'sk-openrouter'
    process.env.OPENROUTER_IMAGE_ENABLED = 'true'
    delete process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED
    const ids = publicConfiguredImageModels('text_to_image').map(model => model.id)
    expect(ids).toEqual(['dragoncode:gpt-image-2', 'gpt-image-2.6-flare', 'gemini-nano-banana-2.1'])
    expect(ids).not.toContain('gemini-nano-banana-3')

    process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED = 'true'
    delete process.env.AI_GATEWAY_API_KEY
    delete process.env.VERCEL
    delete process.env.VERCEL_OIDC_TOKEN
    expect(publicConfiguredImageModels('text_to_image').map(model => model.id)).not.toContain('gemini-nano-banana-3')
  })

  it('Nano Banana 3 开关和 Gateway 凭证就绪后列出且积分 4/6/14，不影响 2.1 与默认模型', () => {
    process.env.DRAGONCODE_API_KEY = 'sk-dragon'
    process.env.AI_GATEWAY_API_KEY = 'gw-test-key'
    process.env.AI_GATEWAY_NANO_BANANA_3_ENABLED = 'true'
    delete process.env.AI_GATEWAY_IMAGE_ENABLED
    delete process.env.AI_GATEWAY_GPT_IMAGE_ENABLED
    delete process.env.OPENROUTER_API_KEY
    const models = publicConfiguredImageModels('text_to_image')
    expect(models.map(model => model.id)).toEqual(['dragoncode:gpt-image-2', 'gemini-nano-banana-3'])
    expect(models[0].defaultFor).toEqual(['image_edit', 'variation'])
    expect(models[1]).toMatchObject({
      id: 'gemini-nano-banana-3',
      provider: 'ai-gateway',
      vendor: 'google',
      label: 'Nano Banana 3',
      pricing: { unit: 'image', creditsPerImage: { '1k': 4, '2k': 6, '4k': 14 } },
    })
    expect(models[1].defaultFor).toBeUndefined()
    expect(JSON.stringify(models[1])).not.toContain('vendorCost')
    expect(publicConfiguredImageModels('image_edit').map(model => model.id)).toEqual(models.map(model => model.id))
    expect(publicConfiguredImageModels('variation').map(model => model.id)).toEqual(models.map(model => model.id))

    process.env.AI_GATEWAY_IMAGE_ENABLED = 'true'
    process.env.AI_GATEWAY_GPT_IMAGE_ENABLED = 'true'
    expect(publicConfiguredImageModels('text_to_image').map(model => model.id)).toEqual([
      'dragoncode:gpt-image-2',
      'gpt-image-2.6-flare',
      'gemini-nano-banana-2.1',
      'gemini-nano-banana-3',
    ])
  })
})
