// @vitest-environment jsdom
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { create } from 'zustand'
import CanvasProjectRoute from './CanvasProjectRoute'
import { usePersistenceStore } from '@/editor/persistence/persistenceStore'
import { setPersistenceUser } from '@/editor/persistence/database'
import { useEditorStore } from '@/editor/store'
import { useUserStore } from '@/store/useUserStore'
import type { OpenProjectOptions } from '@/cloud/sync'

const mocks = vi.hoisted(() => ({ open: vi.fn(), resolve: vi.fn(), recovered: vi.fn(), unfinished: false }))
const useTestCloudStore = create(() => ({ busy: false }))
vi.mock('@/cloud/client', () => ({ authEnabled: true, cloudEnabled: true }))
vi.mock('@/cloud/sync', () => ({ openCloudProject: mocks.open, openLocalProject: mocks.open, resolveOpenProjectSource: mocks.resolve,
  useCloudStore: Object.assign((selector: (state: { busy: boolean }) => boolean) => useTestCloudStore(selector), { getState: () => useTestCloudStore.getState() }),
}))
vi.mock('@/editor/persistence/projectPersistence', () => ({ hasUnfinishedGeneration: () => mocks.unfinished }))
vi.mock('@/features/task-center/useRecoveredTask', () => ({ useRecoveredTask: mocks.recovered }))
vi.mock('@/features/task-center/TaskRecoveryPanel', () => ({ default: ({ tools }: { tools: readonly string[] }) => <p data-testid="recovery-tools">{tools.join(',')}</p> }))
vi.mock('@/pages/FreeCanvas', () => ({ default: () => <p>画布内容</p> }))

const OWNER = '11111111-1111-4111-8111-111111111111'
function Navigation() {
  const location = useLocation(), navigate = useNavigate()
  return <><output data-testid="canvas-url">{location.pathname + location.search}</output><button onClick={() => navigate('/dashboard')}>离开画布</button></>
}
function PhaseGate() {
  const phase = usePersistenceStore(state => state.phase), epoch = usePersistenceStore(state => state.epoch)
  return phase === 'loading' ? <p>恢复中</p> : <div key={epoch}><CanvasProjectRoute /></div>
}
function mount(id = '其他') {
  return render(<StrictMode><MemoryRouter initialEntries={[`/canvas/text-to-image?projectId=${id}&projectSource=local`]}><Navigation /><Routes>
    <Route path="/canvas/:mode" element={<PhaseGate />} /><Route path="/dashboard" element={<p>首页</p>} />
  </Routes></MemoryRouter></StrictMode>)
}
beforeEach(() => {
  mocks.open.mockReset(); mocks.resolve.mockReset(); mocks.resolve.mockResolvedValue('local'); mocks.unfinished = false
  setPersistenceUser(OWNER); useUserStore.setState({ userId: OWNER })
  usePersistenceStore.setState({ ownerId: OWNER, phase: 'ready', epoch: 0, writable: true, status: 'saved', cloud: undefined, error: undefined })
  useTestCloudStore.setState({ busy: false })
  useEditorStore.getState().createProject('当前画布')
})
afterEach(cleanup)

describe('首页画布入口保护', () => {
  it('继续当前项目立即回画布并消耗参数，不重新加载', async () => {
    mount(useEditorStore.getState().project!.id)
    await waitFor(() => expect(screen.getByText('画布内容')).toBeTruthy())
    expect(screen.getByTestId('canvas-url').textContent).toBe('/canvas/text-to-image')
    expect(mocks.open).not.toHaveBeenCalled()
  })

  it('未同步画布先确认，取消保留当前内容', async () => {
    mount()
    await waitFor(() => expect(screen.getByText('保留当前画布并打开其他项目？')).toBeTruthy())
    expect(screen.queryByText('画布内容')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    await waitFor(() => expect(screen.getByText('画布内容')).toBeTruthy())
    expect(mocks.open).not.toHaveBeenCalled()
    expect(useEditorStore.getState().project?.name).toBe('当前画布')
  })

  it.each(['未完成任务', '保存失败', '版本冲突', '无编辑权'] as const)('%s时阻止打开其他项目', async reason => {
    if (reason === '未完成任务') mocks.unfinished = true
    if (reason === '保存失败') usePersistenceStore.setState({ status: 'error' })
    if (reason === '版本冲突') usePersistenceStore.setState({ cloud: { revision: 2, pending: true, conflict: true } })
    if (reason === '无编辑权') usePersistenceStore.setState({ writable: false })
    mount()
    await waitFor(() => expect(screen.getByText('无法打开项目')).toBeTruthy())
    expect(mocks.open).not.toHaveBeenCalled()
  })

  it('严格模式只发起一次打开；离开页面会取消等待请求', async () => {
    useEditorStore.setState({ project: null })
    mocks.open.mockReturnValue(new Promise(() => undefined))
    mount()
    await waitFor(() => expect(mocks.open).toHaveBeenCalledTimes(1))
    const options = mocks.open.mock.calls[0][1] as OpenProjectOptions
    expect(options.signal?.aborted).toBe(false)
    fireEvent.click(screen.getByText('离开画布'))
    expect(options.signal?.aborted).toBe(true)
  })

  it('持久化切换阶段卸载入口不会取消正在提交的事务，完成后回新画布', async () => {
    useEditorStore.setState({ project: null })
    let finish!: () => void
    mocks.open.mockImplementation(async (_id: string, options: OpenProjectOptions) => {
      options.onCommitStart?.()
      act(() => usePersistenceStore.setState({ phase: 'loading' }))
      await new Promise<void>(done => { finish = done })
      expect(options.signal?.aborted).toBe(false)
      useEditorStore.getState().createProject('其他')
      useEditorStore.setState(state => ({ project: { ...state.project!, id: '其他' } }))
      usePersistenceStore.setState({ phase: 'ready', epoch: 1 })
    })
    mount()
    await waitFor(() => expect(screen.getByText('恢复中')).toBeTruthy())
    await act(async () => { finish(); await Promise.resolve() })
    await waitFor(() => expect(screen.getByText('画布内容')).toBeTruthy())
    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('canvas-url').textContent).toBe('/canvas/text-to-image')
  })

  it('本机存档存在且当前画布未同步：先确认，再打开本机项目', async () => {
    mount()
    await waitFor(() => expect(screen.getByText('保留当前画布并打开其他项目？')).toBeTruthy())
    expect(mocks.open).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('保留存档并打开'))
    await waitFor(() => expect(mocks.open).toHaveBeenCalledTimes(1))
    expect(mocks.open.mock.calls[0][0]).toBe('其他')
  })

  it('本机缺失但云端存在：先确认，再按云端打开', async () => {
    mocks.resolve.mockResolvedValue('cloud')
    mount()
    await waitFor(() => expect(screen.getByText('保留当前画布并打开其他项目？')).toBeTruthy())
    fireEvent.click(screen.getByText('保留存档并打开'))
    await waitFor(() => expect(mocks.open).toHaveBeenCalledTimes(1))
  })

  it('本机缺失但云端存在且当前画布为空：直接打开，无确认', async () => {
    useEditorStore.setState({ project: null })
    mocks.resolve.mockResolvedValue('cloud')
    mount()
    await waitFor(() => expect(mocks.open).toHaveBeenCalledTimes(1))
    expect(screen.queryByText('保留存档并打开')).toBeNull()
  })

  it('本机缺失且云端不存在：不出现保留存档确认，普通入口提示存档缺失', async () => {
    mocks.resolve.mockResolvedValue('missingLocal')
    mount()
    await waitFor(() => expect(screen.getByText('本机没有这个画布的存档')).toBeTruthy())
    expect(screen.queryByText('保留存档并打开')).toBeNull()
    expect(screen.queryByText('在当前画布中恢复任务')).toBeNull()
    expect(screen.getByText('返回当前画布')).toBeTruthy()
    expect(mocks.open).not.toHaveBeenCalled()
  })

  it('云端探测失败（非 404）进入错误并可重试', async () => {
    mocks.resolve.mockRejectedValueOnce(new Error('服务异常')).mockResolvedValue('cloud')
    mount()
    await waitFor(() => expect(screen.getByText('服务异常')).toBeTruthy())
    fireEvent.click(screen.getByText('重试打开'))
    await waitFor(() => expect(screen.getByText('保留当前画布并打开其他项目？')).toBeTruthy())
  })
})

describe('任务入口缺本机存档', () => {
  const TASK = 'image_job:22222222-2222-4222-8222-222222222222'
  const entry = `/canvas/text-to-image?projectId=其他&projectSource=local&sceneId=场景&task=${TASK}`
  function mountTask(tool = 'text-to-video') {
    mocks.recovered.mockReturnValue({ data: { task: { tool, origin: { entry: 'canvas', tool, projectId: '其他', projectSource: 'local', sceneId: '场景' } } } })
    return render(<MemoryRouter initialEntries={[entry]}><Navigation /><Routes>
      <Route path="/canvas/:mode" element={<PhaseGate />} /></Routes></MemoryRouter>)
  }
  it('本机和云端都没有：不弹保留存档，主按钮跳转到当前画布独立恢复', async () => {
    mocks.resolve.mockResolvedValue('missingLocal')
    mountTask()
    await waitFor(() => expect(screen.getByText('本机没有这个画布的存档')).toBeTruthy())
    expect(screen.queryByText('保留存档并打开')).toBeNull()
    expect(screen.getByText('返回当前画布')).toBeTruthy()
    expect(screen.getByTestId('recovery-tools').textContent).toContain('video-replication')
    fireEvent.click(screen.getByText('在当前画布中恢复任务'))
    await waitFor(() => expect(screen.getByText('画布内容')).toBeTruthy())
    const url = new URL(screen.getByTestId('canvas-url').textContent!, 'https://x.invalid')
    expect(url.searchParams.get('task')).toBe(TASK)
    expect(url.searchParams.get('taskTarget')).toBe('current')
    for (const key of ['projectId', 'projectSource', 'sceneId']) expect(url.searchParams.has(key)).toBe(false)
  })
  it('video-replication 画布任务被入口接纳并进入打开流程', async () => {
    mountTask('video-replication')
    await waitFor(() => expect(screen.getByText('保留当前画布并打开其他项目？')).toBeTruthy())
    expect(mocks.resolve).toHaveBeenCalledWith('其他', 'local', expect.objectContaining({ expectedUserId: OWNER }))
  })
})
