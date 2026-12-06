import type { Plugin } from 'vite'
import {
  renderLandingBody,
  renderLandingHead,
  renderNotFoundBody,
  renderNotFoundHead,
} from '../src/marketing/render.js'

const EXACT_APP_ROUTES = new Set([
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/account-disabled',
  '/dashboard',
  '/email',
  '/ecommerce',
  '/image-workstation',
  '/toolbox',
  '/canvas',
  '/assets',
  '/help',
])

const PREFIX_APP_ROUTES = [
  '/auth/',
  '/ecommerce/',
  '/image-workstation/',
  '/toolbox/',
  '/canvas/',
  '/help/',
]

function rewriteDevUrl(rawUrl: string): string | undefined {
  const [pathname, search = ''] = rawUrl.split('?')
  const qs = search ? `?${search}` : ''
  if (pathname === '/en' || pathname === '/en/') return `/en/index.html${qs}`
  if (pathname === '/about') return `/about.html${qs}`
  if (pathname === '/privacy') return `/privacy.html${qs}`
  if (EXACT_APP_ROUTES.has(pathname) || PREFIX_APP_ROUTES.some(prefix => pathname.startsWith(prefix))) {
    return `/app.html${qs}`
  }
  return undefined
}

export function marketingPrerenderPlugin(): Plugin {
  return {
    name: 'pixel-marketing-prerender',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (html.includes('<!-- MARKETING_HEAD:zh-CN -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:zh-CN -->', renderLandingHead('zh-CN'))
            .replace('<!-- MARKETING_BODY:zh-CN -->', renderLandingBody('zh-CN'))
        }
        if (html.includes('<!-- MARKETING_HEAD:en -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:en -->', renderLandingHead('en'))
            .replace('<!-- MARKETING_BODY:en -->', renderLandingBody('en'))
        }
        if (html.includes('<!-- MARKETING_HEAD:404 -->')) {
          return html
            .replace('<!-- MARKETING_HEAD:404 -->', renderNotFoundHead())
            .replace('<!-- MARKETING_BODY:404 -->', renderNotFoundBody())
        }
        return html
      },
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && req.method === 'GET') {
          const rewritten = rewriteDevUrl(req.url)
          if (rewritten) req.url = rewritten
        }
        next()
      })
    },
  }
}
