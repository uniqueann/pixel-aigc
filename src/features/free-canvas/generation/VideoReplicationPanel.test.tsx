// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { App } from 'antd'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HAPPY_WAN_REPLICATION_PROFILE, KLING_4_0_FLASH_REPLICATION_PROFILE, VIDEO_REPLICATION_PROFILE } from '@shared/video-models'
import { createImageAsset } from '@/editor/services/assetService'
import VideoReplicationPanel from './VideoReplicationPanel'

type Props = Parameters<typeof VideoReplicationPanel>[0]
const seedance = VIDEO_REPLICATION_PROFILE
const happyWan = HAPPY_WAN_REPLICATION_PROFILE
const kling = KLING_4_0_FLASH_REPLICATION_PROFILE

function panel(props: Partial<Props> = {}) {
  return <App><VideoReplicationPanel
    draft={{ ownerId: 'actor', prompt: '商品展示', ratio: '9:16', durationSeconds: 7 }}
    status={{ task: undefined, submitting: false, active: false, polling: false, preparationPhase: undefined,
      submissionError: undefined, protocolError: undefined, pollError: null, historySaved: false, historyError: undefined,
      retryHistory: vi.fn(), modifyParameters: vi.fn(), refetch: vi.fn() }}
    models={[seedance, happyWan, kling]} modelProfileId={seedance.id} cloud={false} locked={false} busy={false}
    preview="https://example.com/reference.mp4" referenceExpired={false}
    product={createImageAsset({ name: '新商品图', url: 'data:image/png;base64,aa', width: 720, height: 1280 })}
    productChoices={[]} referenceChoices={[]} credits={30}
    onChange={vi.fn()} onUploadImage={vi.fn()} onUploadVideo={vi.fn()} onGenerate={vi.fn()} onSelectVideo={vi.fn()} onReload={vi.fn()}
    {...props} /></App>
}

function generateButton() {
  return screen.getByRole<HTMLButtonElement>('button', { name: '生成复刻视频' })
}

afterEach(cleanup)

describe('视频复刻模型选择', () => {
  it('切换模型只更新模型字段，选中 HappyWan 时显示当次报价与参考片帧率要求', () => {
    const onChange = vi.fn()
    const { rerender } = render(panel({ onChange }))
    expect(screen.getByText('本次预计消耗 30 积分')).toBeTruthy()
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '视频复刻模型' }))
    fireEvent.click(screen.getByText(happyWan.label))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ modelProfileId: happyWan.id })

    rerender(panel({ modelProfileId: happyWan.id, credits: 120 }))
    expect(screen.getByText('本次预计消耗 120 积分')).toBeTruthy()
    expect(screen.getByText('HappyWan 参考视频需为 24–60 fps。')).toBeTruthy()
    expect(generateButton().disabled).toBe(false)
  }, 15_000)

  it('原选择停用时显示原模型并阻止生成，仍可手动切换', () => {
    const onChange = vi.fn()
    render(panel({ models: [seedance], modelProfileId: happyWan.id, onChange }))
    expect(screen.getByText(happyWan.label)).toBeTruthy()
    expect(screen.getByText('原视频模型暂不可用，请手动选择其他模型后生成。')).toBeTruthy()
    expect(generateButton().disabled).toBe(true)
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '视频复刻模型' }))
    fireEvent.click(screen.getByText(seedance.label))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ modelProfileId: seedance.id })
  })

  it('参考片帧率不符合 HappyWan 要求时显示原因并阻止生成', () => {
    render(panel({ modelProfileId: happyWan.id, referenceUnsupportedCode: 'VIDEO_REFERENCE_FRAME_RATE_UNSUPPORTED' }))
    expect(screen.getByText('HappyWan 需要 24–60 fps 的参考视频，请更换参考视频或改选模型。')).toBeTruthy()
    expect(generateButton().disabled).toBe(true)
  })

  it('Kling 4.0 Flash 展示参考片提示与原生有声规格，不合规或停用时禁用生成', () => {
    const { rerender } = render(panel({ modelProfileId: kling.id, credits: 160 }))
    expect(screen.getByText('Kling 4.0 Flash 参考视频需为 3–15 秒、每边 700–4553 像素、23.9–60 fps。')).toBeTruthy()
    expect(screen.getByText('720p · 原生有声 · 每次生成 1 条')).toBeTruthy()
    expect(screen.getByText('本次预计消耗 160 积分')).toBeTruthy()
    expect(generateButton().disabled).toBe(false)

    rerender(panel({ modelProfileId: kling.id, referenceUnsupportedCode: 'VIDEO_REFERENCE_KLING_UNSUPPORTED' }))
    expect(screen.getByText('Kling 4.0 Flash 需要 3–15 秒、每边 700–4553 像素、23.9–60 fps 的参考视频，请更换参考视频或改选模型。')).toBeTruthy()
    expect(generateButton().disabled).toBe(true)

    rerender(panel({ models: [seedance], modelProfileId: kling.id }))
    expect(screen.getByText(kling.label)).toBeTruthy()
    expect(screen.getByText('720p · 原生有声 · 每次生成 1 条')).toBeTruthy()
    expect(screen.getByText('原视频模型暂不可用，请手动选择其他模型后生成。')).toBeTruthy()
    expect(generateButton().disabled).toBe(true)
  })
})
