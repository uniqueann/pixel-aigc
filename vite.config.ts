import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { marketingPrerenderPlugin } from './scripts/vite-marketing-prerender'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [react(), marketingPrerenderPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        landing: resolve(rootDir, 'index.html'),
        landingEn: resolve(rootDir, 'en/index.html'),
        pricing: resolve(rootDir, 'pricing/index.html'),
        pricingEn: resolve(rootDir, 'en/pricing/index.html'),
        tryZh: resolve(rootDir, 'try/index.html'),
        tryEn: resolve(rootDir, 'en/try/index.html'),
        notFound: resolve(rootDir, '404.html'),
        localExport: resolve(rootDir, 'local-export.html'),
        app: resolve(rootDir, 'app.html'),
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/fabric/')) return 'vendor-fabric'
          if (id.includes('/papaparse/')) return 'vendor-papaparse'
          if (id.includes('/@supabase/')) return 'vendor-supabase'
          if (
            id.includes('/antd/')
            || id.includes('/@ant-design/')
            || id.includes('/rc-')
            || id.includes('/@rc-component/')
          ) {
            return 'vendor-antd'
          }
          if (
            id.includes('/react/')
            || id.includes('/react-dom/')
            || id.includes('/react-router')
            || id.includes('/scheduler/')
          ) {
            return 'vendor-react'
          }
        },
      },
    },
  },
  test: {
    setupFiles: ['./src/test/setup.ts'],
  },
  server: {
    port: 5173,
    proxy: {
      // 后端 API 网关地址，本地开发时代理跨域请求
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
