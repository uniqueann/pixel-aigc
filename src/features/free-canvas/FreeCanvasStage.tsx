import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AudioMutedOutlined,
  BranchesOutlined,
  CaretRightOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  ExpandOutlined,
  AppstoreOutlined,
  LoadingOutlined,
  MinusOutlined,
  PauseOutlined,
  PictureOutlined,
  PlusOutlined,
  RedoOutlined,
  SoundOutlined,
  UndoOutlined,
  UnorderedListOutlined,
  VideoCameraAddOutlined,
  VideoCameraOutlined,
  WarningFilled,
} from '@ant-design/icons'
import { Button, Dropdown, Tooltip } from 'antd'
import { ActiveSelection, Canvas, Circle, FabricImage, FabricText, Group, Line, Point, Rect, Shadow, Triangle, util, type FabricObject } from 'fabric'
import type { Asset, EditorNode, GenerationJob, GenerationNode, ImageNode, NodeId, VideoNode, ViewportState } from '@/editor/types'
import { i18n } from '@/i18n'
import type { TaskStatus } from '@/types'
import {
  calculateFitViewport,
  calculateNodeBounds,
  calculateRevealViewport,
  clampZoom,
  FIT_PADDING,
  MIN_NODE_SIZE,
  normalizeNodeTransform,
  unionBounds,
} from './geometry'
import { sortedByZIndex, type ZOrderAction } from './zOrder'
import type { FreeCanvasStageHandle, FreeCanvasStageProps, NodeTransform } from './types'
import { capabilityAvailabilityLabel } from '@/components/capabilityAvailability'
import { readCanvasPalette, useCanvasPalette, type CanvasPalette } from './canvasTheme'
import { buildLayerItems, type LayerKind } from './layers'
import { cycleDown, stackAtPoint } from './stacking'
import { computeAlignmentGuides } from './alignment'
import { placeholderDetail } from './generation/placeholderCopy'
import { distance as pointerDistance, midpoint, pinchViewport, type TouchPoint } from './gestures'
import { resolveLineage } from './lineage'

const PLACEHOLDER_LABEL = '#f5f5f4'
const PLACEHOLDER_DETAIL = '#aeb7b4'
const PLACEHOLDER_FILL = '#292f30'
const PLACEHOLDER_STROKE = '#6b7b78'
const PLACEHOLDER_ACTIVE_FILL = '#173b35'
const PLACEHOLDER_ACTIVE_STROKE = '#21cfa0'
const PLACEHOLDER_FAILED_FILL = '#3b2729'
const PLACEHOLDER_FAILED_STROKE = '#ff7875'
const ARTBOARD_BLUR = 18
/** 参考线的触发距离（屏幕像素），换算到画板坐标时要除以缩放。 */
const ALIGN_THRESHOLD_PX = 4

/** 屏幕坐标 → 画板坐标。 */
function clientPointToCanvas(canvas: Canvas | null, clientX: number, clientY: number) {
  if (!canvas) return { x: 0, y: 0 }
  const rect = canvas.upperCanvasEl.getBoundingClientRect()
  const transform = canvas.viewportTransform
  const zoom = canvas.getZoom()
  return {
    x: (clientX - rect.left - transform[4]) / zoom,
    y: (clientY - rect.top - transform[5]) / zoom,
  }
}

/** 窄屏上留 64px 内边距会把画板压得太小，按容器宽度收一档。 */
function fitPaddingFor(width: number) {
  return width <= 720 ? 24 : FIT_PADDING
}

/** canvas 的 fillStyle 不理解 color-mix，只能把十六进制转成 rgba。 */
function withAlpha(color: string, alpha: number) {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim())
  if (!match) return color
  const value = Number.parseInt(match[1], 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

interface PendingMedia {
  assetUrl: string
  controller: AbortController
}

interface StageCallbacks {
  onSelectNodes: FreeCanvasStageProps['onSelectNodes']
  onTransformNodes: FreeCanvasStageProps['onTransformNodes']
  onViewportChange: FreeCanvasStageProps['onViewportChange']
  onAssetLoadError: FreeCanvasStageProps['onAssetLoadError']
}

function isEditableTarget(target: EventTarget | null) {
  return target instanceof HTMLElement
    && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
}

const LAYER_ICONS: Record<LayerKind, ReactNode> = {
  image: <PictureOutlined />,
  video: <VideoCameraOutlined />,
  generation: <LoadingOutlined />,
}

const GENERATION_LABEL_KEYS = {
  failed: 'canvas:stage.nodeList.placeholderFailed',
  cancelled: 'canvas:stage.nodeList.placeholderCancelled',
  processing: 'canvas:stage.nodeList.placeholderProcessing',
} as const

/** 读屏与键盘导航用的节点名称。 */
function nodeLabel(node: EditorNode, generations: Record<string, GenerationJob>) {
  if (node.type === 'generation') {
    const status = generations[node.generationId]?.status
    const key = status && status in GENERATION_LABEL_KEYS
      ? GENERATION_LABEL_KEYS[status as keyof typeof GENERATION_LABEL_KEYS]
      : 'canvas:stage.nodeList.placeholderQueued'
    return i18n.t(key)
  }
  const kind = node.type === 'video'
    ? i18n.t('canvas:stage.nodeList.kinds.video')
    : node.type === 'image'
      ? i18n.t('canvas:stage.nodeList.kinds.image')
      : i18n.t('canvas:stage.nodeList.kinds.node')
  return i18n.t('canvas:stage.nodeList.named', { kind, name: node.name })
}

/** 多选框沿用单选图案，避免 Fabric 默认的浅蓝边框和品牌绿打架。 */
function styleActiveSelection(canvas: Canvas, accent: string) {
  const active = canvas.getActiveObject()
  if (!(active instanceof ActiveSelection)) return
  active.set({
    borderColor: accent,
    borderDashArray: null,
    cornerColor: accent,
    cornerStrokeColor: '#0b6f59',
    cornerStyle: 'circle',
    cornerSize: 11,
    transparentCorners: false,
  })
  active.setCoords()
  // 组内成员单独渲染时也沿用同一套描边，避免默认虚线与浅蓝残留。
  for (const child of active.getObjects()) {
    child.set({ borderColor: accent, borderDashArray: null, cornerColor: accent })
    child.setCoords()
  }
}

function ZOrderMenu({ onReorder, disabled }: { onReorder: (action: ZOrderAction) => void; disabled?: boolean }) {
  const { t } = useTranslation('canvas')
  return (
    <Dropdown
      trigger={['click']}
      disabled={disabled}
      menu={{
        items: [
          { key: 'front', label: t('stage.zOrder.front') },
          { key: 'forward', label: t('stage.zOrder.forward') },
          { key: 'backward', label: t('stage.zOrder.backward') },
          { key: 'back', label: t('stage.zOrder.back') },
        ],
        onClick: ({ key }) => onReorder(key as ZOrderAction),
      }}
    >
      <Button size="small" type="text" icon={<AppstoreOutlined />} aria-label={t('stage.zOrder.aria')}>{t('stage.zOrder.label')}</Button>
    </Dropdown>
  )
}

function viewportFromCanvas(canvas: Canvas): ViewportState {
  const transform = canvas.viewportTransform
  return {
    zoom: canvas.getZoom(),
    panX: transform[4],
    panY: transform[5],
  }
}

function applyViewport(canvas: Canvas, viewport: ViewportState) {
  canvas.setViewportTransform([viewport.zoom, 0, 0, viewport.zoom, viewport.panX, viewport.panY])
}

function applyNodeToObject(object: FabricImage, node: ImageNode | VideoNode, accent: string) {
  const sourceWidth = object.width || node.width
  const sourceHeight = object.height || node.height
  object.set({
    left: node.x,
    top: node.y,
    originX: 'left',
    originY: 'top',
    scaleX: node.width / sourceWidth,
    scaleY: node.height / sourceHeight,
    angle: node.rotation,
    opacity: node.opacity,
    visible: node.visible,
    selectable: node.visible,
    evented: node.visible,
    lockMovementX: node.locked,
    lockMovementY: node.locked,
    lockRotation: node.locked,
    lockScalingX: node.locked,
    lockScalingY: node.locked,
    lockScalingFlip: true,
    transparentCorners: false,
    cornerColor: accent,
    cornerStrokeColor: '#0b6f59',
    borderColor: accent,
    cornerStyle: 'circle',
    cornerSize: 11,
    padding: 1,
  })
  object.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false })
  object.setCoords()
}

function releaseVideo(video: HTMLVideoElement) {
  video.pause()
  video.removeAttribute('src')
  video.load()
}

function loadVideo(url: string, signal: AbortSignal) {
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    const video = document.createElement('video')
    let settled = false
    video.crossOrigin = 'anonymous'
    video.preload = 'auto'
    video.muted = true
    video.loop = true
    video.playsInline = true

    const cleanup = () => {
      video.removeEventListener('loadeddata', handleLoaded)
      video.removeEventListener('error', handleError)
      signal.removeEventListener('abort', handleAbort)
    }
    const handleLoaded = () => {
      if (settled) return
      settled = true
      cleanup()
      video.width = video.videoWidth
      video.height = video.videoHeight
      resolve(video)
    }
    const handleError = () => {
      if (settled) return
      settled = true
      cleanup()
      releaseVideo(video)
      reject(new Error(i18n.t('canvas:stage.media.videoDecodeFailed')))
    }
    const handleAbort = () => {
      if (settled) return
      settled = true
      cleanup()
      releaseVideo(video)
      reject(new DOMException(i18n.t('canvas:stage.media.videoLoadCancelled'), 'AbortError'))
    }
    video.addEventListener('loadeddata', handleLoaded)
    video.addEventListener('error', handleError)
    signal.addEventListener('abort', handleAbort, { once: true })
    video.src = url
    video.load()
  })
}

function readNodeTransform(object: FabricObject, node: EditorNode): NodeTransform {
  // calcTransformMatrix 在单选时等于自身矩阵，在 ActiveSelection 内自动合成组矩阵，
  // 避免在 object:modified 回调内调用 discardActiveObject() 触发与 _finalizeCurrentTransform 的重入爆栈。
  const matrix = object.calcTransformMatrix()
  const topLeft = new Point(-object.width / 2, -object.height / 2).transform(matrix)
  if (object instanceof FabricImage) {
    const { scaleX, scaleY, angle } = util.qrDecompose(matrix)
    return normalizeNodeTransform({
      x: topLeft.x,
      y: topLeft.y,
      width: object.width * scaleX,
      height: object.height * scaleY,
      rotation: angle,
    })
  }
  return normalizeNodeTransform({ x: topLeft.x, y: topLeft.y, width: node.width, height: node.height, rotation: node.rotation })
}

function generationAppearance(status: TaskStatus | undefined) {
  if (status === 'failed' || status === 'cancelled') {
    return { fill: PLACEHOLDER_FAILED_FILL, stroke: PLACEHOLDER_FAILED_STROKE, label: i18n.t('canvas:stage.placeholder.failed') }
  }
  if (status === 'processing') {
    // 占位框底色始终是深色，边框要继续用亮薄荷绿，不跟随主题。
    return { fill: PLACEHOLDER_ACTIVE_FILL, stroke: PLACEHOLDER_ACTIVE_STROKE, label: i18n.t('canvas:stage.placeholder.processing') }
  }
  return { fill: PLACEHOLDER_FILL, stroke: PLACEHOLDER_STROKE, label: i18n.t('canvas:stage.placeholder.queued') }
}

function createGenerationObject(node: GenerationNode, status: TaskStatus | undefined, accent: string, detailText: string) {
  const appearance = generationAppearance(status)
  const background = new Rect({
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    width: node.width,
    height: node.height,
    rx: 12,
    ry: 12,
    fill: appearance.fill,
    stroke: appearance.stroke,
    strokeWidth: 2,
    strokeDashArray: status === 'failed' || status === 'cancelled' ? undefined : [8, 8],
  })
  const label = new FabricText(appearance.label, {
    left: node.width / 2,
    top: node.height / 2 - 14,
    originX: 'center',
    originY: 'center',
    fill: PLACEHOLDER_LABEL,
    fontFamily: 'sans-serif',
    fontSize: 17,
    fontWeight: 600,
  })
  const detail = new FabricText(detailText, {
    left: node.width / 2,
    top: node.height / 2 + 17,
    originX: 'center',
    originY: 'center',
    fill: PLACEHOLDER_DETAIL,
    fontFamily: 'sans-serif',
    fontSize: 11,
  })
  const object = new Group([background, label, detail], {
    left: node.x,
    top: node.y,
    originX: 'left',
    originY: 'top',
    angle: node.rotation,
    opacity: node.opacity,
    visible: node.visible,
    selectable: node.visible,
    evented: node.visible,
    lockMovementX: node.locked,
    lockMovementY: node.locked,
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true,
    hasControls: false,
    borderColor: accent,
    padding: 2,
    // 占位框的时长文案会每秒变化，关掉缓存才能直接改文字而不被旧的组包围盒裁掉。
    objectCaching: false,
    hoverCursor: node.locked ? 'not-allowed' : 'move',
  })
  object.setCoords()
  return object
}

function applyGenerationNodeToObject(object: FabricObject, node: GenerationNode) {
  object.set({
    left: node.x,
    top: node.y,
    angle: node.rotation,
    opacity: node.opacity,
    visible: node.visible,
    selectable: node.visible,
    evented: node.visible,
    lockMovementX: node.locked,
    lockMovementY: node.locked,
    hoverCursor: node.locked ? 'not-allowed' : 'move',
  })
  object.setCoords()
}

function hasDisplayableUrl(url?: string) {
  return typeof url === 'string' && (url.startsWith('data:') || url.startsWith('blob:'))
}

function createBrokenImageObject(node: ImageNode, accent: string) {
  const background = new Rect({
    left: 0,
    top: 0,
    originX: 'left',
    originY: 'top',
    width: node.width,
    height: node.height,
    rx: 12,
    ry: 12,
    fill: PLACEHOLDER_FAILED_FILL,
    stroke: PLACEHOLDER_FAILED_STROKE,
    strokeWidth: 2,
  })
  const label = new FabricText(i18n.t('canvas:stage.brokenImageTitle'), {
    left: node.width / 2,
    top: node.height / 2 - 14,
    originX: 'center',
    originY: 'center',
    fill: PLACEHOLDER_LABEL,
    fontFamily: 'sans-serif',
    fontSize: 17,
    fontWeight: 600,
  })
  const detail = new FabricText(i18n.t('canvas:stage.brokenImageDetail'), {
    left: node.width / 2,
    top: node.height / 2 + 17,
    originX: 'center',
    originY: 'center',
    fill: PLACEHOLDER_DETAIL,
    fontFamily: 'sans-serif',
    fontSize: 11,
  })
  const object = new Group([background, label, detail], {
    left: node.x,
    top: node.y,
    originX: 'left',
    originY: 'top',
    angle: node.rotation,
    opacity: node.opacity,
    visible: node.visible,
    selectable: node.visible,
    evented: node.visible,
    lockMovementX: node.locked,
    lockMovementY: node.locked,
    lockRotation: true,
    lockScalingX: true,
    lockScalingY: true,
    hasControls: false,
    borderColor: accent,
    padding: 2,
    // 占位框的时长文案会每秒变化，关掉缓存才能直接改文字而不被旧的组包围盒裁掉。
    objectCaching: false,
    hoverCursor: node.locked ? 'not-allowed' : 'move',
  })
  object.setCoords()
  return object
}

function applyBrokenImageNodeToObject(object: FabricObject, node: ImageNode) {
  object.set({
    left: node.x,
    top: node.y,
    angle: node.rotation,
    opacity: node.opacity,
    visible: node.visible,
    selectable: node.visible,
    evented: node.visible,
    lockMovementX: node.locked,
    lockMovementY: node.locked,
    hoverCursor: node.locked ? 'not-allowed' : 'move',
  })
  object.setCoords()
}

const FreeCanvasStage = forwardRef<FreeCanvasStageHandle, FreeCanvasStageProps>(function FreeCanvasStage({
  scene,
  assets,
  generations,
  selectedNodeIds,
  viewport,
  canUndo,
  canRedo,
  generationActive,
  variationEnabled = false,
  imageToVideoEnabled = false,
  imageToVideoState = imageToVideoEnabled ? 'ready' : 'soon',
  canDeleteSelection = false,
  canDuplicateSelection = false,
  selectionBlockedReason,
  taskPhase,
  onSelectNodes,
  onTransformNodes,
  onViewportChange,
  onUndo,
  onRedo,
  onDeleteSelection,
  onDuplicateSelection,
  onReorderSelection,
  onNodeGenerationAction,
  onUseVideoReference,
  onReuseVideoReplication,
  replicationSourceSummary,
  onAssetLoadError,
  onFilesDropped,
  onCanvasFocusChange,
  emptyState,
  children,
}, ref) {
  const { t, i18n: i18nInstance } = useTranslation('canvas')
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElementRef = useRef<HTMLCanvasElement>(null)
  const canvasRef = useRef<Canvas | null>(null)
  const artboardRef = useRef<Rect | null>(null)
  const nodeObjectsRef = useRef(new Map<NodeId, FabricObject>())
  const objectNodeIdsRef = useRef(new WeakMap<FabricObject, NodeId>())
  const nodesByIdRef = useRef(new Map<NodeId, EditorNode>())
  const generationStatusesRef = useRef(new Map<NodeId, TaskStatus | undefined>())
  const brokenImageNodesRef = useRef(new Set<NodeId>())
  const pendingMediaRef = useRef(new Map<NodeId, PendingMedia>())
  const objectAssetUrlsRef = useRef(new Map<NodeId, string>())
  const videoElementsRef = useRef(new Map<NodeId, HTMLVideoElement>())
  const videoFrameRef = useRef<number>()
  const wantedNodeIdsRef = useRef(new Set<NodeId>())
  const reportedLoadErrorsRef = useRef(new Set<string>())
  const [mediaLoadVersion, setMediaLoadVersion] = useState(0)
  const callbacksRef = useRef<StageCallbacks>({
    onSelectNodes,
    onTransformNodes,
    onViewportChange,
    onAssetLoadError,
  })
  const viewportRef = useRef(viewport)
  const selectedNodeIdsRef = useRef(new Set<NodeId>(selectedNodeIds))
  const palette = useCanvasPalette()
  const paletteRef = useRef<CanvasPalette>(palette)
  const [themeVersion, setThemeVersion] = useState(0)
  const [focusedNodeId, setFocusedNodeId] = useState<NodeId>()
  const [brokenNodeIds, setBrokenNodeIds] = useState<ReadonlySet<NodeId>>(new Set())
  const [mediaErrorCount, setMediaErrorCount] = useState(0)
  const [videoState, setVideoState] = useState<{ id?: NodeId; paused: boolean; muted: boolean }>({ paused: true, muted: true })
  const [dropActive, setDropActive] = useState(false)
  const [layersOpen, setLayersOpen] = useState(false)
  const [generationTick, setGenerationTick] = useState(0)
  const sceneSizeRef = useRef({ width: scene.width, height: scene.height })
  const spacePressedRef = useRef(false)
  const panningRef = useRef(false)
  const overlayPanningRef = useRef(false)
  const dismissHintRef = useRef(() => {})
  const [hintDismissed, setHintDismissed] = useState(false)
  const [hintHovered, setHintHovered] = useState(false)
  useEffect(() => { dismissHintRef.current = () => setHintDismissed(true) }, [])
  const reconcilingObjectsRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const pointerOnCanvasRef = useRef<{ clientX: number; clientY: number }>()
  const initialFitAppliedRef = useRef(false)
  const lastStageSizeRef = useRef<{ width: number; height: number }>()
  const altSelectingRef = useRef(false)
  const guideLinesRef = useRef<FabricObject[]>([])
  const lineageObjectsRef = useRef<FabricObject[]>([])
  const videoBadgesRef = useRef<FabricObject[]>([])
  const lastTapRef = useRef<{ nodeId?: NodeId; at: number }>({ at: 0 })
  const tapStartRef = useRef<{ x: number; y: number } | null>(null)
  const touchPointersRef = useRef(new Map<number, TouchPoint>())
  const pinchStartRef = useRef<{ distance: number; mid: TouchPoint; viewport: ViewportState } | null>(null)
  const touchPanRef = useRef<TouchPoint | null>(null)
  const fitTimerRef = useRef<number>()
  const [videoUiVersion, setVideoUiVersion] = useState(0)

  useEffect(() => { paletteRef.current = palette }, [palette])

  const hasActiveGeneration = useMemo(() => scene.nodes.some((node) => {
    if (node.type !== 'generation') return false
    const status = generations[node.generationId]?.status
    return !status || status === 'pending' || status === 'queued' || status === 'processing'
  }), [generations, scene.nodes])

  // 只有存在进行中的占位时才开秒级计时器，空闲画布不跑任何定时器。
  useEffect(() => {
    if (!hasActiveGeneration) return
    const timer = window.setInterval(() => setGenerationTick((tick) => tick + 1), 1000)
    return () => window.clearInterval(timer)
  }, [hasActiveGeneration])

  // 每秒把"已用 N 秒"写回占位框，只改文字、不重建对象。
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let changed = false
    for (const [nodeId, object] of nodeObjectsRef.current) {
      const node = nodesByIdRef.current.get(nodeId)
      if (node?.type !== 'generation' || !(object instanceof Group)) continue
      const phase = taskPhase?.generationId === node.generationId ? taskPhase.phase : undefined
      const detail = placeholderDetail(generations[node.generationId]?.status, generations[node.generationId], Date.now(), phase)
      const text = object.getObjects()[2]
      if (text instanceof FabricText && text.text !== detail) {
        text.set({ text: detail })
        changed = true
      }
    }
    if (changed) canvas.requestRenderAll()
  }, [generationTick, generations, taskPhase])

  const clearLineageOverlay = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !lineageObjectsRef.current.length) return
    for (const object of lineageObjectsRef.current) canvas.remove(object)
    lineageObjectsRef.current = []
    canvas.requestRenderAll()
  }, [])

  /**
   * 选中单个节点时画出它的血缘（只读提示）：同批结果的虚线框 + 派生来源的虚线。
   * 不写任何数据、不进撤销栈，取消选择即消失。
   */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    clearLineageOverlay()
    const selectedId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : undefined
    const selected = selectedId ? scene.nodes.find((node) => node.id === selectedId) : undefined
    if (!selected) return
    const { siblings, derived } = resolveLineage(selected, scene.nodes, assets, generations)
    if (!siblings.length && !derived) return
    const accent = paletteRef.current.accent
    const byId = new Map(scene.nodes.map((node) => [node.id, node]))
    const add = (object: FabricObject) => {
      canvas.add(object)
      lineageObjectsRef.current.push(object)
    }

    for (const id of siblings) {
      const node = byId.get(id)
      if (!node) continue
      const bounds = calculateNodeBounds(node)
      add(new Rect({
        left: bounds.left,
        top: bounds.top,
        originX: 'left',
        originY: 'top',
        width: bounds.right - bounds.left,
        height: bounds.bottom - bounds.top,
        fill: 'transparent',
        stroke: accent,
        strokeWidth: 1,
        strokeDashArray: [4, 4],
        strokeUniform: true,
        selectable: false,
        evented: false,
        objectCaching: false,
        excludeFromExport: true,
        opacity: 0.55,
      }))
    }

    if (derived) {
      const target = calculateNodeBounds(selected)
      for (const sourceId of derived.sourceNodeIds) {
        const node = byId.get(sourceId)
        if (!node) continue
        const source = calculateNodeBounds(node)
        const sourceOnLeft = source.right <= target.left
        const from = { x: sourceOnLeft ? source.right : source.left, y: (source.top + source.bottom) / 2 }
        const to = { x: sourceOnLeft ? target.left : target.right, y: (target.top + target.bottom) / 2 }
        add(new Line([from.x, from.y, to.x, to.y], {
          stroke: accent,
          strokeWidth: 1,
          strokeDashArray: [6, 4],
          strokeUniform: true,
          selectable: false,
          evented: false,
          objectCaching: false,
          excludeFromExport: true,
          opacity: 0.7,
        }))
      }
    }
    canvas.requestRenderAll()
  }, [assets, clearLineageOverlay, generations, palette.accent, scene.nodes, selectedNodeIds])

  /** 暂停中的视频在中心画一个 ▶ 角标，让"这是视频、点它能播"自明（播放时消失）。 */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    for (const badge of videoBadgesRef.current) canvas.remove(badge)
    videoBadgesRef.current = []
    for (const node of scene.nodes) {
      if (node.type !== 'video' || !node.visible) continue
      const video = videoElementsRef.current.get(node.id)
      if (video && !video.paused) continue
      const size = Math.max(28, Math.min(node.width, node.height) * 0.18)
      const radius = size / 2
      const circle = new Circle({
        radius,
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill: 'rgba(15, 23, 42, 0.55)',
        stroke: '#ffffff',
        strokeWidth: Math.max(1, size * 0.02),
      })
      const triangle = new Triangle({
        width: size * 0.34,
        height: size * 0.4,
        left: size * 0.05,
        top: 0,
        originX: 'center',
        originY: 'center',
        fill: '#ffffff',
        angle: 90,
      })
      const badge = new Group([circle, triangle], {
        left: node.x + node.width / 2,
        top: node.y + node.height / 2,
        originX: 'center',
        originY: 'center',
        selectable: false,
        evented: false,
        objectCaching: false,
        excludeFromExport: true,
      })
      canvas.add(badge)
      videoBadgesRef.current.push(badge)
    }
    canvas.requestRenderAll()
  }, [mediaLoadVersion, palette.accent, scene.nodes, videoUiVersion])

  const clearAlignmentGuides = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!guideLinesRef.current.length) return
    for (const line of guideLinesRef.current) canvas.remove(line)
    guideLinesRef.current = []
    canvas.requestRenderAll()
  }, [])

  /**
   * 拖动中显示与其它节点的对齐参考线（只显示、不吸附）。
   * 位置用被参照节点的边，长度覆盖所有落在同一条线上的节点。
   */
  const renderAlignmentGuides = useCallback((target: FabricObject) => {
    const canvas = canvasRef.current
    if (!canvas) return
    target.setCoords()
    const movingIds = new Set<NodeId>()
    const objects = target instanceof ActiveSelection ? target.getObjects() : [target]
    for (const object of objects) {
      const nodeId = objectNodeIdsRef.current.get(object)
      if (nodeId) movingIds.add(nodeId)
    }
    const others = [...nodesByIdRef.current.values()]
      .filter((node) => node.visible && !movingIds.has(node.id))
      .map((node) => calculateNodeBounds(node))
    const box = target.getBoundingRect()
    const movingBounds = { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height }
    const guides = computeAlignmentGuides(movingBounds, others, ALIGN_THRESHOLD_PX / canvas.getZoom())
    clearAlignmentGuides()
    if (!guides.length) return
    const accent = paletteRef.current.accent
    for (const guide of guides) {
      const line = new Line(
        guide.axis === 'x'
          ? [guide.position, guide.start, guide.position, guide.end]
          : [guide.start, guide.position, guide.end, guide.position],
        {
          stroke: accent,
          strokeWidth: 1,
          strokeUniform: true,
          selectable: false,
          evented: false,
          objectCaching: false,
          excludeFromExport: true,
          opacity: 0.9,
        },
      )
      canvas.add(line)
      guideLinesRef.current.push(line)
    }
    canvas.requestRenderAll()
  }, [clearAlignmentGuides])

  const reloadMedia = useCallback(() => {
    reportedLoadErrorsRef.current.clear()
    setMediaErrorCount(0)
    setMediaLoadVersion((version) => version + 1)
  }, [])

  const startVideoRendering = useCallback(() => {
    if (videoFrameRef.current !== undefined) return
    const renderFrame = () => {
      const hasPlayingVideo = Array.from(videoElementsRef.current.values())
        .some((video) => !video.paused && !video.ended)
      if (!hasPlayingVideo) {
        videoFrameRef.current = undefined
        return
      }
      canvasRef.current?.requestRenderAll()
      videoFrameRef.current = requestAnimationFrame(renderFrame)
    }
    videoFrameRef.current = requestAnimationFrame(renderFrame)
  }, [])

  const toggleVideo = useCallback(async (nodeId: NodeId) => {
    const video = videoElementsRef.current.get(nodeId)
    if (!video) return
    if (video.paused) {
      // 单播：同时播多条会各自跑一个 rAF + 整块重绘，手机上明显掉帧，声音也会叠。
      for (const [otherId, other] of videoElementsRef.current) {
        if (otherId === nodeId || other.paused) continue
        other.pause()
      }
      try {
        await video.play()
        startVideoRendering()
      } catch (error) {
        const node = nodesByIdRef.current.get(nodeId)
        const detail = error instanceof Error ? error.message : i18n.t('canvas:stage.media.unknownError')
        callbacksRef.current.onAssetLoadError(i18n.t('canvas:stage.media.videoPlayFailed', {
          name: node?.name ?? i18n.t('canvas:stage.media.defaultResultName'),
          detail,
        }))
      }
    } else {
      video.pause()
      canvasRef.current?.requestRenderAll()
    }
    setVideoState({ id: nodeId, paused: video.paused, muted: video.muted })
    setVideoUiVersion((version) => version + 1)
  }, [startVideoRendering])

  const toggleVideoMuted = useCallback((nodeId: NodeId) => {
    const video = videoElementsRef.current.get(nodeId)
    if (!video) return
    video.muted = !video.muted
    setVideoState({ id: nodeId, paused: video.paused, muted: video.muted })
    setVideoUiVersion((version) => version + 1)
  }, [])

  const setCanvasViewport = useCallback((next: ViewportState) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const normalized = { ...next, zoom: clampZoom(next.zoom) }
    applyViewport(canvas, normalized)
    canvas.requestRenderAll()
    callbacksRef.current.onViewportChange(normalized)
  }, [])

  const fitToScene = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    setCanvasViewport(calculateFitViewport(
      { width: container.clientWidth, height: container.clientHeight },
      sceneSizeRef.current,
      fitPaddingFor(container.clientWidth),
    ))
    dismissHintRef.current()
  }, [setCanvasViewport])

  /** 把 store 里的选择集同步到 Fabric（支持单选与多选）。 */
  const applySelection = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const wanted = [...selectedNodeIdsRef.current]
      .map((nodeId) => nodeObjectsRef.current.get(nodeId))
      .filter((object): object is FabricObject => !!object)
    const current = canvas.getActiveObjects()
    if (current.length === wanted.length && wanted.every((object) => current.includes(object))) return
    reconcilingObjectsRef.current = true
    canvas.discardActiveObject()
    if (wanted.length === 1) canvas.setActiveObject(wanted[0])
    else if (wanted.length > 1) {
      // 多选框沿用单选图案，避免 Fabric 默认的蓝色边框和品牌绿打架。
      canvas.setActiveObject(new ActiveSelection(wanted, { canvas }))
      styleActiveSelection(canvas, paletteRef.current.accent)
    }
    reconcilingObjectsRef.current = false
    canvas.requestRenderAll()
  }, [])

  const zoomTo = useCallback((zoom: number) => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    canvas.zoomToPoint(new Point(container.clientWidth / 2, container.clientHeight / 2), clampZoom(zoom))
    canvas.requestRenderAll()
    callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
    dismissHintRef.current()
  }, [])

  useImperativeHandle(ref, () => ({
    getViewportCenter: () => {
      const canvas = canvasRef.current
      const container = containerRef.current
      if (!canvas || !container) return { x: sceneSizeRef.current.width / 2, y: sceneSizeRef.current.height / 2 }
      const transform = canvas.viewportTransform
      const zoom = canvas.getZoom()
      return {
        x: (container.clientWidth / 2 - transform[4]) / zoom,
        y: (container.clientHeight / 2 - transform[5]) / zoom,
      }
    },
    getCanvasPoint: (clientX, clientY) => clientPointToCanvas(canvasRef.current, clientX, clientY),
    getPointerCanvasPoint: () => {
      const pointer = pointerOnCanvasRef.current
      if (!pointer) return undefined
      return clientPointToCanvas(canvasRef.current, pointer.clientX, pointer.clientY)
    },
    revealBounds: (targets) => {
      const canvas = canvasRef.current
      const container = containerRef.current
      if (!canvas || !container || !targets.length) return
      setCanvasViewport(calculateRevealViewport(
        { width: container.clientWidth, height: container.clientHeight },
        targets,
        viewportFromCanvas(canvas),
      ))
    },
    fitToScene: () => { fitToScene() },
    zoomTo: (zoom) => { zoomTo(zoom) },
  }), [fitToScene, setCanvasViewport, zoomTo])

  useEffect(() => {
    callbacksRef.current = { onSelectNodes, onTransformNodes, onViewportChange, onAssetLoadError }
    viewportRef.current = viewport
    selectedNodeIdsRef.current = new Set(selectedNodeIds)
    sceneSizeRef.current = { width: scene.width, height: scene.height }
  }, [onAssetLoadError, onSelectNodes, onTransformNodes, onViewportChange, scene.height, scene.width, selectedNodeIds, viewport])

  const zoomBy = useCallback((factor: number) => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const nextZoom = clampZoom(canvas.getZoom() * factor)
    canvas.zoomToPoint(new Point(container.clientWidth / 2, container.clientHeight / 2), nextZoom)
    canvas.requestRenderAll()
    callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
    dismissHintRef.current()
  }, [])

  useEffect(() => {
    const canvasElement = canvasElementRef.current
    const container = containerRef.current
    if (!canvasElement || !container) return

    const initialPalette = readCanvasPalette()
    const canvas = new Canvas(canvasElement, {
      backgroundColor: initialPalette.background,
      preserveObjectStacking: true,
      selection: true,
      uniformScaling: true,
      selectionColor: withAlpha(initialPalette.accent, 0.08),
      selectionBorderColor: initialPalette.accent,
      selectionLineWidth: 1,
    })
    canvasRef.current = canvas
    const pendingMedia = pendingMediaRef.current
    const nodeObjects = nodeObjectsRef.current
    const videoElements = videoElementsRef.current
    const objectAssetUrls = objectAssetUrlsRef.current

    const artboard = new Rect({
      left: 0,
      top: 0,
      originX: 'left',
      originY: 'top',
      width: sceneSizeRef.current.width,
      height: sceneSizeRef.current.height,
      fill: initialPalette.artboard,
      stroke: initialPalette.artboardStroke,
      strokeWidth: 1,
      selectable: false,
      evented: false,
      shadow: new Shadow({ color: initialPalette.artboardShadow, blur: ARTBOARD_BLUR, offsetX: 0, offsetY: 6 }),
    })
    artboardRef.current = artboard
    canvas.add(artboard)
    applyViewport(canvas, viewportRef.current)

    /** 尺寸变化后统一在稳定尺寸上重排，避免布局中间态把缩放算到最小档。 */
    const scheduleFit = () => {
      if (fitTimerRef.current) window.clearTimeout(fitTimerRef.current)
      fitTimerRef.current = window.setTimeout(() => {
        const container = containerRef.current
        if (!container) return
        const width = container.clientWidth
        const height = container.clientHeight
        if (width < 120 || height < 120) return
        const fitted = calculateFitViewport({ width, height }, sceneSizeRef.current, fitPaddingFor(width))
        applyViewport(canvas, fitted)
        callbacksRef.current.onViewportChange(fitted)
      }, 140)
    }

    const observer = new ResizeObserver(([entry]) => {
      const width = Math.max(1, Math.floor(entry.contentRect.width))
      const height = Math.max(1, Math.floor(entry.contentRect.height))
      canvas.setDimensions({ width, height })
      const previousSize = lastStageSizeRef.current
      lastStageSizeRef.current = { width, height }

      const current = viewportRef.current
      const scene = sceneSizeRef.current
      const fits = scene.width * current.zoom <= width && scene.height * current.zoom <= height
      // 首次挂载：窄屏（手机布局）沿用桌面视口会让画板冲出屏幕；其他情况只在没有视口时按画板居中。
      const initialOverflow = !initialFitAppliedRef.current && (width <= 720 ? !fits : current.zoom === 1 && current.panX === 0 && current.panY === 0)
      const shrank = !!previousSize && (width < previousSize.width * 0.8 || height < previousSize.height * 0.8)
      initialFitAppliedRef.current = true
      if (initialOverflow || shrank) scheduleFit()
      canvas.requestRenderAll()
    })
    observer.observe(container)

    const reportSelection = () => {
      // ⌥ 穿透手势或同步选区期间，不能把中间事件回写覆盖 store 里的选择集。
      if (reconcilingObjectsRef.current || altSelectingRef.current) return
      styleActiveSelection(canvas, paletteRef.current.accent)
      canvas.requestRenderAll()
      const ids = canvas.getActiveObjects()
        .map((object) => objectNodeIdsRef.current.get(object))
        .filter((id): id is NodeId => !!id)
      callbacksRef.current.onSelectNodes(ids)
    }
    canvas.on('selection:created', reportSelection)
    canvas.on('selection:updated', reportSelection)
    canvas.on('selection:cleared', () => {
      if (panningRef.current || reconcilingObjectsRef.current || altSelectingRef.current) return
      callbacksRef.current.onSelectNodes([])
    })
    canvas.on('mouse:dblclick', ({ target }) => {
      const nodeId = target ? objectNodeIdsRef.current.get(target) : undefined
      const node = nodeId ? nodesByIdRef.current.get(nodeId) : undefined
      if (nodeId && node?.type === 'video') void toggleVideo(nodeId)
    })
    canvas.on('object:scaling', ({ target }) => {
      if (target instanceof ActiveSelection || !(target instanceof FabricImage)) return
      const width = target.getScaledWidth()
      const height = target.getScaledHeight()
      if (width >= MIN_NODE_SIZE && height >= MIN_NODE_SIZE) return
      const adjustment = Math.max(MIN_NODE_SIZE / width, MIN_NODE_SIZE / height)
      target.scaleX *= adjustment
      target.scaleY *= adjustment
      target.setCoords()
    })
    canvas.on('object:modified', ({ target }) => {
      clearAlignmentGuides()
      if (target instanceof ActiveSelection) {
        const updates = target.getObjects().flatMap((object) => {
          const nodeId = objectNodeIdsRef.current.get(object)
          const node = nodeId ? nodesByIdRef.current.get(nodeId) : undefined
          return nodeId && node ? [{ id: nodeId, transform: readNodeTransform(object, node) }] : []
        })
        if (updates.length) callbacksRef.current.onTransformNodes(updates)
        return
      }
      const nodeId = objectNodeIdsRef.current.get(target)
      const node = nodeId ? nodesByIdRef.current.get(nodeId) : undefined
      if (!nodeId || !node) return
      const transform = readNodeTransform(target, node)
      if (target instanceof FabricImage) {
        target.set({
          left: transform.x,
          top: transform.y,
          angle: transform.rotation,
          scaleX: transform.width / target.width,
          scaleY: transform.height / target.height,
        })
      } else {
        target.set({ left: transform.x, top: transform.y })
      }
      target.setCoords()
      callbacksRef.current.onTransformNodes([{ id: nodeId, transform }])
    })
    canvas.on('object:moving', ({ target }) => {
      dismissHintRef.current()
      if (target) renderAlignmentGuides(target)
    })
    canvas.on('object:scaling', () => { dismissHintRef.current() })
    canvas.on('mouse:wheel', ({ e, viewportPoint }) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.ctrlKey || e.metaKey) {
        const nextZoom = clampZoom(canvas.getZoom() * Math.exp(-e.deltaY * 0.0015))
        canvas.zoomToPoint(viewportPoint, nextZoom)
      } else {
        const transform = canvas.viewportTransform
        transform[4] -= e.deltaX
        transform[5] -= e.deltaY
        canvas.setViewportTransform(transform)
      }
      canvas.requestRenderAll()
      callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
      dismissHintRef.current()
    })
    canvas.on('mouse:move', ({ e }) => {
      if (e instanceof MouseEvent) pointerOnCanvasRef.current = { clientX: e.clientX, clientY: e.clientY }
    })
    canvas.on('mouse:down', ({ e }) => {
      if (e instanceof MouseEvent) pointerOnCanvasRef.current = { clientX: e.clientX, clientY: e.clientY }
    })
    // ⌥ 点击：在被盖住的节点里往下穿透一层（到底回到顶层）。
    canvas.on('mouse:down:before', ({ e }) => {
      if (!(e instanceof MouseEvent) || !e.altKey) return
      const point = clientPointToCanvas(canvas, e.clientX, e.clientY)
      const stack = stackAtPoint([...nodesByIdRef.current.values()], point)
      if (!stack.length) return
      const selected = selectedNodeIdsRef.current
      const next = cycleDown(stack, selected.size === 1 ? [...selected][0] : undefined)
      // 拦下 Fabric 自己"选最上层"的行为，本次手势由这里决定选中谁。
      altSelectingRef.current = true
      canvas.skipTargetFind = true
      if (next) callbacksRef.current.onSelectNodes([next])
      e.preventDefault()
    })
    canvas.on('mouse:down:before', ({ e }) => {
      if (!(e instanceof MouseEvent) || (!spacePressedRef.current && e.button !== 1)) return
      panningRef.current = true
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
      canvas.skipTargetFind = true
      canvas.defaultCursor = 'grabbing'
      canvas.selection = false
      e.preventDefault()
    })
    canvas.on('mouse:move', ({ e }) => {
      if (overlayPanningRef.current || !panningRef.current || !(e instanceof MouseEvent)) return
      const deltaX = e.clientX - lastPointerRef.current.x
      const deltaY = e.clientY - lastPointerRef.current.y
      if (deltaX !== 0 || deltaY !== 0) dismissHintRef.current()
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
      const transform = canvas.viewportTransform
      transform[4] += deltaX
      transform[5] += deltaY
      canvas.setViewportTransform(transform)
      canvas.requestRenderAll()
    })
    canvas.on('mouse:up', () => {
      clearAlignmentGuides()
      if (altSelectingRef.current) {
        altSelectingRef.current = false
        canvas.skipTargetFind = false
        return
      }
      if (overlayPanningRef.current || !panningRef.current) return
      panningRef.current = false
      canvas.skipTargetFind = false
      canvas.selection = true
      canvas.defaultCursor = spacePressedRef.current ? 'grab' : 'default'
      callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isEditableTarget(event.target)) return
      spacePressedRef.current = true
      if (!panningRef.current) canvas.defaultCursor = 'grab'
      event.preventDefault()
    }
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return
      spacePressedRef.current = false
      if (!panningRef.current) canvas.defaultCursor = 'default'
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    const isChromeControl = (target: EventTarget | null) => (
      target instanceof Element && !!target.closest('.free-canvas-add-image, .free-canvas-help')
    )
    const overlayWheel = (event: WheelEvent) => {
      if (!isChromeControl(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      const rect = canvas.upperCanvasEl.getBoundingClientRect()
      const viewportPoint = new Point(event.clientX - rect.left, event.clientY - rect.top)
      if (event.ctrlKey || event.metaKey) {
        const nextZoom = clampZoom(canvas.getZoom() * Math.exp(-event.deltaY * 0.0015))
        canvas.zoomToPoint(viewportPoint, nextZoom)
      } else {
        const transform = canvas.viewportTransform
        transform[4] -= event.deltaX
        transform[5] -= event.deltaY
        canvas.setViewportTransform(transform)
      }
      canvas.requestRenderAll()
      callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
      dismissHintRef.current()
    }
    const endOverlayPan = () => {
      if (!overlayPanningRef.current) return
      overlayPanningRef.current = false
      panningRef.current = false
      canvas.skipTargetFind = false
      canvas.selection = true
      canvas.defaultCursor = spacePressedRef.current ? 'grab' : 'default'
      callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
    }
    const overlayPointerDown = (event: PointerEvent) => {
      if (!isChromeControl(event.target) || (!spacePressedRef.current && event.button !== 1)) return
      overlayPanningRef.current = true
      panningRef.current = true
      lastPointerRef.current = { x: event.clientX, y: event.clientY }
      canvas.skipTargetFind = true
      canvas.defaultCursor = 'grabbing'
      canvas.selection = false
      event.preventDefault()
      event.stopPropagation()
    }
    const overlayPointerMove = (event: PointerEvent) => {
      if (!overlayPanningRef.current) return
      const deltaX = event.clientX - lastPointerRef.current.x
      const deltaY = event.clientY - lastPointerRef.current.y
      if (deltaX !== 0 || deltaY !== 0) dismissHintRef.current()
      lastPointerRef.current = { x: event.clientX, y: event.clientY }
      const transform = canvas.viewportTransform
      transform[4] += deltaX
      transform[5] += deltaY
      canvas.setViewportTransform(transform)
      canvas.requestRenderAll()
    }
    container.addEventListener('wheel', overlayWheel, { passive: false })
    container.addEventListener('pointerdown', overlayPointerDown)
    window.addEventListener('pointermove', overlayPointerMove)
    window.addEventListener('pointerup', endOverlayPan)
    window.addEventListener('pointercancel', endOverlayPan)

    return () => {
      observer.disconnect()
      container.removeEventListener('wheel', overlayWheel)
      container.removeEventListener('pointerdown', overlayPointerDown)
      window.removeEventListener('pointermove', overlayPointerMove)
      window.removeEventListener('pointerup', endOverlayPan)
      window.removeEventListener('pointercancel', endOverlayPan)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      pendingMedia.forEach(({ controller }) => controller.abort())
      pendingMedia.clear()
      videoElements.forEach(releaseVideo)
      videoElements.clear()
      objectAssetUrls.clear()
      if (fitTimerRef.current) window.clearTimeout(fitTimerRef.current)
      if (videoFrameRef.current !== undefined) cancelAnimationFrame(videoFrameRef.current)
      videoFrameRef.current = undefined
      nodeObjects.clear()
      artboardRef.current = null
      canvasRef.current = null
      void canvas.dispose()
    }
  }, [clearAlignmentGuides, renderAlignmentGuides, toggleVideo])

  // 主题切换：画布底色、画板纸面、选中色跟着令牌走；占位框整体重建以换配色。
  useEffect(() => {
    const canvas = canvasRef.current
    const artboard = artboardRef.current
    if (!canvas || !artboard) return
    canvas.backgroundColor = palette.background
    canvas.selectionColor = withAlpha(palette.accent, 0.08)
    canvas.selectionBorderColor = palette.accent
    artboard.set({
      fill: palette.artboard,
      stroke: palette.artboardStroke,
      shadow: new Shadow({ color: palette.artboardShadow, blur: ARTBOARD_BLUR, offsetX: 0, offsetY: 6 }),
    })
    artboard.setCoords()
    let droppedPlaceholder = false
    nodeObjectsRef.current.forEach((object, nodeId) => {
      if (object instanceof FabricImage) {
        object.set({ borderColor: palette.accent, cornerColor: palette.accent })
        object.setCoords()
        return
      }
      canvas.remove(object)
      nodeObjectsRef.current.delete(nodeId)
      generationStatusesRef.current.delete(nodeId)
      brokenImageNodesRef.current.delete(nodeId)
      droppedPlaceholder = true
    })
    canvas.requestRenderAll()
    if (droppedPlaceholder) setThemeVersion((version) => version + 1)
  }, [i18nInstance.language, palette])

  useEffect(() => {
    const canvas = canvasRef.current
    const artboard = artboardRef.current
    if (!canvas || !artboard) return
    reconcilingObjectsRef.current = true

    // 组选中时子对象坐标在组内坐标系，先退出选择才能按画板坐标重算。
    if (canvas.getActiveObject() instanceof ActiveSelection) canvas.discardActiveObject()

    /** 单选时才把 Fabric 选中跟着对象走；多选由 applySelection 统一重建。 */
    const selectIfOnlySelected = (nodeId: NodeId, object: FabricObject) => {
      const selected = selectedNodeIdsRef.current
      if (selected.size === 1 && selected.has(nodeId)) canvas.setActiveObject(object)
    }

    artboard.set({ width: scene.width, height: scene.height })
    artboard.setCoords()

    const supportedNodes = scene.nodes
      .filter((node): node is ImageNode | VideoNode | GenerationNode => (
        node.type === 'image' || node.type === 'video' || node.type === 'generation'
      ))
      .slice()
      .sort((a, b) => a.zIndex - b.zIndex)
    const activeAssetUrls = new Set(supportedNodes.flatMap((node) => {
      if (node.type === 'generation') return []
      const asset = assets[node.assetId]
      return asset ? [asset.url] : []
    }))
    let removedStaleError = false
    reportedLoadErrorsRef.current.forEach((url) => {
      if (activeAssetUrls.has(url)) return
      reportedLoadErrorsRef.current.delete(url)
      removedStaleError = true
    })
    if (removedStaleError) {
      setMediaLoadVersion((version) => version + 1)
      setMediaErrorCount(reportedLoadErrorsRef.current.size)
    }
    const wantedNodeIds = new Set(supportedNodes.map((node) => node.id))
    wantedNodeIdsRef.current = wantedNodeIds
    nodesByIdRef.current = new Map(supportedNodes.map((node) => [node.id, node]))

    nodeObjectsRef.current.forEach((object, nodeId) => {
      if (wantedNodeIds.has(nodeId)) return
      canvas.remove(object)
      nodeObjectsRef.current.delete(nodeId)
      generationStatusesRef.current.delete(nodeId)
      brokenImageNodesRef.current.delete(nodeId)
      objectAssetUrlsRef.current.delete(nodeId)
      const video = videoElementsRef.current.get(nodeId)
      if (video) releaseVideo(video)
      videoElementsRef.current.delete(nodeId)
    })
    pendingMediaRef.current.forEach((pending, nodeId) => {
      if (wantedNodeIds.has(nodeId)) return
      pending.controller.abort()
      pendingMediaRef.current.delete(nodeId)
    })

    const reorderObjects = () => {
      canvas.moveObjectTo(artboard, 0)
      supportedNodes.forEach((node, index) => {
        const object = nodeObjectsRef.current.get(node.id)
        if (object) canvas.moveObjectTo(object, index + 1)
      })
    }

    supportedNodes.forEach((node) => {
      const existing = nodeObjectsRef.current.get(node.id)
      if (node.type === 'generation') {
        const status = generations[node.generationId]?.status
        const statusChanged = generationStatusesRef.current.get(node.id) !== status
        if (existing && statusChanged) {
          canvas.remove(existing)
          nodeObjectsRef.current.delete(node.id)
        } else if (existing) {
          applyGenerationNodeToObject(existing, node)
          return
        }

        const phase = taskPhase?.generationId === node.generationId ? taskPhase.phase : undefined
        const placeholder = createGenerationObject(node, status, palette.accent, placeholderDetail(status, generations[node.generationId], Date.now(), phase))
        generationStatusesRef.current.set(node.id, status)
        nodeObjectsRef.current.set(node.id, placeholder)
        objectNodeIdsRef.current.set(placeholder, node.id)
        canvas.add(placeholder)
        selectIfOnlySelected(node.id, placeholder)
        return
      }

      if (node.type === 'image') {
        const asset = assets[node.assetId] as (Asset & { loadError?: string }) | undefined
        const isBroken = !asset
          || asset.type !== 'image'
          || Boolean(asset.loadError)
          || (Boolean(asset.url) && reportedLoadErrorsRef.current.has(asset.url))
          || (asset.missing && !asset.objectKey && !asset.storage?.objectKey && !hasDisplayableUrl(asset.url))

        if (isBroken) {
          const wasBroken = brokenImageNodesRef.current.has(node.id)
          if (existing && wasBroken) {
            applyBrokenImageNodeToObject(existing, node)
            return
          }
          if (existing) {
            canvas.remove(existing)
            nodeObjectsRef.current.delete(node.id)
            objectAssetUrlsRef.current.delete(node.id)
            brokenImageNodesRef.current.delete(node.id)
          }
          pendingMediaRef.current.get(node.id)?.controller.abort()
          pendingMediaRef.current.delete(node.id)

          const placeholder = createBrokenImageObject(node, palette.accent)
          brokenImageNodesRef.current.add(node.id)
          nodeObjectsRef.current.set(node.id, placeholder)
          objectNodeIdsRef.current.set(placeholder, node.id)
          canvas.add(placeholder)
          selectIfOnlySelected(node.id, placeholder)
          return
        }

        if (brokenImageNodesRef.current.has(node.id)) {
          if (existing) canvas.remove(existing)
          nodeObjectsRef.current.delete(node.id)
          brokenImageNodesRef.current.delete(node.id)
        }

        if (asset.missing) {
          if (existing) {
            canvas.remove(existing)
            nodeObjectsRef.current.delete(node.id)
            objectAssetUrlsRef.current.delete(node.id)
          }
          pendingMediaRef.current.get(node.id)?.controller.abort()
          pendingMediaRef.current.delete(node.id)
          return
        }

        if (existing instanceof FabricImage && objectAssetUrlsRef.current.get(node.id) === asset.url) {
          applyNodeToObject(existing, node, palette.accent)
          return
        }
        if (existing) {
          canvas.remove(existing)
          nodeObjectsRef.current.delete(node.id)
          objectAssetUrlsRef.current.delete(node.id)
        }

        if (reportedLoadErrorsRef.current.has(asset.url)) return
        const pending = pendingMediaRef.current.get(node.id)
        if (pending?.assetUrl === asset.url) return
        pending?.controller.abort()

        const controller = new AbortController()
        pendingMediaRef.current.set(node.id, { assetUrl: asset.url, controller })
        FabricImage.fromURL(asset.url, { crossOrigin: 'anonymous', signal: controller.signal })
          .then((image) => {
            if (controller.signal.aborted || pendingMediaRef.current.get(node.id)?.controller !== controller || !canvasRef.current || !wantedNodeIdsRef.current.has(node.id)) {
              return
            }
            pendingMediaRef.current.delete(node.id)
            const latestNode = nodesByIdRef.current.get(node.id)
            if (latestNode?.type !== 'image') return
            applyNodeToObject(image, latestNode, palette.accent)
            nodeObjectsRef.current.set(node.id, image)
            objectAssetUrlsRef.current.set(node.id, asset.url)
            objectNodeIdsRef.current.set(image, node.id)
            canvas.add(image)
            reorderObjects()
            selectIfOnlySelected(node.id, image)
            canvas.requestRenderAll()
          })
          .catch((error: unknown) => {
            if (pendingMediaRef.current.get(node.id)?.controller === controller) pendingMediaRef.current.delete(node.id)
            if (controller.signal.aborted || reportedLoadErrorsRef.current.has(asset.url)) return
            reportedLoadErrorsRef.current.add(asset.url)
            setMediaLoadVersion((version) => version + 1)
            const detail = error instanceof Error ? error.message : i18n.t('canvas:stage.media.unknownError')
            callbacksRef.current.onAssetLoadError(i18n.t('canvas:stage.media.imageLoadFailed', { name: asset.name, detail }))
          })
        return
      }

      const asset = assets[node.assetId]
      if (!asset || asset.missing || node.type !== 'video' || asset.type !== 'video') {
        if (existing) canvas.remove(existing)
        nodeObjectsRef.current.delete(node.id)
        objectAssetUrlsRef.current.delete(node.id)
        const video = videoElementsRef.current.get(node.id)
        if (video) releaseVideo(video)
        videoElementsRef.current.delete(node.id)
        pendingMediaRef.current.get(node.id)?.controller.abort()
        pendingMediaRef.current.delete(node.id)
        return
      }

      if (existing instanceof FabricImage && objectAssetUrlsRef.current.get(node.id) === asset.url) {
        applyNodeToObject(existing, node, palette.accent)
        return
      }
      if (existing) {
        canvas.remove(existing)
        nodeObjectsRef.current.delete(node.id)
        objectAssetUrlsRef.current.delete(node.id)
        const previousVideo = videoElementsRef.current.get(node.id)
        if (previousVideo) releaseVideo(previousVideo)
        videoElementsRef.current.delete(node.id)
      }

      if (reportedLoadErrorsRef.current.has(asset.url)) return
      const pending = pendingMediaRef.current.get(node.id)
      if (pending?.assetUrl === asset.url) return
      pending?.controller.abort()

      const controller = new AbortController()
      pendingMediaRef.current.set(node.id, { assetUrl: asset.url, controller })
      loadVideo(asset.url, controller.signal)
        .then((video) => {
          if (controller.signal.aborted || pendingMediaRef.current.get(node.id)?.controller !== controller || !canvasRef.current || !wantedNodeIdsRef.current.has(node.id)) {
            releaseVideo(video)
            return
          }
          pendingMediaRef.current.delete(node.id)
          const latestNode = nodesByIdRef.current.get(node.id)
          if (latestNode?.type !== 'video') {
            releaseVideo(video)
            return
          }
          const object = new FabricImage(video)
          applyNodeToObject(object, latestNode, palette.accent)
          nodeObjectsRef.current.set(node.id, object)
          objectAssetUrlsRef.current.set(node.id, asset.url)
          videoElementsRef.current.set(node.id, video)
          objectNodeIdsRef.current.set(object, node.id)
          canvas.add(object)
          reorderObjects()
          selectIfOnlySelected(node.id, object)
          canvas.requestRenderAll()
          setVideoUiVersion((version) => version + 1)
        })
        .catch((error: unknown) => {
          if (pendingMediaRef.current.get(node.id)?.controller === controller) pendingMediaRef.current.delete(node.id)
          if (controller.signal.aborted || reportedLoadErrorsRef.current.has(asset.url)) return
          reportedLoadErrorsRef.current.add(asset.url)
          setMediaLoadVersion((version) => version + 1)
          setMediaErrorCount(reportedLoadErrorsRef.current.size)
          const detail = error instanceof Error ? error.message : i18n.t('canvas:stage.media.unknownError')
          callbacksRef.current.onAssetLoadError(i18n.t('canvas:stage.media.videoLoadFailed', { name: asset.name, detail }))
        })
    })

    reorderObjects()
    canvas.requestRenderAll()
    reconcilingObjectsRef.current = false
    applySelection()
    setBrokenNodeIds((previous) => {
      const next = new Set(brokenImageNodesRef.current)
      if (previous.size === next.size && [...next].every((id) => previous.has(id))) return previous
      return next
    })
    setMediaErrorCount(reportedLoadErrorsRef.current.size)
  }, [applySelection, assets, generations, mediaLoadVersion, palette.accent, scene.height, scene.nodes, scene.width, taskPhase, themeVersion])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    applyViewport(canvas, viewport)
    canvas.requestRenderAll()
  }, [viewport])

  useEffect(() => {
    applySelection()
  }, [applySelection, selectedNodeIds, scene.nodes])

  const selectedNodes = useMemo(() => {
    const byId = new Map(scene.nodes.map((node) => [node.id, node]))
    return selectedNodeIds.flatMap((id) => {
      const node = byId.get(id)
      return node ? [node] : []
    })
  }, [scene.nodes, selectedNodeIds])
  const singleSelected = selectedNodes.length === 1 ? selectedNodes[0] : undefined
  const selectedGenerationStatus = singleSelected?.type === 'generation'
    ? generations[singleSelected.generationId]?.status
    : undefined
  const isSelectedTerminalGeneration = singleSelected?.type === 'generation'
    && !!selectedGenerationStatus
    && (selectedGenerationStatus === 'failed' || selectedGenerationStatus === 'cancelled')
  const canDeleteSelected = !!singleSelected && (singleSelected.type !== 'generation' || isSelectedTerminalGeneration)
  const deletableSelection = selectedNodes.length > 1 ? canDeleteSelection : canDeleteSelected
  const selectedVideo = singleSelected?.type === 'video' && videoState.id === singleSelected.id ? videoState : undefined
  const selectedVideoId = singleSelected?.type === 'video' ? singleSelected.id : undefined

  // 播放/静音状态来自 <video> 元素本身，这里把它镜像到 state 供工具栏渲染。
  useEffect(() => {
    if (!selectedVideoId) return
    const video = videoElementsRef.current.get(selectedVideoId)
    if (!video) return
    setVideoState((previous) => previous.id === selectedVideoId && previous.paused === video.paused && previous.muted === video.muted
      ? previous
      : { id: selectedVideoId, paused: video.paused, muted: video.muted })
  }, [mediaLoadVersion, selectedVideoId, videoUiVersion])
  const selectedImage = singleSelected?.type === 'image' && !brokenNodeIds.has(singleSelected.id) ? singleSelected : undefined
  const focusedNode = focusedNodeId ? scene.nodes.find((node) => node.id === focusedNodeId) : undefined

  const layerItems = useMemo(() => {
    void i18nInstance.language
    return buildLayerItems(scene.nodes, assets, generations)
  }, [assets, generations, i18nInstance.language, scene.nodes])

  /** 把节点带进视野；已经可见时不移动视口（calculateRevealViewport 会原样返回）。 */
  const revealNode = useCallback((nodeId: NodeId) => {
    const canvas = canvasRef.current
    const container = containerRef.current
    const node = scene.nodes.find((item) => item.id === nodeId)
    if (!canvas || !container || !node) return
    setCanvasViewport(calculateRevealViewport(
      { width: container.clientWidth, height: container.clientHeight },
      [calculateNodeBounds(node)],
      viewportFromCanvas(canvas),
    ))
  }, [scene.nodes, setCanvasViewport])

  const toggleLayerNode = useCallback((nodeId: NodeId) => {
    const next = selectedNodeIds.includes(nodeId)
      ? selectedNodeIds.filter((id) => id !== nodeId)
      : [...selectedNodeIds, nodeId]
    onSelectNodes(next)
  }, [onSelectNodes, selectedNodeIds])

  /** 操作条贴在选择包围盒上方；空间不够时落到下方，且不进入底部工具条占用的区域。 */
  const actionBarStyle = (bounds: ReturnType<typeof calculateNodeBounds>) => {
    const zoom = viewport.zoom
    const top = bounds.top * zoom + viewport.panY
    const bottom = bounds.bottom * zoom + viewport.panY
    const center = (bounds.left + bounds.right) / 2 * zoom + viewport.panX
    const preferredTop = top >= 52 ? top - 48 : bottom + 12
    return {
      top: `clamp(12px, ${preferredTop}px, calc(100% - 118px))`,
      '--bar-center': `${center}px`,
    } as CSSProperties
  }
  const selectionBounds = selectedNodes.length ? unionBounds(selectedNodes.map((node) => calculateNodeBounds(node))) : undefined
  const nodeActionStyle = selectedImage ? actionBarStyle(calculateNodeBounds(selectedImage)) : undefined
  const selectionActionStyle = selectedNodes.length > 1 && selectionBounds ? actionBarStyle(selectionBounds) : undefined
  const focusRingStyle = focusedNode ? (() => {
    const bounds = calculateNodeBounds(focusedNode)
    const zoom = viewport.zoom
    return {
      left: bounds.left * zoom + viewport.panX,
      top: bounds.top * zoom + viewport.panY,
      width: (bounds.right - bounds.left) * zoom,
      height: (bounds.bottom - bounds.top) * zoom,
    }
  })() : undefined

  /** 触摸手势：双指捏合缩放（同时可双指平移），单指在空白处平移画布。 */
  const handleTouchPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') return
    const canvas = canvasRef.current
    if (!canvas) return
    touchPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    if (touchPointersRef.current.size === 2) {
      const [first, second] = [...touchPointersRef.current.values()]
      const rect = canvas.upperCanvasEl.getBoundingClientRect()
      const center = midpoint(first, second)
      pinchStartRef.current = {
        distance: pointerDistance(first, second),
        mid: { x: center.x - rect.left, y: center.y - rect.top },
        viewport: viewportFromCanvas(canvas),
      }
      touchPanRef.current = null
      // 双指接管整个手势：不选节点、不框选，也不让 Fabric 继续刚才的单指拖拽。
      // endCurrentTransform 在没有活动变换时会空指针，先看私有字段再调用。
      if ((canvas as unknown as { _currentTransform?: unknown })._currentTransform) canvas.endCurrentTransform()
      canvas.skipTargetFind = true
      canvas.selection = false
      clearAlignmentGuides()
      dismissHintRef.current()
      event.preventDefault()
      return
    }

    if (touchPointersRef.current.size !== 1) return
    tapStartRef.current = { x: event.clientX, y: event.clientY }
    // 单指落在节点上交给 Fabric 拖动；只有空白处才是平移画布。
    const point = clientPointToCanvas(canvas, event.clientX, event.clientY)
    if (stackAtPoint([...nodesByIdRef.current.values()], point).length) return
    touchPanRef.current = { x: event.clientX, y: event.clientY }
  }

  const handleTouchPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') return
    if (!touchPointersRef.current.has(event.pointerId)) return
    touchPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const canvas = canvasRef.current
    if (!canvas) return

    const pinch = pinchStartRef.current
    if (pinch && touchPointersRef.current.size >= 2) {
      const [first, second] = [...touchPointersRef.current.values()]
      const rect = canvas.upperCanvasEl.getBoundingClientRect()
      const center = midpoint(first, second)
      setCanvasViewport(pinchViewport({
        viewport: pinch.viewport,
        startDistance: pinch.distance,
        distance: pointerDistance(first, second),
        startMid: pinch.mid,
        mid: { x: center.x - rect.left, y: center.y - rect.top },
      }))
      dismissHintRef.current()
      event.preventDefault()
      return
    }

    const pan = touchPanRef.current
    if (!pan) return
    const deltaX = event.clientX - pan.x
    const deltaY = event.clientY - pan.y
    if (!deltaX && !deltaY) return
    touchPanRef.current = { x: event.clientX, y: event.clientY }
    const transform = canvas.viewportTransform
    transform[4] += deltaX
    transform[5] += deltaY
    canvas.setViewportTransform(transform)
    canvas.requestRenderAll()
    callbacksRef.current.onViewportChange(viewportFromCanvas(canvas))
    dismissHintRef.current()
  }

  const handleTouchPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'touch') return
    touchPointersRef.current.delete(event.pointerId)
    if (touchPointersRef.current.size >= 2) return
    pinchStartRef.current = null
    const canvas = canvasRef.current
    if (touchPointersRef.current.size === 1) {
      // 从双指变单指：不要接着平移，等手指抬起重新开始。
      touchPanRef.current = null
      return
    }
    touchPanRef.current = null
    if (canvas) {
      canvas.skipTargetFind = false
      canvas.selection = true
      // 触摸端不派发原生 dblclick，这里用"轻点两次同一个视频"来播放/暂停。
      const start = tapStartRef.current
      tapStartRef.current = null
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 8) {
        const point = clientPointToCanvas(canvas, event.clientX, event.clientY)
        const nodeId = stackAtPoint([...nodesByIdRef.current.values()], point)[0]
        const node = nodeId ? nodesByIdRef.current.get(nodeId) : undefined
        const at = Date.now()
        if (node?.type === 'video' && lastTapRef.current.nodeId === nodeId && at - lastTapRef.current.at < 350) {
          lastTapRef.current = { at: 0 }
          void toggleVideo(node.id)
        } else {
          lastTapRef.current = { nodeId, at }
        }
      }
    }
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!onFilesDropped) return
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    if (!dropActive) setDropActive(true)
  }
  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!onFilesDropped || !dropActive) return
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropActive(false)
  }
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!onFilesDropped) return
    const files = Array.from(event.dataTransfer?.files ?? [])
    if (!files.length) return
    event.preventDefault()
    setDropActive(false)
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.upperCanvasEl.getBoundingClientRect()
    const transform = canvas.viewportTransform
    const zoom = canvas.getZoom()
    onFilesDropped(files, {
      x: (event.clientX - rect.left - transform[4]) / zoom,
      y: (event.clientY - rect.top - transform[5]) / zoom,
    })
  }

  return (
    <div
      className={`free-canvas-stage${dropActive ? ' is-drop-active' : ''}${layersOpen ? ' has-layers' : ''}`}
      ref={containerRef}
      tabIndex={0}
      role="application"
      aria-label={t('stage.regionAria')}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onPointerDown={handleTouchPointerDown}
      onPointerMove={handleTouchPointerMove}
      onPointerUp={handleTouchPointerUp}
      onPointerCancel={handleTouchPointerUp}
      onFocus={(event) => {
        onCanvasFocusChange?.(true)
        if (event.target === event.currentTarget && !focusedNodeId && scene.nodes.length) {
          setFocusedNodeId(sortedByZIndex(scene.nodes)[0].id)
        }
      }}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        onCanvasFocusChange?.(false)
        setFocusedNodeId(undefined)
      }}
    >
      <canvas ref={canvasElementRef} aria-hidden="true" />
      <ul className="free-canvas-node-list" hidden={layersOpen}>
        {sortedByZIndex(scene.nodes).map((node) => (
          <li key={node.id}>
            <button
              type="button"
              aria-pressed={selectedNodeIds.includes(node.id)}
              aria-label={t('stage.nodeList.itemAria', {
                label: nodeLabel(node, generations),
                width: Math.round(node.width),
                height: Math.round(node.height),
                selected: selectedNodeIds.includes(node.id) ? t('stage.nodeList.selectedSuffix') : '',
              })}
              onFocus={() => {
                setFocusedNodeId(node.id)
                const canvas = canvasRef.current
                const container = containerRef.current
                if (!canvas || !container) return
                setCanvasViewport(calculateRevealViewport(
                  { width: container.clientWidth, height: container.clientHeight },
                  [calculateNodeBounds(node)],
                  viewportFromCanvas(canvas),
                ))
              }}
              onBlur={() => setFocusedNodeId((current) => current === node.id ? undefined : current)}
              onClick={() => onSelectNodes([node.id])}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onSelectNodes([node.id])
                } else if (event.key === 'Delete' || event.key === 'Backspace') {
                  event.preventDefault()
                  onSelectNodes([node.id])
                  onDeleteSelection()
                }
              }}
            >
              {nodeLabel(node, generations)}
            </button>
          </li>
        ))}
      </ul>
      {focusRingStyle && <div className="free-canvas-focus-ring" style={focusRingStyle} aria-hidden="true" />}
      {dropActive && <div className="free-canvas-dropzone" aria-hidden="true"><span>{t('stage.dropzone')}</span></div>}

      {scene.nodes.length === 0 && emptyState && <div className="free-canvas-empty-slot">{emptyState}</div>}
      {layersOpen && <div className="free-canvas-layers" role="group" aria-label={t('stage.layers.title')}>
        <div className="free-canvas-layers-head">
          <span>{t('stage.layers.title')}</span>
          <span className="free-canvas-layers-count">{layerItems.length}</span>
          <Button
            size="small"
            type="text"
            icon={<CloseOutlined />}
            onClick={() => setLayersOpen(false)}
            aria-label={t('stage.layers.closeAria')}
          />
        </div>
        {layerItems.length === 0
          ? <p className="free-canvas-layers-empty">{t('stage.layers.empty')}</p>
          : <ul>
            {layerItems.map((item) => {
              const selected = selectedNodeIds.includes(item.id)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`free-canvas-layer${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    aria-label={t('stage.layers.itemAria', {
                      name: item.name,
                      meta: item.meta,
                      selected: selected ? t('stage.nodeList.selectedSuffix') : '',
                    })}
                    onClick={(event) => {
                      if (event.shiftKey) toggleLayerNode(item.id)
                      else onSelectNodes([item.id])
                      revealNode(item.id)
                    }}
                    onFocus={() => { setFocusedNodeId(item.id); revealNode(item.id) }}
                    onBlur={() => setFocusedNodeId((current) => current === item.id ? undefined : current)}
                    onKeyDown={(event) => {
                      if (event.key === 'Delete' || event.key === 'Backspace') {
                        event.preventDefault()
                        onSelectNodes([item.id])
                        onDeleteSelection()
                      }
                    }}
                  >
                    <span className="free-canvas-layer-thumb" aria-hidden="true">
                      {item.thumbnail ? <img src={item.thumbnail} alt="" /> : LAYER_ICONS[item.kind]}
                    </span>
                    <span className="free-canvas-layer-copy">
                      <strong>{item.name}</strong>
                      <span>{item.meta}</span>
                    </span>
                    {item.broken && <WarningFilled className="free-canvas-layer-broken" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>}
      </div>}

      <div className="free-canvas-stage-chrome">
        <div
          className={`free-canvas-help${hintDismissed && !hintHovered ? ' is-dismissed' : ''}`}
          onMouseEnter={() => setHintHovered(true)}
          onMouseLeave={() => setHintHovered(false)}
          aria-hidden={hintDismissed && !hintHovered}
        >
          <span className="free-canvas-help-desktop">{t('stage.help.desktop')}</span>
          <span className="free-canvas-help-touch">{t('stage.help.touch')}</span>
        </div>
        {children}
      </div>
      {mediaErrorCount > 0 && <div className="free-canvas-media-error" role="status">
        {t('stage.media.partialError')}
        <Button size="small" onClick={reloadMedia}>{t('stage.media.reload')}</Button>
      </div>}
      {selectedImage && nodeActionStyle && (
        <div className="free-canvas-selection-row" style={nodeActionStyle}>
          <div className="free-canvas-node-actions" aria-label={t('stage.imageActions.aria')}>
            <Tooltip title={variationEnabled ? t('stage.imageActions.variationTooltip') : t('stage.imageActions.variationDisabled')}>
              <span>
                <Button
                  size="small"
                  type="text"
                  icon={<BranchesOutlined />}
                  disabled={generationActive || !variationEnabled}
                  onClick={() => onNodeGenerationAction('variation', selectedImage.id)}
                >
                  {t('stage.imageActions.variation')}
                </Button>
              </span>
            </Tooltip>
            <span className="free-canvas-node-actions-divider" />
            <Tooltip title={imageToVideoEnabled ? t('stage.imageActions.imageToVideoTooltip') : t('stage.imageActions.videoUnavailable', { status: capabilityAvailabilityLabel(imageToVideoState) })}>
              <span><Button
                size="small"
                type="text"
                icon={<VideoCameraAddOutlined />}
                disabled={generationActive || !imageToVideoEnabled}
                onClick={() => onNodeGenerationAction('image-to-video', selectedImage.id)}
              >{t('stage.imageActions.imageToVideo')}</Button></span>
            </Tooltip>
            <span className="free-canvas-node-actions-divider" />
            <ZOrderMenu onReorder={onReorderSelection} disabled={generationActive} />
            <span className="free-canvas-node-actions-divider" />
            <Tooltip title={t('stage.imageActions.deleteTooltip')}>
              <span>
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={generationActive || !canDeleteSelected}
                  onClick={onDeleteSelection}
                >
                  {t('stage.imageActions.delete')}
                </Button>
              </span>
            </Tooltip>
          </div>
        </div>
      )}
      {selectionActionStyle && (
        <div className="free-canvas-selection-row" style={selectionActionStyle}>
          <div className="free-canvas-node-actions" aria-label={t('selectionSummary.aria')}>
            <span className="free-canvas-selection-count">{t('selectionSummary.selectedCount', { count: selectedNodes.length })}</span>
            <span className="free-canvas-node-actions-divider" />
            <Tooltip title={canDuplicateSelection ? t('selectionSummary.duplicateTooltip') : selectionBlockedReason ?? t('selectionSummary.duplicateBlocked')}>
              <span>
                <Button
                  size="small"
                  type="text"
                  icon={<CopyOutlined />}
                  disabled={generationActive || !canDuplicateSelection}
                  onClick={onDuplicateSelection}
                >{t('selectionSummary.duplicate')}</Button>
              </span>
            </Tooltip>
            <span className="free-canvas-node-actions-divider" />
            <ZOrderMenu onReorder={onReorderSelection} disabled={generationActive} />
            <span className="free-canvas-node-actions-divider" />
            <Tooltip title={canDeleteSelection ? t('selectionSummary.deleteTooltip') : selectionBlockedReason ?? t('selectionSummary.deleteBlocked')}>
              <span>
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={generationActive || !canDeleteSelection}
                  onClick={onDeleteSelection}
                >{t('selectionSummary.delete')}</Button>
              </span>
            </Tooltip>
          </div>
        </div>
      )}
      <div className="free-canvas-toolbar" aria-label={t('stage.toolbar.aria')}>
        <Tooltip title={t('stage.toolbar.undoTooltip')}><Button type="text" icon={<UndoOutlined />} disabled={!canUndo} onClick={onUndo} aria-label={t('stage.toolbar.undo')} /></Tooltip>
        <Tooltip title={t('stage.toolbar.redoTooltip')}><Button type="text" icon={<RedoOutlined />} disabled={!canRedo} onClick={onRedo} aria-label={t('stage.toolbar.redo')} /></Tooltip>
        <span className="free-canvas-toolbar-divider" />
        {singleSelected?.type === 'video' && (
          <>
            {onUseVideoReference && <Button type="text" icon={<VideoCameraAddOutlined />} disabled={generationActive}
              onClick={() => onUseVideoReference(singleSelected.id)}>{t('stage.toolbar.useAsReference')}</Button>}
            {onReuseVideoReplication && <Tooltip title={replicationSourceSummary}>
              <Button type="text" disabled={generationActive} onClick={onReuseVideoReplication}>{t('stage.toolbar.reuseSettings')}</Button>
            </Tooltip>}
            <span className="free-canvas-toolbar-divider" />
            <Tooltip title={selectedVideo?.paused ? t('stage.toolbar.playVideo') : t('stage.toolbar.pauseVideo')}>
              <Button
                type="text"
                icon={selectedVideo?.paused ? <CaretRightOutlined /> : <PauseOutlined />}
                disabled={!selectedVideo}
                onClick={() => { void toggleVideo(singleSelected.id) }}
                aria-label={selectedVideo?.paused ? t('stage.toolbar.playVideo') : t('stage.toolbar.pauseVideo')}
              />
            </Tooltip>
            <Tooltip title={selectedVideo?.muted ? t('stage.toolbar.unmute') : t('stage.toolbar.mute')}>
              <Button
                type="text"
                icon={selectedVideo?.muted ? <AudioMutedOutlined /> : <SoundOutlined />}
                disabled={!selectedVideo}
                onClick={() => toggleVideoMuted(singleSelected.id)}
                aria-label={selectedVideo?.muted ? t('stage.toolbar.unmute') : t('stage.toolbar.mute')}
              />
            </Tooltip>
          </>
        )}
        <span className="free-canvas-toolbar-divider" />
        <Tooltip title={layersOpen ? t('stage.toolbar.closeLayers') : t('stage.toolbar.layersTooltip')}>
          <Button
            type="text"
            icon={<UnorderedListOutlined />}
            className={layersOpen ? 'is-active' : undefined}
            aria-pressed={layersOpen}
            onClick={() => setLayersOpen((value) => !value)}
            aria-label={t('stage.layers.title')}
          />
        </Tooltip>
        <span className="free-canvas-toolbar-divider" />
        <Tooltip title={t('stage.toolbar.zoomOut')}><Button type="text" icon={<MinusOutlined />} onClick={() => zoomBy(0.8)} aria-label={t('stage.toolbar.zoomOutAria')} /></Tooltip>
        <span className="free-canvas-zoom-label">{Math.round(viewport.zoom * 100)}%</span>
        <Tooltip title={t('stage.toolbar.zoomIn')}><Button type="text" icon={<PlusOutlined />} onClick={() => zoomBy(1.25)} aria-label={t('stage.toolbar.zoomInAria')} /></Tooltip>
        <Tooltip title={t('stage.toolbar.fitToSceneTooltip')}><Button type="text" icon={<ExpandOutlined />} onClick={fitToScene} aria-label={t('stage.toolbar.fitToScene')} /></Tooltip>
        <span className="free-canvas-toolbar-divider" />
        <Tooltip
          title={
            singleSelected?.type === 'generation'
              ? (isSelectedTerminalGeneration ? t('stage.toolbar.deletePlaceholder') : t('stage.toolbar.deletePlaceholderBlocked'))
              : selectedNodes.length > 1
                ? (canDeleteSelection ? t('stage.toolbar.deleteSelected') : selectionBlockedReason ?? t('selectionSummary.deleteBlocked'))
                : t('stage.toolbar.deleteSelected')
          }
        >
          <Button type="text" danger icon={<DeleteOutlined />} disabled={!deletableSelection} onClick={onDeleteSelection} aria-label={t('stage.toolbar.deleteNodes')} />
        </Tooltip>
      </div>
    </div>
  )
})

export default FreeCanvasStage
