// @vitest-environment jsdom
import { ActiveSelection, Canvas, FabricText, Group, Line, Point, Rect, util } from 'fabric'
import { describe, expect, it } from 'vitest'
import { freeOutpaintDisplayScale, modelSizeFromDisplay } from '@/pages/ImageWorkstation/utils/outpaintGeometry'

describe('Fabric v7 几何与默认原点兼容', () => {
  it('显式指定 originX/originY 为 left/top 时，Rect 包围盒与坐标不变', () => {
    const rect = new Rect({
      left: 100,
      top: 50,
      originX: 'left',
      originY: 'top',
      width: 200,
      height: 80,
      strokeWidth: 0,
    })
    expect(rect.getXY()).toEqual({ x: 100, y: 50 })
    const box = rect.getBoundingRect()
    expect(box.left).toBeCloseTo(100, 3)
    expect(box.top).toBeCloseTo(50, 3)
    expect(box.width).toBeCloseTo(200, 3)
    expect(box.height).toBeCloseTo(80, 3)
  })

  it('Line([x1, y1, x2, y2]) 在 v7 默认 center 原点下仍精确落在端点区间内', () => {
    const cases = [
      { coords: [10, 20, 110, 20] as [number, number, number, number], left: 10, top: 20, width: 100, height: 0 },
      { coords: [40, 15, 40, 115] as [number, number, number, number], left: 40, top: 15, width: 0, height: 100 },
      { coords: [10, 20, 110, 70] as [number, number, number, number], left: 10, top: 20, width: 100, height: 50 },
    ]
    for (const item of cases) {
      const line = new Line(item.coords, { strokeWidth: 0 })
      const box = line.getBoundingRect()
      expect(box.left).toBeCloseTo(item.left, 3)
      expect(box.top).toBeCloseTo(item.top, 3)
      expect(box.width).toBeCloseTo(item.width, 3)
      expect(box.height).toBeCloseTo(item.height, 3)
    }
  })

  it('Group 显式 left/top 时保持左上角定位', () => {
    const background = new Rect({
      left: 0,
      top: 0,
      originX: 'left',
      originY: 'top',
      width: 240,
      height: 160,
      strokeWidth: 0,
    })
    const label = new FabricText('Generating', {
      left: 120,
      top: 80,
      originX: 'center',
      originY: 'center',
      fontSize: 16,
    })
    const group = new Group([background, label], {
      left: 120,
      top: 80,
      originX: 'left',
      originY: 'top',
    })
    expect(group.getXY().x).toBeCloseTo(120, 3)
    expect(group.getXY().y).toBeCloseTo(80, 3)
    const box = group.getBoundingRect()
    expect(box.left).toBeCloseTo(120, 2)
    expect(box.top).toBeCloseTo(80, 2)
  })

  it('ActiveSelection 移动后退出多选，子对象保留 left/top 原点与平移后坐标', () => {
    const element = document.createElement('canvas')
    const canvas = new Canvas(element, { width: 800, height: 600 })
    const first = new Rect({ left: 100, top: 60, originX: 'left', originY: 'top', width: 80, height: 40, strokeWidth: 0 })
    const second = new Rect({ left: 260, top: 180, originX: 'left', originY: 'top', width: 100, height: 60, strokeWidth: 0 })
    canvas.add(first, second)

    const selection = new ActiveSelection([first, second], { canvas })
    canvas.setActiveObject(selection)
    selection.set({ left: (selection.left ?? 0) + 30, top: (selection.top ?? 0) + 40 })
    selection.setCoords()
    canvas.discardActiveObject()

    expect(first.originX).toBe('left')
    expect(first.originY).toBe('top')
    expect(second.originX).toBe('left')
    expect(second.originY).toBe('top')
    expect(first.getXY().x).toBeCloseTo(130, 3)
    expect(first.getXY().y).toBeCloseTo(100, 3)
    expect(second.getXY().x).toBeCloseTo(290, 3)
    expect(second.getXY().y).toBeCloseTo(220, 3)
    void canvas.dispose()
  })

  it('在 object:modified 中不调用 discardActiveObject，用 calcTransformMatrix 读取 ActiveSelection 子对象不爆栈且坐标精确', () => {
    const element = document.createElement('canvas')
    const canvas = new Canvas(element, { width: 1000, height: 800 })
    const first = new Rect({ left: 100, top: 80, originX: 'left', originY: 'top', width: 200, height: 100, scaleX: 0.5, scaleY: 0.5, angle: 15, strokeWidth: 0 })
    const second = new Rect({ left: 320, top: 140, originX: 'left', originY: 'top', width: 120, height: 90, scaleX: 1, scaleY: 1, angle: 0, strokeWidth: 0 })
    canvas.add(first, second)

    const selection = new ActiveSelection([first, second], { canvas })
    canvas.setActiveObject(selection)
    selection.set({ left: (selection.left ?? 0) + 75, top: (selection.top ?? 0) - 30, scaleX: 1.5, scaleY: 1.5, angle: 25 })
    selection.setCoords()

    const predicted: Array<{ x: number; y: number; width: number; height: number; angle: number }> = []
    canvas.on('object:modified', ({ target }) => {
      if (!(target instanceof ActiveSelection)) return
      for (const child of target.getObjects()) {
        const matrix = child.calcTransformMatrix()
        const topLeft = new Point(-child.width / 2, -child.height / 2).transform(matrix)
        const { scaleX, scaleY, angle } = util.qrDecompose(matrix)
        predicted.push({ x: topLeft.x, y: topLeft.y, width: child.width * scaleX, height: child.height * scaleY, angle })
      }
    })

    const internal = canvas as unknown as { _currentTransform: unknown; _finalizeCurrentTransform: () => void }
    internal._currentTransform = { target: selection, action: 'drag', actionPerformed: true }
    internal._finalizeCurrentTransform()
    internal._currentTransform = null

    expect(predicted).toHaveLength(2)
    expect(selection.size()).toBe(2)

    canvas.discardActiveObject()
    expect(canvas.getActiveObject()).toBeUndefined()

    expect(predicted[0].x).toBeCloseTo(first.getXY().x, 3)
    expect(predicted[0].y).toBeCloseTo(first.getXY().y, 3)
    expect(predicted[0].width).toBeCloseTo(first.getScaledWidth(), 3)
    expect(predicted[0].height).toBeCloseTo(first.getScaledHeight(), 3)
    expect(predicted[0].angle).toBeCloseTo(first.angle, 3)

    expect(predicted[1].x).toBeCloseTo(second.getXY().x, 3)
    expect(predicted[1].y).toBeCloseTo(second.getXY().y, 3)
    expect(predicted[1].width).toBeCloseTo(second.getScaledWidth(), 3)
    expect(predicted[1].height).toBeCloseTo(second.getScaledHeight(), 3)
    expect(predicted[1].angle).toBeCloseTo(second.angle, 3)

    void canvas.dispose()
  })

  it('扩图边框按 width*scaleX / height*scaleY 换算像素，不受 strokeWidth=2 影响', () => {
    const displayScale = freeOutpaintDisplayScale(1239, 900, 1239, 900)
    const frame = new Rect({
      width: 1239 * displayScale,
      height: 900 * displayScale,
      strokeWidth: 2,
      scaleX: 1900 / 1239,
      scaleY: 1,
    })
    const size = modelSizeFromDisplay(frame.width * frame.scaleX, frame.height * frame.scaleY, displayScale)
    expect(size).toEqual({ width: 1900, height: 900 })
  })
})
