import { describe, expect, it } from 'vitest'
import { safeNext } from './authPaths'

describe('登录后的返回地址', () => {
  it('只接受应用内业务路由', () => {
    const origin = 'https://aigc.pixelsai.app'
    expect(safeNext('/dashboard', origin)).toBe('/dashboard')
    expect(safeNext('/dashboard?creditOrder=123', origin)).toBe('/dashboard?creditOrder=123')
    expect(safeNext('/ecommerce', origin)).toBe('/ecommerce')
    expect(safeNext('/ecommerce/project-1', origin)).toBe('/ecommerce/project-1')
    expect(safeNext('/', origin)).toBe('/dashboard')
    expect(safeNext('/?creditOrder=123', origin)).toBe('/dashboard?creditOrder=123')
    expect(safeNext('/canvas/text-to-image?project=one', origin)).toBe('/canvas/text-to-image?project=one')
    for (const target of ['https://example.com', '//example.com', '/\\example.com', '/login', '/auth/callback', '/en', '/about', '/%2F%2Fexample.com']) {
      expect(safeNext(target, origin)).toBe('/dashboard')
    }
  })

  it('帮助中心深链登录后保留', () => {
    const origin = 'https://aigc.pixelsai.app'
    expect(safeNext('/help', origin)).toBe('/help')
    expect(safeNext('/help/credits', origin)).toBe('/help/credits')
    expect(safeNext('/help/faq?from=menu', origin)).toBe('/help/faq?from=menu')
  })
})
