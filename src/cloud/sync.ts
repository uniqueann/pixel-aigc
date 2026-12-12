import { create } from 'zustand'
import { i18n } from '@/i18n'
import { projectWriteSchema, type CloudProject, type ProjectWrite } from '../../shared/cloud'
import { authEnabled, cloudEnabled, CloudError, cloudRequest } from './client'
import { accessAssets, assetPlaceholder, hydrateAssets, uploadCloudImage } from './assets'
import { useEditorStore } from '@/editor/store'
import { usePersistenceStore } from '@/editor/persistence/persistenceStore'
import { currentSnapshot, flushProject, hasUnfinishedGeneration, replaceSnapshot, updateRuntimeAssetAccess } from '@/editor/persistence/projectPersistence'
import { blobFromImageSource } from '@/features/image-workstation/download'
import { parseSnapshot, persistableSnapshot } from '@/editor/persistence/snapshot'
import { persistenceScope, readSavedProjectSnapshot, saveConflictSnapshot } from '@/editor/persistence/database'
import { useUserStore } from '@/store/useUserStore'
import type { ProjectSnapshot } from '@/editor/persistence/types'

export const useCloudStore = create<{ busy: boolean; interacting: boolean; error?: string; status: string }>(() => ({
  interacting: false,
  busy: false,
  status: i18n.t('auth:cloudSync.notSynced'),
}))
let running: Promise<void> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
function inputOf(snapshot: ProjectSnapshot): ProjectWrite {
  const drafts = { ...snapshot.drafts }
  delete drafts.videoReplication
  return projectWriteSchema.parse({ name: snapshot.project.name.trim() || i18n.t('nav:projectHeader.untitledCanvas'), document: snapshot.project.document, drafts, schemaVersion: 1 })
}
const fingerprint = (snapshot: ProjectSnapshot) => JSON.stringify(inputOf(snapshot))
export interface OpenProjectOptions { expectedUserId?: string; signal?: AbortSignal; onCommitStart?: () => void }

/** 本机和云端打开共用保存、并发、取消和归属检查。 */
async function openProject(id: string, source: 'local' | 'cloud', options?: OpenProjectOptions) {
  const ownerId = options?.expectedUserId ?? persistenceScope()
  const check = () => {
    options?.signal?.throwIfAborted()
    const projectOwner = usePersistenceStore.getState().ownerId
    if (persistenceScope() !== ownerId || (projectOwner !== undefined && projectOwner !== ownerId)
      || (authEnabled && useUserStore.getState().userId !== ownerId)) throw new Error(i18n.t('auth:cloudSync.accountSwitchedOpen'))
  }
  const current = () => useEditorStore.getState().project ? JSON.stringify(persistableSnapshot(currentSnapshot())) : undefined
  check()
  if (useCloudStore.getState().busy) throw new Error(i18n.t('auth:cloudSync.waitForSync'))
  if (!usePersistenceStore.getState().writable) throw new Error(i18n.t('auth:cloudSync.needEditAccess'))
  useCloudStore.setState({ busy: true })
  clearTimeout(timer)
  try {
    if (hasUnfinishedGeneration()) throw new Error(i18n.t('auth:cloudSync.unfinishedTasks'))
    await flushProject()
    check()
    const before = current()
    const requestOptions = { signal: options?.signal, expectedUserId: authEnabled ? ownerId : undefined }
    let snapshot: ProjectSnapshot
    if (source === 'local') {
      const raw = await readSavedProjectSnapshot(id, ownerId)
      check()
      if (!raw) throw new Error(i18n.t('auth:cloudSync.localSnapshotMissing'))
      snapshot = parseSnapshot(raw)
      if (snapshot.project.id !== id) throw new Error(i18n.t('auth:cloudSync.localSnapshotMismatch'))
    } else {
      const remote = await cloudRequest<CloudProject>(`/projects/${encodeURIComponent(id)}`, 'GET', undefined, requestOptions)
      check()
      if (remote.id !== id) throw new Error(i18n.t('auth:cloudSync.cloudProjectMismatch'))
      snapshot = {
        schemaVersion: 1, cloud: { revision: remote.revision, pending: false }, drafts: remote.drafts, recoveries: {},
        project: { id: remote.id, name: remote.name, document: remote.document, createdAt: remote.createdAt, updatedAt: remote.updatedAt, generations: {},
          assets: Object.fromEntries(remote.assets.map(asset => [asset.id, { ...asset, url: assetPlaceholder(asset.id), storage: { provider: 'r2' as const, objectKey: asset.objectKey, projectId: id } }])) },
      }
    }
    const hydrated = await hydrateAssets(snapshot, requestOptions)
    check()
    if (current() !== before) throw new Error(i18n.t('auth:cloudSync.changedDuringLoad'))
    options?.onCommitStart?.()
    await replaceSnapshot(hydrated, { signal: options?.signal, expectedScope: ownerId })
    useCloudStore.setState({ error: undefined, status: source === 'cloud' ? i18n.t('auth:cloudSync.cloudSaved') : i18n.t('auth:cloudSync.localRestored') })
  } finally { useCloudStore.setState({ busy: false }) }
}
export type OpenProjectTarget = 'local' | 'cloud' | 'missingLocal'

/**
 * 打开前预检：本机存档存在则用本机；缺失时回退到同 ID 云端项目（任务提交后才同步的画布）。
 * 本机缺失且云端 404 或未启用时返回 missingLocal，由界面给出专门提示而不是误导性的保留存档确认。
 */
export async function resolveOpenProjectSource(id: string, source: 'local' | 'cloud', options?: OpenProjectOptions): Promise<OpenProjectTarget> {
  if (source === 'cloud') return 'cloud'
  const ownerId = options?.expectedUserId ?? persistenceScope()
  const check = () => {
    options?.signal?.throwIfAborted()
    if (persistenceScope() !== ownerId || (authEnabled && useUserStore.getState().userId !== ownerId)) throw new Error(i18n.t('auth:cloudSync.accountSwitchedOpen'))
  }
  check()
  const raw = await readSavedProjectSnapshot(id, ownerId)
  check()
  if (raw) return 'local'
  if (!cloudEnabled) return 'missingLocal'
  try {
    const remote = await cloudRequest<CloudProject>(`/projects/${encodeURIComponent(id)}`, 'GET', undefined, { signal: options?.signal, expectedUserId: authEnabled ? ownerId : undefined })
    check()
    return remote.id === id ? 'cloud' : 'missingLocal'
  } catch (error) {
    check()
    if (error instanceof CloudError && error.status === 404) return 'missingLocal'
    throw error
  }
}
export const openCloudProject = (id: string, options?: OpenProjectOptions) => openProject(id, 'cloud', options)
export const openLocalProject = (id: string, options?: OpenProjectOptions) => openProject(id, 'local', options)
async function createRemote(snapshot: ProjectSnapshot) {
  const input = inputOf(snapshot)
  const remote = await cloudRequest<CloudProject>('/projects', 'POST', { ...input, id: snapshot.project.id,
    document: { ...input.document, scenes: input.document.scenes.map(scene => ({ ...scene, nodes: scene.nodes.filter(n => n.type === 'text' || n.type === 'shape') })) },
    drafts: { ...input.drafts, derived: undefined },
  })
  return remote.revision
}
async function syncOnce() {
  if (!cloudEnabled || !useEditorStore.getState().project) return
  if (usePersistenceStore.getState().cloud?.conflict) throw new Error(i18n.t('auth:cloudSync.resolveConflictFirst'))
  if (hasUnfinishedGeneration()) throw new Error(i18n.t('auth:cloudSync.finishLocalTasksFirst'))
  const snapshot = currentSnapshot(), id = snapshot.project.id
  let revision = snapshot.cloud?.revision
  if (!revision) {
    revision = await createRemote(snapshot)
    usePersistenceStore.setState({ cloud: { revision, pending: true } })
    await flushProject()
  }
  // 按素材 ID 重试，上传完成后立即落本地盘；中断迁移不会重复创建素材。
  const referenced = new Set(snapshot.project.document.scenes.flatMap(scene => scene.nodes.flatMap(node => 'assetId' in node ? [node.assetId] : [])))
  if (snapshot.drafts.derived) referenced.add(snapshot.drafts.derived.sourceAssetId)
  for (const asset of Object.values(snapshot.project.assets)) {
    if (!referenced.has(asset.id)) continue
    if (asset.storage?.projectId === id) continue
    if (asset.type !== 'image') throw new Error(i18n.t('auth:cloudSync.assetNotSupportedCloud', { name: asset.name }))
    try {
      const sourceUrl = asset.storage ? (await accessAssets(asset.storage.projectId, [asset.id]))[0].url : asset.url
      const blob = asset.objectKey
        ? await blobFromImageSource(sourceUrl, asset.objectKey)
        : await (async () => {
          const response = await fetch(sourceUrl, { signal: AbortSignal.timeout(30000) })
          if (!response.ok) throw new Error(i18n.t('auth:cloudSync.readFailed'))
          return response.blob()
        })()
      const file = new File([blob], asset.name, { type: blob.type || asset.mimeType })
      const uploaded = await uploadCloudImage(id, asset.id, file)
      const [access] = await accessAssets(id, [asset.id])
      const updated = { ...asset, ...uploaded, url: access.url, accessExpiresAt: access.expiresAt, missing: false,
        source: asset.source,
        storage: { provider: 'r2' as const, objectKey: uploaded.objectKey, projectId: id } }
      if (useEditorStore.getState().project?.id !== id) throw new Error(i18n.t('auth:cloudSync.projectSwitched'))
      useEditorStore.getState().registerAsset(updated)
      await flushProject()
    } catch (error) {
      const live = useEditorStore.getState().project?.assets[asset.id]
      if (live && !live.storage) useEditorStore.getState().registerAsset({ ...live, missing: true })
      const failure = new Error(i18n.t('auth:cloudSync.uploadFailed', {
        name: asset.name,
        reason: error instanceof Error ? error.message : i18n.t('auth:cloudSync.assetUnavailable'),
      }))
      Object.defineProperty(failure, 'cause', { value: error })
      throw failure
    }
  }
  // 完整生成历史留在本地与 JSON；云端只接收图片、布局和表单草稿。
  const current = currentSnapshot()
  const input = inputOf(current)
  if (input.document.scenes.some(scene => scene.nodes.some(node => node.type === 'generation')))
    throw new Error(i18n.t('auth:cloudSync.finishLocalTasksFirst'))
  const sentFingerprint = fingerprint(current)
  try {
    const response = await cloudRequest<{ revision: number }>(`/projects/${encodeURIComponent(id)}`, 'PUT', { ...input, baseRevision: revision })
    usePersistenceStore.setState({ cloud: { revision: response.revision, pending: fingerprint(currentSnapshot()) !== sentFingerprint } })
    useCloudStore.setState({ error: undefined, status: i18n.t('auth:cloudSync.cloudSaved') })
    await flushProject()
  } catch (error) {
    if (error instanceof CloudError && error.status === 409) {
      await saveConflictSnapshot(persistableSnapshot(currentSnapshot()))
      usePersistenceStore.setState({ cloud: { revision, pending: true, conflict: true } })
      await flushProject()
      useCloudStore.setState({ status: i18n.t('auth:cloudToolbar.conflict') })
    }
    throw error
  }
}
export function syncProject(): Promise<void> {
  if (running) return running
  if (useCloudStore.getState().busy) return Promise.reject(new Error(i18n.t('auth:cloudSync.waitForSync')))
  clearTimeout(timer)
  useCloudStore.setState({ busy: true, status: i18n.t('auth:cloudSync.syncing'), error: undefined })
  running = syncOnce().catch(error => {
    useCloudStore.setState({
      error: error instanceof Error ? error.message : i18n.t('auth:cloudSync.syncFailed'),
      status: usePersistenceStore.getState().cloud?.conflict ? i18n.t('auth:cloudToolbar.conflict') : i18n.t('auth:cloudSync.notSynced'),
    })
    throw error
  }).finally(() => { running = undefined; useCloudStore.setState({ busy: false }) })
  return running
}
export async function forkLocalProject() {
  if (useCloudStore.getState().busy) throw new Error(i18n.t('auth:cloudSync.waitForSync'))
  const original = currentSnapshot()
  await saveConflictSnapshot(persistableSnapshot(original))
  const copy = await hydrateAssets(original)
  copy.project.id = crypto.randomUUID()
  copy.project.name = `${copy.project.name.slice(0, 80)}${i18n.t('common:actions.copySuffix')}`
  copy.cloud = undefined
  // 源项目私有素材通过当前用户的短期地址复制到新项目，不跨项目共享对象。
  copy.recoveries = Object.fromEntries(Object.entries(copy.recoveries).map(([key, record]) => [key, { ...record, projectId: copy.project.id }]))
  await replaceSnapshot(copy)
  await syncProject()
}
export async function refreshAssetAccess() {
  const project = useEditorStore.getState().project
  if (!project || useCloudStore.getState().busy) return
  const ids = Object.values(project.assets).filter(a => a.storage && (!a.accessExpiresAt || a.accessExpiresAt - Date.now() < 180000)).map(a => a.id)
  if (!ids.length) return
  const access = await accessAssets(project.id, ids)
  if (useEditorStore.getState().project?.id !== project.id) return
  updateRuntimeAssetAccess(access)
}
let booted = false
export function startCloudSync() {
  const schedule = () => {
    clearTimeout(timer)
    if (useCloudStore.getState().interacting) return
    if (!usePersistenceStore.getState().cloud?.pending || usePersistenceStore.getState().cloud?.conflict) return
    timer = setTimeout(() => { void syncProject().catch(() => undefined) }, 2000)
  }
  const unsubscribeEditor = useEditorStore.subscribe(schedule)
  const unsubscribePersistence = usePersistenceStore.subscribe((state, previous) => {
    if (state.drafts !== previous.drafts || state.cloud !== previous.cloud) schedule()
  })
  const online = () => { schedule(); void refreshAssetAccess().catch(() => undefined) }
  window.addEventListener('online', online)
  const interval = setInterval(() => {
    if (usePersistenceStore.getState().cloud?.pending) schedule()
    void refreshAssetAccess().catch(() => undefined)
  }, 60000)
  if (!booted) {
    booted = true
    const state = usePersistenceStore.getState()
    const id = useEditorStore.getState().project?.id
    if (id && state.cloud && !state.cloud.pending) void openCloudProject(id).catch(error => useCloudStore.setState({ error: String(error.message) }))
    else schedule()
  }
  return () => { unsubscribeEditor(); unsubscribePersistence(); clearInterval(interval); clearTimeout(timer); window.removeEventListener('online', online) }
}
