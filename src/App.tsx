import { Suspense } from 'react'
import PostLoginLoading from '@/components/brand/PostLoginLoading'
import { lazyWithRetry } from '@/utils/lazyWithRetry'

const AuthPages = lazyWithRetry(() => import('@/cloud/AuthPages'))
const WorkbenchApp = lazyWithRetry(() => import('@/WorkbenchApp'))

const AUTH_PATHS = new Set([
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/auth/callback',
  '/reset-password',
  '/account-disabled',
])

export default function App() {
  if (AUTH_PATHS.has(window.location.pathname)) {
    return (
      <Suspense fallback={<PostLoginLoading label="" />}>
        <AuthPages />
      </Suspense>
    )
  }
  if (new URLSearchParams(window.location.search).has('code')) {
    window.location.replace('/auth/callback' + window.location.search)
    return null
  }
  return (
    <Suspense fallback={<PostLoginLoading label="" />}>
      <WorkbenchApp />
    </Suspense>
  )
}
