export const TRY_MAX_FILE_BYTES = 20 * 1024 * 1024 // 20 MB
export const TRY_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export type TryToolKind = 'watermark' | 'aspect-ratio'
export type TryWatermarkLayout = 'tile' | 'center' | 'bottom-right'
export type TryAspectPresetKey = '1:1' | '4:5' | '3:4' | '16:9' | '9:16'
export type TryAspectMode = 'pad' | 'crop'
export type TryAspectBackground = '#ffffff' | 'transparent' | '#f1f5f9'
export type TryExportFormat = 'png' | 'webp'

export interface TryAspectPreset {
  key: TryAspectPresetKey
  width: number
  height: number
  labelZh: string
  labelEn: string
  hintZh: string
  hintEn: string
}

export const TRY_ASPECT_PRESETS: readonly TryAspectPreset[] = [
  {
    key: '1:1',
    width: 1200,
    height: 1200,
    labelZh: '1:1 方图',
    labelEn: '1:1 Square',
    hintZh: 'Amazon / Temu / Shopee 主图 (1200×1200)',
    hintEn: 'Amazon / Temu / Shopee Main (1200×1200)',
  },
  {
    key: '4:5',
    width: 1080,
    height: 1350,
    labelZh: '4:5 竖版',
    labelEn: '4:5 Portrait',
    hintZh: 'Instagram / 电商竖版信息流 (1080×1350)',
    hintEn: 'Instagram / Feed Portrait (1080×1350)',
  },
  {
    key: '3:4',
    width: 1080,
    height: 1440,
    labelZh: '3:4 详情图',
    labelEn: '3:4 Listing',
    hintZh: '抖音商品图 / 小红书详情 (1080×1440)',
    hintEn: 'TikTok / Listing Vertical (1080×1440)',
  },
  {
    key: '16:9',
    width: 1600,
    height: 900,
    labelZh: '16:9 横幅',
    labelEn: '16:9 Banner',
    hintZh: '店铺横幅 / 视频封面 (1600×900)',
    hintEn: 'Storefront Banner / Cover (1600×900)',
  },
  {
    key: '9:16',
    width: 1080,
    height: 1920,
    labelZh: '9:16 全屏',
    labelEn: '9:16 Story',
    hintZh: '短视频封面 / 快拍竖屏 (1080×1920)',
    hintEn: 'Short Video / Story Cover (1080×1920)',
  },
] as const

export interface TrySampleImage {
  id: string
  src: string
  labelZh: string
  labelEn: string
}

export const TRY_SAMPLE_IMAGES: readonly TrySampleImage[] = [
  {
    id: 'studio-bottle',
    src: '/brand/showcase/studio-after.webp',
    labelZh: '棚拍精华瓶示例',
    labelEn: 'Studio Bottle Sample',
  },
  {
    id: 'white-main',
    src: '/brand/showcase/suite-main.webp',
    labelZh: '白底主图示例',
    labelEn: 'White Main Sample',
  },
  {
    id: 'lifestyle-scene',
    src: '/brand/showcase/suite-scene.webp',
    labelZh: '家居场景图示例',
    labelEn: 'Lifestyle Scene Sample',
  },
] as const

export interface WatermarkOptions {
  text: string
  layout: TryWatermarkLayout
  opacity: number
  angle: number
  fontSize: number
  color: string
}

export interface WatermarkStamp {
  x: number
  y: number
  textAlign: 'center' | 'right'
  textBaseline: 'middle' | 'bottom'
}

export interface AspectRatioDrawGeometry {
  targetW: number
  targetH: number
  sx: number
  sy: number
  sw: number
  sh: number
  dx: number
  dy: number
  dw: number
  dh: number
}

export function validateLocalImageFile(file: { type: string; size: number }): { ok: true } | { ok: false; reason: 'type' | 'size' } {
  if (!(TRY_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase())) {
    return { ok: false, reason: 'type' }
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > TRY_MAX_FILE_BYTES) {
    return { ok: false, reason: 'size' }
  }
  return { ok: true }
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

export function clampWatermarkOptions(opts: Partial<WatermarkOptions>): WatermarkOptions {
  const rawText = typeof opts.text === 'string' ? opts.text.trim() : ''
  const layout: TryWatermarkLayout = opts.layout === 'center' || opts.layout === 'bottom-right'
    ? opts.layout
    : 'tile'
  const rawColor = typeof opts.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(opts.color.trim())
    ? opts.color.trim()
    : '#ffffff'

  return {
    text: (rawText || 'PixelsAI Sample').slice(0, 60),
    layout,
    opacity: clampNumber(opts.opacity ?? 0.32, 0.05, 1),
    angle: clampNumber(opts.angle ?? -28, -90, 90),
    fontSize: Math.round(clampNumber(opts.fontSize ?? 30, 12, 96)),
    color: rawColor,
  }
}

export function computeWatermarkStamps(
  width: number,
  height: number,
  layout: TryWatermarkLayout,
  fontSize: number,
  textLength = 12,
  angleDeg = 0,
  measuredTextWidth?: number,
): WatermarkStamp[] {
  const safeW = Math.max(1, Math.round(width))
  const safeH = Math.max(1, Math.round(height))
  if (layout === 'center') {
    return [{ x: Math.round(safeW / 2), y: Math.round(safeH / 2), textAlign: 'center', textBaseline: 'middle' }]
  }
  if (layout === 'bottom-right') {
    const margin = Math.max(16, Math.round(Math.min(safeW, safeH) * 0.04))
    const textW = Math.max(fontSize, measuredTextWidth ?? fontSize * Math.max(2, textLength * 0.65))
    const textH = fontSize * 1.25
    const rad = (angleDeg * Math.PI) / 180
    const cos = Math.abs(Math.cos(rad))
    const sin = Math.abs(Math.sin(rad))
    const halfW = (textW * cos + textH * sin) / 2
    const halfH = (textW * sin + textH * cos) / 2
    const x = halfW * 2 >= safeW - margin * 2
      ? Math.round(safeW / 2)
      : Math.round(safeW - margin - halfW)
    const y = halfH * 2 >= safeH - margin * 2
      ? Math.round(safeH / 2)
      : Math.round(safeH - margin - halfH)
    return [{ x, y, textAlign: 'center', textBaseline: 'middle' }]
  }

  // Tile across expanded grid around canvas center so rotated stamps fill corners cleanly
  const stepX = Math.max(fontSize * Math.max(4, Math.min(11, textLength * 0.72)) + 44, Math.round(safeW / 3.4))
  const stepY = Math.max(fontSize * 3.6, Math.round(safeH / 3.4))
  const stamps: WatermarkStamp[] = []
  const startX = -Math.round(safeW * 0.25)
  const endX = Math.round(safeW * 1.25)
  const startY = -Math.round(safeH * 0.25)
  const endY = Math.round(safeH * 1.25)

  let row = 0
  for (let y = startY; y <= endY; y += stepY) {
    const xOffset = row % 2 === 1 ? Math.round(stepX * 0.5) : 0
    for (let x = startX + xOffset; x <= endX; x += stepX) {
      stamps.push({
        x: Math.round(x),
        y: Math.round(y),
        textAlign: 'center',
        textBaseline: 'middle',
      })
    }
    row += 1
  }
  return stamps
}

export function getAspectPreset(key: string): TryAspectPreset {
  return TRY_ASPECT_PRESETS.find(p => p.key === key) ?? TRY_ASPECT_PRESETS[0]
}

export function computeAspectRatioGeometry(
  srcW: number,
  srcH: number,
  presetKey: TryAspectPresetKey,
  mode: TryAspectMode,
): AspectRatioDrawGeometry {
  const preset = getAspectPreset(presetKey)
  const targetW = preset.width
  const targetH = preset.height
  const safeSrcW = Math.max(1, srcW)
  const safeSrcH = Math.max(1, srcH)

  if (mode === 'crop') {
    const targetRatio = targetW / targetH
    const srcRatio = safeSrcW / safeSrcH
    let sx = 0
    let sy = 0
    let sw = safeSrcW
    let sh = safeSrcH

    if (srcRatio > targetRatio) {
      sw = Math.round(safeSrcH * targetRatio)
      sx = Math.round((safeSrcW - sw) / 2)
    } else if (srcRatio < targetRatio) {
      sh = Math.round(safeSrcW / targetRatio)
      sy = Math.round((safeSrcH - sh) / 2)
    }
    return {
      targetW,
      targetH,
      sx,
      sy,
      sw: Math.max(1, sw),
      sh: Math.max(1, sh),
      dx: 0,
      dy: 0,
      dw: targetW,
      dh: targetH,
    }
  }

  // Pad (contain) mode: center full source inside target canvas
  const scale = Math.min(targetW / safeSrcW, targetH / safeSrcH)
  const dw = Math.max(1, Math.round(safeSrcW * scale))
  const dh = Math.max(1, Math.round(safeSrcH * scale))
  const dx = Math.round((targetW - dw) / 2)
  const dy = Math.round((targetH - dh) / 2)

  return {
    targetW,
    targetH,
    sx: 0,
    sy: 0,
    sw: safeSrcW,
    sh: safeSrcH,
    dx,
    dy,
    dw,
    dh,
  }
}

export function buildTryExportFilename(
  rawName: string,
  tool: TryToolKind,
  format: TryExportFormat,
  presetKey?: TryAspectPresetKey,
): string {
  const cleanBase = rawName
    .replace(/\.[^/.]+$/, '')
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'pixelsai-sample'
  const suffix = tool === 'watermark'
    ? 'watermarked'
    : `ratio-${(presetKey ?? '1:1').replace(':', 'x')}`
  return `${cleanBase}-${suffix}.${format}`
}
