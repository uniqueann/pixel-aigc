// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetAuthCallbackForTests } from './authCallback'
import AuthPages from './AuthPages'

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  resend: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  signInWithOAuth: vi.fn(),
}))

vi.mock('@/cloud/client', () => ({
  authEnabled: true,
  cloudConfigurationError: undefined,
  supabase: { auth },
}))

const replace = vi.fn()
const locationDescriptor = Object.getOwnPropertyDescriptor(window, 'location')

function visit(path: string) {
  const url = new URL(path, 'http://localhost:3000')
  Object.defineProperty(window, 'location', {
    configurable: true,
    enumerable: true,
    value: {
      pathname: url.pathname,
      search: url.search,
      hash: '',
      origin: url.origin,
      href: url.href,
      replace,
      assign: vi.fn(),
    },
  })
}

function signedIn(id: string) {
  return { data: { user: { id }, session: { access_token: 'token' } }, error: null }
}

describe('账号页邮箱链接', () => {
  beforeEach(() => {
    sessionStorage.clear()
    resetAuthCallbackForTests()
    replace.mockReset()
    auth.verifyOtp.mockReset()
    auth.exchangeCodeForSession.mockReset()
    auth.resend.mockReset()
    auth.resetPasswordForEmail.mockReset()
    auth.signInWithPassword.mockReset()
    auth.signOut.mockReset()
  })

  afterEach(() => {
    cleanup()
    if (locationDescriptor) Object.defineProperty(window, 'location', locationDescriptor)
    vi.restoreAllMocks()
  })

  it('没有 code 或 token_hash 时直接提示链接无效', () => {
    visit('/auth/callback')
    render(<AuthPages />)
    expect(screen.getByText('登录链接无效或已过期，请重新申请')).toBeTruthy()
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('只有 token_hash 时不提前判无效，并只验证一次', async () => {
    auth.verifyOtp.mockResolvedValue(signedIn('user-1'))
    visit('/auth/callback?token_hash=pkce_abc&type=email')
    render(<AuthPages />)
    expect(screen.queryByText('登录链接无效或已过期，请重新申请')).toBeNull()
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'))
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1)
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: 'email', token_hash: 'pkce_abc' })
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('signup 进入注册前保存的站内地址', async () => {
    auth.verifyOtp.mockResolvedValue(signedIn('user-1'))
    sessionStorage.setItem('pixel-aigc-next', '/canvas/text-to-image?project=one')
    visit('/auth/callback?token_hash=pkce_abc&type=signup')
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/canvas/text-to-image?project=one'))
    expect(sessionStorage.getItem('pixel-aigc-recovery')).toBeNull()
  })

  it('站外 next 回落到首页', async () => {
    auth.verifyOtp.mockResolvedValue(signedIn('user-1'))
    sessionStorage.setItem('pixel-aigc-next', 'https://evil.example/phish')
    visit('/auth/callback?token_hash=pkce_abc&type=email')
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'))
  })

  it('recovery 写入恢复标记并进入设置新密码', async () => {
    auth.verifyOtp.mockResolvedValue(signedIn('user-1'))
    sessionStorage.setItem('pixel-aigc-next', '/help')
    visit('/auth/callback?next=/reset-password&token_hash=pkce_abc&type=recovery')
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/reset-password'))
    expect(sessionStorage.getItem('pixel-aigc-recovery')).toBe('user-1')
    expect(replace).not.toHaveBeenCalledWith('/help')
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('未知 type 不调用 verifyOtp', async () => {
    visit('/auth/callback?token_hash=pkce_abc&type=sms')
    render(<AuthPages />)
    expect(await screen.findByText('登录链接无效或已过期，请重新申请')).toBeTruthy()
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('verifyOtp 失败时停在回调页', async () => {
    auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: Object.assign(new Error('Token has expired or is invalid'), { code: 'otp_expired' }),
    })
    visit('/auth/callback?token_hash=pkce_abc&type=email')
    render(<AuthPages />)
    expect(await screen.findByText('验证链接已过期，请重新申请。')).toBeTruthy()
    expect(replace).not.toHaveBeenCalled()
  })

  it('带 error 的链接不验证', () => {
    visit('/auth/callback?error=access_denied&error_description=授权被拒绝&token_hash=pkce_abc&type=email&code=abc')
    render(<AuthPages />)
    expect(screen.getByText('授权被拒绝')).toBeTruthy()
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('code 分支仍按 next 区分恢复和登录，且优先于 token_hash', async () => {
    auth.exchangeCodeForSession.mockResolvedValue(signedIn('user-2'))
    sessionStorage.setItem('pixel-aigc-next', '/help/credits')
    visit('/auth/callback?code=oauth-code&token_hash=pkce_abc&type=email')
    render(<AuthPages />)
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/help/credits'))
    expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1)
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('oauth-code')
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('pixel-aigc-recovery')).toBeNull()

    cleanup()
    resetAuthCallbackForTests()
    replace.mockClear()
    visit('/auth/callback?code=recovery-code&next=/reset-password')
    render(<AuthPages />)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/reset-password'))
    expect(sessionStorage.getItem('pixel-aigc-recovery')).toBe('user-2')
    expect(auth.verifyOtp).not.toHaveBeenCalled()
  })

  it('验证邮箱页和重发提示不再指向 ContentUp', async () => {
    auth.resend.mockResolvedValue({ error: null })
    visit('/verify-email')
    render(<AuthPages />)
    expect(screen.getByText('注册邮件已发送，如需重发请输入邮箱。')).toBeTruthy()
    expect(document.body.textContent).not.toContain('ContentUp')
    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'user@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: '重发验证邮件' }))
    expect(await screen.findByText('验证邮件已发送，请查收邮件完成验证。')).toBeTruthy()
    expect(document.body.textContent).not.toContain('ContentUp')
    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'user@example.com',
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
  })

  it('找回密码提示不再要求同一浏览器，恢复地址保持不变', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null })
    visit('/forgot-password')
    render(<AuthPages />)
    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'user@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: '发送重置邮件' }))
    expect(await screen.findByText('重置密码链接已发送至您的邮箱，请查收。')).toBeTruthy()
    expect(document.body.textContent).not.toContain('发起请求的浏览器')
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('user@example.com', {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    })
  })

  it('登录失败展示中文错误文案，不暴露 Supabase 英文原文', async () => {
    auth.signInWithPassword.mockResolvedValue({
      error: Object.assign(new Error('Invalid login credentials'), { code: 'invalid_credentials' }),
    })
    visit('/login')
    render(<AuthPages />)
    const emailInput = screen.getByLabelText('邮箱')
    const passwordInput = screen.getByLabelText('密码')
    fireEvent.change(emailInput, { target: { value: 'user@example.com' } })
    fireEvent.change(passwordInput, { target: { value: 'wrongpass' } })
    fireEvent.click(screen.getByRole('button', { name: /^登\s*录$/ }))
    expect(await screen.findByText('邮箱或密码不正确，请检查后重试，或使用“忘记密码”。')).toBeTruthy()
    expect(document.body.textContent).not.toContain('Invalid login credentials')
    expect(emailInput.getAttribute('aria-invalid')).toBe('true')
    expect(passwordInput.getAttribute('aria-invalid')).toBe('true')
    expect(emailInput.getAttribute('aria-describedby')).toContain('auth-form-error')
    expect(passwordInput.getAttribute('aria-describedby')).toContain('auth-form-error')
    await waitFor(() => expect(document.activeElement).toBe(emailInput))
  })

  it('邮箱格式错误显示在字段下方并聚焦该字段', async () => {
    visit('/login')
    render(<AuthPages />)
    const emailInput = screen.getByLabelText('邮箱')
    fireEvent.change(emailInput, { target: { value: 'abc' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'wrongpass' } })
    fireEvent.click(screen.getByRole('button', { name: /^登\s*录$/ }))
    expect(await screen.findByText('请输入有效的邮箱地址')).toBeTruthy()
    expect(emailInput.getAttribute('aria-invalid')).toBe('true')
    expect(emailInput.getAttribute('aria-describedby')).toBe('auth-email-error')
    expect(auth.signInWithPassword).not.toHaveBeenCalled()
    await waitFor(() => expect(document.activeElement).toBe(emailInput))
  })

  it('两次密码不一致显示在确认密码下方并聚焦该字段', async () => {
    visit('/register')
    render(<AuthPages />)
    fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'user@example.com' } })
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'password1' } })
    const confirmInput = screen.getByLabelText('确认密码')
    fireEvent.change(confirmInput, { target: { value: 'password2' } })
    fireEvent.click(screen.getByRole('button', { name: /^注\s*册$/ }))
    expect(await screen.findByText('两次输入的密码不一致')).toBeTruthy()
    expect(confirmInput.getAttribute('aria-invalid')).toBe('true')
    expect(confirmInput.getAttribute('aria-describedby')).toBe('auth-confirm-error')
    expect(auth.signUp).not.toHaveBeenCalled()
    await waitFor(() => expect(document.activeElement).toBe(confirmInput))
  })

  it('账号停用页复用认证页模板', async () => {
    auth.signOut.mockResolvedValue({ error: null })
    visit('/account-disabled')
    render(<AuthPages />)
    expect(screen.getByRole('img', { name: 'Pixel AIGC' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: '账号已停用' })).toBeTruthy()
    expect(screen.getByText('当前账号暂时无法使用 Pixel AIGC，请联系管理员。')).toBeTruthy()
    expect(screen.getByRole('link', { name: '产品介绍' })).toBeTruthy()
    expect(screen.getByRole('link', { name: '隐私政策' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '退出并切换账号' }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'))
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('密码可见性按钮可切换且不会提交表单', () => {
    visit('/login')
    render(<AuthPages />)
    const password = screen.getByLabelText('密码') as HTMLInputElement
    expect(password.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: '显示密码' }))
    expect(password.type).toBe('text')
    fireEvent.click(screen.getByRole('button', { name: '隐藏密码' }))
    expect(password.type).toBe('password')
    expect(auth.signInWithPassword).not.toHaveBeenCalled()
  })
})
