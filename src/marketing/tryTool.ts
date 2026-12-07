import { markLocalTrialUsed } from './attribution.js'
import {
  buildTryExportFilename,
  clampWatermarkOptions,
  computeAspectRatioGeometry,
  computeWatermarkStamps,
  getAspectPreset,
  validateLocalImageFile,
  type TryAspectBackground,
  type TryAspectMode,
  type TryAspectPresetKey,
  type TryExportFormat,
  type TryToolKind,
  type TryWatermarkLayout,
} from './tryCore.js'

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function initTryPlayground(): void {
  const root = document.querySelector<HTMLElement>('[data-try-root]')
  const canvas = root?.querySelector<HTMLCanvasElement>('[data-try-canvas]')
  if (!root || !canvas) return

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const isZh = (root.dataset.locale ?? document.documentElement.lang).toLowerCase().startsWith('zh')
  const toolTabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-try-tool]'))
  const panelWatermark = root.querySelector<HTMLElement>('[data-try-panel="watermark"]')
  const panelAspect = root.querySelector<HTMLElement>('[data-try-panel="aspect-ratio"]')
  const fileInput = root.querySelector<HTMLInputElement>('[data-try-file-input]')
  const dropzone = root.querySelector<HTMLElement>('[data-try-dropzone]')
  const loadSampleBtn = root.querySelector<HTMLButtonElement>('[data-try-load-sample]')
  const sampleButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-try-sample-src]'))
  const errorEl = root.querySelector<HTMLElement>('[data-try-error]')
  const canvasWrap = root.querySelector<HTMLElement>('[data-try-canvas-wrap]')
  const srcDimsEl = root.querySelector<HTMLElement>('[data-try-src-dims]')
  const outDimsEl = root.querySelector<HTMLElement>('[data-try-out-dims]')
  const statusEl = root.querySelector<HTMLElement>('[data-try-status]')

  const wmTextInput = root.querySelector<HTMLInputElement>('[data-wm-text]')
  const wmLayoutButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wm-layout]'))
  const wmOpacityInput = root.querySelector<HTMLInputElement>('[data-wm-opacity]')
  const wmOpacityVal = root.querySelector<HTMLElement>('[data-wm-opacity-val]')
  const wmAngleInput = root.querySelector<HTMLInputElement>('[data-wm-angle]')
  const wmAngleVal = root.querySelector<HTMLElement>('[data-wm-angle-val]')
  const wmSizeInput = root.querySelector<HTMLInputElement>('[data-wm-size]')
  const wmSizeVal = root.querySelector<HTMLElement>('[data-wm-size-val]')
  const wmColorSwatches = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wm-color-swatch]'))
  const wmColorInput = root.querySelector<HTMLInputElement>('[data-wm-color]')

  const arPresetButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ar-preset]'))
  const arPresetHint = root.querySelector<HTMLElement>('[data-ar-preset-hint]')
  const arModeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ar-mode]'))
  const arBgWrap = root.querySelector<HTMLElement>('[data-ar-bg-wrap]')
  const arBgButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ar-bg]'))

  const formatButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-try-format]'))
  const exportBtn = root.querySelector<HTMLButtonElement>('[data-try-export]')
  const exportFeedback = root.querySelector<HTMLElement>('[data-try-export-feedback]')

  let activeTool: TryToolKind = 'watermark'
  let wmLayout: TryWatermarkLayout = 'tile'
  let wmColor = '#ffffff'
  let arPreset: TryAspectPresetKey = '1:1'
  let arMode: TryAspectMode = 'pad'
  let arBg: TryAspectBackground = '#ffffff'
  let exportFormat: TryExportFormat = 'png'

  let loadedImage: HTMLImageElement | null = null
  let currentFileName = 'pixelsai-sample'
  let currentObjectUrl: string | null = null
  let exportCount = 0

  const showError = (msg: string | null) => {
    if (!errorEl) return
    if (!msg) {
      errorEl.hidden = true
      errorEl.textContent = ''
      return
    }
    errorEl.textContent = msg
    errorEl.hidden = false
  }

  const syncToolPanels = () => {
    for (const tab of toolTabs) {
      const selected = tab.dataset.tryTool === activeTool
      tab.classList.toggle('is-active', selected)
      tab.setAttribute('aria-selected', selected ? 'true' : 'false')
    }
    if (panelWatermark) panelWatermark.hidden = activeTool !== 'watermark'
    if (panelAspect) panelAspect.hidden = activeTool !== 'aspect-ratio'
    if (arBgWrap) arBgWrap.hidden = arMode !== 'pad'
    if (canvasWrap) {
      const showChecker = activeTool === 'aspect-ratio' && arMode === 'pad' && arBg === 'transparent'
      canvasWrap.classList.toggle('is-checkerboard', showChecker)
    }
  }

  const renderCanvas = () => {
    syncToolPanels()
    if (!loadedImage || loadedImage.naturalWidth <= 0 || loadedImage.naturalHeight <= 0) return

    const srcW = loadedImage.naturalWidth
    const srcH = loadedImage.naturalHeight
    if (srcDimsEl) {
      srcDimsEl.textContent = isZh ? `输入尺寸：${srcW} × ${srcH}` : `Source: ${srcW} × ${srcH}`
    }

    if (activeTool === 'watermark') {
      // Cap ultra-high dimensions lightly in local preview/export so memory stays responsive
      const scale = Math.max(srcW, srcH) > 2400 ? 2400 / Math.max(srcW, srcH) : 1
      const outW = Math.max(1, Math.round(srcW * scale))
      const outH = Math.max(1, Math.round(srcH * scale))
      canvas.width = outW
      canvas.height = outH
      ctx.clearRect(0, 0, outW, outH)
      ctx.drawImage(loadedImage, 0, 0, outW, outH)

      const wmOpts = clampWatermarkOptions({
        text: wmTextInput?.value ?? '',
        layout: wmLayout,
        opacity: Number(wmOpacityInput?.value ?? 32) / 100,
        angle: Number(wmAngleInput?.value ?? -28),
        fontSize: Number(wmSizeInput?.value ?? 30),
        color: wmColor,
      })

      if (wmOpacityVal) wmOpacityVal.textContent = `${Math.round(wmOpts.opacity * 100)}%`
      if (wmAngleVal) wmAngleVal.textContent = `${wmOpts.angle}°`
      if (wmSizeVal) wmSizeVal.textContent = `${wmOpts.fontSize} px`

      const scaledFont = Math.max(14, Math.round(wmOpts.fontSize * (outW / 800)))
      const rad = (wmOpts.angle * Math.PI) / 180

      ctx.save()
      ctx.font = `600 ${scaledFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif`
      ctx.fillStyle = hexToRgba(wmOpts.color, wmOpts.opacity)
      const measuredWidth = typeof ctx.measureText === 'function' ? ctx.measureText(wmOpts.text).width : undefined
      const stamps = computeWatermarkStamps(
        outW,
        outH,
        wmOpts.layout,
        scaledFont,
        wmOpts.text.length,
        wmOpts.angle,
        measuredWidth,
      )
      for (const stamp of stamps) {
        ctx.save()
        ctx.translate(stamp.x, stamp.y)
        ctx.rotate(rad)
        ctx.textAlign = stamp.textAlign
        ctx.textBaseline = stamp.textBaseline
        ctx.fillText(wmOpts.text, 0, 0)
        ctx.restore()
      }
      ctx.restore()

      if (outDimsEl) {
        outDimsEl.textContent = isZh ? `输出尺寸：${outW} × ${outH}` : `Output: ${outW} × ${outH}`
      }
    } else {
      const geo = computeAspectRatioGeometry(srcW, srcH, arPreset, arMode)
      canvas.width = geo.targetW
      canvas.height = geo.targetH
      ctx.clearRect(0, 0, geo.targetW, geo.targetH)

      if (arMode === 'pad' && arBg !== 'transparent') {
        ctx.fillStyle = arBg
        ctx.fillRect(0, 0, geo.targetW, geo.targetH)
      }
      ctx.drawImage(
        loadedImage,
        geo.sx,
        geo.sy,
        geo.sw,
        geo.sh,
        geo.dx,
        geo.dy,
        geo.dw,
        geo.dh,
      )

      if (outDimsEl) {
        outDimsEl.textContent = isZh ? `输出尺寸：${geo.targetW} × ${geo.targetH}` : `Output: ${geo.targetW} × ${geo.targetH}`
      }
    }

    root.dataset.tryState = 'ready'
    if (statusEl) {
      statusEl.textContent = isZh ? '已就绪 · 本机 Canvas 2D 零上传' : 'Ready · Local Canvas 2D (0 Uploads)'
    }
    markLocalTrialUsed()
  }

  const loadImageUrl = (url: string, labelName: string, isObjectUrl: boolean) => {
    showError(null)
    const img = new Image()
    img.onload = () => {
      if (currentObjectUrl && currentObjectUrl !== url) {
        URL.revokeObjectURL(currentObjectUrl)
      }
      currentObjectUrl = isObjectUrl ? url : null
      loadedImage = img
      currentFileName = labelName
      renderCanvas()
    }
    img.onerror = () => {
      if (isObjectUrl) URL.revokeObjectURL(url)
      showError(isZh ? '图片加载失败，请换一张 JPG / PNG / WebP 图片重试。' : 'Failed to decode image. Try another JPG, PNG, or WebP file.')
    }
    img.src = url
  }

  const handleLocalFile = (file: File) => {
    const check = validateLocalImageFile(file)
    if (!check.ok) {
      showError(
        check.reason === 'type'
          ? (isZh ? '仅支持 JPG、PNG 或 WebP 格式的本地图片。' : 'Only JPG, PNG, and WebP images are supported.')
          : (isZh ? '单张本地图片需不超过 20 MB，请压缩后再试。' : 'Image must be 20 MB or smaller.'),
      )
      return
    }
    for (const btn of sampleButtons) {
      btn.classList.remove('is-selected')
      btn.setAttribute('aria-pressed', 'false')
    }
    const objUrl = URL.createObjectURL(file)
    loadImageUrl(objUrl, file.name, true)
  }

  const selectSampleButton = (src: string, name: string) => {
    for (const btn of sampleButtons) {
      const selected = btn.dataset.trySampleSrc === src
      btn.classList.toggle('is-selected', selected)
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false')
    }
    loadImageUrl(src, name, false)
  }

  for (const tab of toolTabs) {
    tab.addEventListener('click', () => {
      const tool = tab.dataset.tryTool
      if (tool !== 'watermark' && tool !== 'aspect-ratio') return
      activeTool = tool
      renderCanvas()
    })
  }

  fileInput?.addEventListener('change', () => {
    const file = fileInput.files?.[0]
    if (file) handleLocalFile(file)
  })

  if (dropzone) {
    dropzone.addEventListener('dragover', (event: DragEvent) => {
      event.preventDefault()
    })
    dropzone.addEventListener('drop', (event: DragEvent) => {
      event.preventDefault()
      const file = event.dataTransfer?.files?.[0]
      if (file) handleLocalFile(file)
    })
  }

  loadSampleBtn?.addEventListener('click', () => {
    const src = loadSampleBtn.dataset.sampleSrc ?? '/brand/showcase/studio-after.webp'
    const name = loadSampleBtn.dataset.sampleName ?? 'pixelsai-sample'
    selectSampleButton(src, name)
  })

  for (const btn of sampleButtons) {
    btn.addEventListener('click', () => {
      const src = btn.dataset.trySampleSrc
      if (!src) return
      selectSampleButton(src, btn.dataset.trySampleName ?? 'pixelsai-sample')
    })
  }

  wmTextInput?.addEventListener('input', renderCanvas)
  wmOpacityInput?.addEventListener('input', renderCanvas)
  wmAngleInput?.addEventListener('input', renderCanvas)
  wmSizeInput?.addEventListener('input', renderCanvas)

  for (const btn of wmLayoutButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.wmLayout
      if (next !== 'tile' && next !== 'center' && next !== 'bottom-right') return
      wmLayout = next
      for (const other of wmLayoutButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      renderCanvas()
    })
  }

  const updateWmColor = (hex: string) => {
    wmColor = hex
    if (wmColorInput) wmColorInput.value = hex
    for (const swatch of wmColorSwatches) {
      const selected = swatch.dataset.wmColorSwatch?.toLowerCase() === hex.toLowerCase()
      swatch.classList.toggle('is-selected', selected)
    }
    renderCanvas()
  }

  for (const swatch of wmColorSwatches) {
    swatch.addEventListener('click', () => {
      if (swatch.dataset.wmColorSwatch) updateWmColor(swatch.dataset.wmColorSwatch)
    })
  }
  wmColorInput?.addEventListener('input', () => updateWmColor(wmColorInput.value))

  for (const btn of arPresetButtons) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.arPreset as TryAspectPresetKey | undefined
      if (!key) return
      arPreset = key
      for (const other of arPresetButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      const preset = getAspectPreset(key)
      if (arPresetHint) arPresetHint.textContent = isZh ? preset.hintZh : preset.hintEn
      renderCanvas()
    })
  }

  for (const btn of arModeButtons) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.arMode
      if (mode !== 'pad' && mode !== 'crop') return
      arMode = mode
      for (const other of arModeButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      renderCanvas()
    })
  }

  for (const btn of arBgButtons) {
    btn.addEventListener('click', () => {
      const bg = btn.dataset.arBg
      if (bg !== '#ffffff' && bg !== 'transparent' && bg !== '#f1f5f9') return
      arBg = bg
      for (const other of arBgButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      renderCanvas()
    })
  }

  for (const btn of formatButtons) {
    btn.addEventListener('click', () => {
      const fmt = btn.dataset.tryFormat
      if (fmt !== 'png' && fmt !== 'webp') return
      exportFormat = fmt
      for (const other of formatButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
    })
  }

  const triggerDownload = (href: string, filename: string) => {
    const a = document.createElement('a')
    a.href = href
    a.download = filename
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    exportCount += 1
    root.dataset.tryExports = String(exportCount)
    markLocalTrialUsed()
    if (exportFeedback) {
      exportFeedback.textContent = isZh
        ? `已本机免费导出：${filename}（0 积分 · 未上传服务器）`
        : `Downloaded locally: ${filename} (0 credits · 0 uploads)`
    }
  }

  exportBtn?.addEventListener('click', () => {
    if (!loadedImage) {
      showError(isZh ? '请先选择本地图片或载入示例商品图。' : 'Please load a local image or sample photo first.')
      return
    }
    const mimeType = exportFormat === 'webp' ? 'image/webp' : 'image/png'
    const filename = buildTryExportFilename(currentFileName, activeTool, exportFormat, arPreset)
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) {
          const objUrl = URL.createObjectURL(blob)
          triggerDownload(objUrl, filename)
          window.setTimeout(() => URL.revokeObjectURL(objUrl), 2000)
          return
        }
        triggerDownload(canvas.toDataURL(mimeType, 0.92), filename)
      }, mimeType, 0.92)
    } else {
      triggerDownload(canvas.toDataURL(mimeType, 0.92), filename)
    }
  })

  // Load initial built-in product sample immediately so Canvas preview works out of the box
  selectSampleButton('/brand/showcase/studio-after.webp', isZh ? '棚拍精华瓶示例' : 'Studio Bottle Sample')
}

initTryPlayground()
