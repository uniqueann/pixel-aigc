import { describe, expect, it } from 'vitest'
import { applyPreferencesPatch, defaultPreferences, normalizePreferences, preferencesPatchSchema, preferencesRequestSchema, resolveStartPage } from './preferences'

describe('个性化配置边界', () => {
  it('合并不同字段时保留其他默认值和工具记忆', () => {
    let value = applyPreferencesPatch(defaultPreferences(), { image: { lastUsed: { relight: { count: 4 } } }, email: { language: 'en' } })
    value = applyPreferencesPatch(value, { image: { lastUsed: { variation: { resolution: '4k' } } }, email: { operation: 'polish' } })
    expect(value.image.lastUsed).toEqual({ relight: { count: 4 }, variation: { resolution: '4k' } })
    expect(value.email).toEqual({ language: 'en', operation: 'polish', polishStyles: ['clear'] })
    expect(value.image.counts['smart-edit']).toBe(1)
  })
  it('清除后新增参数不会恢复其他旧记忆', () => {
    const initial = applyPreferencesPatch(defaultPreferences(), { image: { lastUsed: { relight: { count: 4 }, variation: { count: 3 } } } })
    const cleared = applyPreferencesPatch(initial, { image: { lastUsed: null } })
    expect(applyPreferencesPatch(cleared, { image: { lastUsed: { relight: { count: 2 } } } }).image.lastUsed).toEqual({ relight: { count: 2 } })
  })
  it.each([
    { image: { counts: { variation: 9 } } }, { image: { resolution: '8k' } },
    { workbench: { startPage: 'https://external.test' } }, { recent: { page: '/login' } },
    { image: { lastUsed: { watermark: { logo: 'secret-image' } } } },
    { image: { lastUsed: { watermark: { colorMode: 'rainbow' } } } },
    { image: { lastUsed: { watermark: { readability: 'yes' } } } },
    { image: { lastUsed: { 'smart-edit': { prompt: '不保存的提示词' } } } },
    { image: { lastUsed: { 'aspect-ratio': { fx: 0.5 } } } }, { userId: 'other' },
    { image: { forgetCounts: ['prompt'] } },
  ])('拒绝越界及非偏好字段：%j', patch => {
    expect(preferencesPatchSchema.safeParse(patch).success).toBe(false)
  })
  it('初始化也校验补丁，不接受任意数据', () => {
    expect(preferencesRequestSchema.safeParse({ patches: [{ email: { language: 'en' } }], initializeOnly: true }).success).toBe(true)
    expect(preferencesRequestSchema.safeParse({ patches: [{ email: { apiKey: 'secret' } }], initializeOnly: true }).success).toBe(false)
  })
  it('水印颜色模式和描边可以单独记住', () => {
    expect(preferencesPatchSchema.safeParse({ image: { lastUsed: { watermark: { colorMode: 'auto', readability: true, text: 'PIXEL TEST' } } } }).success).toBe(true)
    const stored = applyPreferencesPatch(defaultPreferences(), { image: { lastUsed: { watermark: { color: '#ffffff', opacity: 70 } } } })
    expect(stored.image.lastUsed.watermark).toEqual({ color: '#ffffff', opacity: 70 })
  })
  it('可以只清掉一个工具记住的张数，并保留分辨率和其它工具', () => {
    const base = applyPreferencesPatch(defaultPreferences(), {
      image: { lastUsed: { 'smart-edit': { count: 3, resolution: '4k' }, variation: { count: 4 } } },
    })
    const before = structuredClone(base)
    const next = applyPreferencesPatch(base, { image: { counts: { 'smart-edit': 1 }, forgetCounts: ['smart-edit'] } })
    expect(base).toEqual(before)
    expect(next.image.counts['smart-edit']).toBe(1)
    expect(next.image.lastUsed['smart-edit']).toEqual({ resolution: '4k' })
    expect(next.image.lastUsed.variation).toEqual({ count: 4 })
    expect(next.image).not.toHaveProperty('forgetCounts')
    expect(applyPreferencesPatch(next, { image: { forgetCounts: ['variation'] } }).image.lastUsed.variation).toBeUndefined()
  })
  it('精修可以记住保持原尺寸，清除张数时保留该设置', () => {
    expect(preferencesPatchSchema.safeParse({ image: { lastUsed: { retouch: { keepSourceSize: true } } } }).success).toBe(true)
    expect(preferencesPatchSchema.safeParse({ image: { lastUsed: { retouch: { keepSourceSize: 'yes' } } } }).success).toBe(false)
    const stored = applyPreferencesPatch(defaultPreferences(), {
      image: { lastUsed: { retouch: { count: 2, resolution: '2k', keepSourceSize: true } } },
    })
    const next = applyPreferencesPatch(stored, { image: { counts: { retouch: 1 }, forgetCounts: ['retouch'] } })
    expect(next.image.lastUsed.retouch).toEqual({ resolution: '2k', keepSourceSize: true })
  })
  it('上次访问只恢复有效工作台页面', () => {    const value = defaultPreferences(); value.workbench.startPage = 'last'; value.recent.page = '/toolbox/aspect-ratio'
    expect(resolveStartPage(value)).toBe('/toolbox/aspect-ratio')
    value.recent.page = '/unknown'
    expect(resolveStartPage(value)).toBe('/dashboard')
  })
  it('旧偏好里的根路径首页自动迁移到 /dashboard，不触发默认值回退', () => {
    const legacy = {
      ...defaultPreferences(),
      workbench: { startPage: '/', rememberSidebar: false, assetsView: 'list' },
      recent: { page: '/', assetsView: 'list', assetsSort: 'oldest' },
    }
    const normalized = normalizePreferences(legacy)
    expect(normalized.workbench.startPage).toBe('/dashboard')
    expect(normalized.workbench.rememberSidebar).toBe(false)
    expect(normalized.recent.page).toBe('/dashboard')
    expect(normalized.recent.assetsSort).toBe('oldest')
  })
  it('旧偏好缺少排序字段时整体仍然有效，不触发默认值回退', () => {
    const legacy = defaultPreferences()
    delete legacy.recent.assetsSort
    legacy.recent.page = '/assets'
    const normalized = normalizePreferences(legacy)
    expect(normalized.recent.page).toBe('/assets')
    expect(normalized.recent.assetsSort).toBeUndefined()
  })
  it('切换展示方式不会重置已选排序', () => {
    const base = defaultPreferences()
    base.recent.assetsSort = 'oldest'
    const patch = preferencesPatchSchema.parse({ recent: { assetsView: 'list' } })
    expect(applyPreferencesPatch(base, patch).recent.assetsSort).toBe('oldest')
  })
})
