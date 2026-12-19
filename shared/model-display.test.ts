import { describe, expect, it } from 'vitest'
import { modelDisplayName } from './model-display'

describe('modelDisplayName', () => {
  it('只返回目录展示名，旧 Nano Banana id 也不带渠道', () => {
    expect(modelDisplayName('gemini-nano-banana-2.1')).toBe('Nano Banana 2.1')
    expect(modelDisplayName('gemini-nano-banana-3')).toBe('Nano Banana 3')
    expect(modelDisplayName('openrouter:gemini-nano-banana-2.1')).toBe('Nano Banana 2.1')
    expect(modelDisplayName('dragoncode:gpt-image-2')).toBe('GPT Image 2')
    expect(modelDisplayName('gpt-image-2.6-flare')).toBe('GPT Image 2.6')
    expect(modelDisplayName('gpt-image-2.6-flare')).not.toMatch(/flare/i)
    expect(modelDisplayName('bailian:qwen-image-3.0')).toBe('Qwen Image 3.0')
    expect(modelDisplayName('bailian:qwen-image-3.0-pro')).toBe('Qwen Image 3.0 Pro')
    expect(modelDisplayName('seedance-2-0-fast')).toBe('Seedance 2.0 fast')
    expect(modelDisplayName('happy-wan')).toBe('HappyWan')
    expect(modelDisplayName('kling-4-5-preview')).toBe('Kling 4.5 Preview')
    expect(modelDisplayName('kling-4-5-preview')).not.toMatch(/fal/i)
    expect(modelDisplayName('kling-4-0-flash-video-replication')).toBe('Kling 4.0 Flash')
    expect(modelDisplayName('kling-4-0-flash-video-replication')).not.toMatch(/fal/i)
    expect(modelDisplayName('deepseek:deepseek-flash')).toBe('DeepSeek Flash')
    expect(modelDisplayName('ai-gateway:gemini-3.8-flash')).toBe('Gemini 3.8 Flash')
    expect(modelDisplayName('fixture')).toBe('历史模型')
    expect(modelDisplayName(null)).toBe('不适用')
    expect(modelDisplayName(undefined)).toBe('不适用')
    for (const id of ['gemini-nano-banana-2.1', 'gemini-nano-banana-3', 'openrouter:gemini-nano-banana-2.1', 'dragoncode:gpt-image-2', 'bailian:qwen-image-3.0']) {
      const label = modelDisplayName(id)
      expect(label).not.toBe(id)
      expect(label).not.toMatch(/openrouter|ai-gateway|dragoncode|bailian/i)
    }
  })
})
