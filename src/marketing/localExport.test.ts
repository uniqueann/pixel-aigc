// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  databaseOperation,
  saveConflictSnapshot,
  setPersistenceUser,
  writeCurrentSnapshot,
} from '@/editor/persistence/database'
import { parseSnapshot, persistableSnapshot } from '@/editor/persistence/snapshot'
import { defaultDrafts, type ProjectSnapshot } from '@/editor/persistence/types'
import {
  LEGACY_EXPORT_DB,
  readLocalProjectSnapshots,
  sanitizeExportFilename,
} from './localExport'

function makeSnapshot(options: {
  id: string
  name: string
  updatedAt: string
  cloud?: ProjectSnapshot['cloud']
}): ProjectSnapshot {
  const { id, name, updatedAt, cloud } = options
  return {
    schemaVersion: 1,
    ...(cloud ? { cloud } : {}),
    drafts: defaultDrafts(),
    recoveries: {},
    project: {
      id,
      name,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt,
      generations: {},
      assets: {
        [`asset-${id}`]: {
          id: `asset-${id}`,
          name: '主图',
          type: 'image',
          source: 'upload',
          createdAt: '2026-12-01T00:00:00.000Z',
          width: 100,
          height: 100,
          mimeType: 'image/png',
          url: 'data:image/png;base64,AAAA',
        },
      },
      document: {
        version: 1,
        activeSceneId: `scene-${id}`,
        scenes: [
          {
            id: `scene-${id}`,
            name: '画板 1',
            width: 800,
            height: 800,
            viewport: { zoom: 1, panX: 0, panY: 0 },
            nodes: [
              {
                id: `node-${id}`,
                type: 'image',
                assetId: `asset-${id}`,
                name: '主图图层',
                x: 10,
                y: 20,
                width: 100,
                height: 100,
                rotation: 0,
                opacity: 1,
                visible: true,
                locked: false,
                zIndex: 0,
              },
            ],
          },
        ],
      },
    },
  }
}

async function deleteLegacyDatabase(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(LEGACY_EXPORT_DB)
    req.onsuccess = () => resolve()
    req.onblocked = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

describe('旧域名 IndexedDB 本地项目导出器', () => {
  beforeEach(async () => {
    setPersistenceUser('export-test-reset')
    await deleteLegacyDatabase()
  })

  afterEach(async () => {
    setPersistenceUser('export-test-reset')
    await deleteLegacyDatabase()
  })

  it('数据库不存在时返回空列表且不留下空库', async () => {
    const before = await indexedDB.databases()
    expect(before.some(db => db.name === LEGACY_EXPORT_DB)).toBe(false)

    const result = await readLocalProjectSnapshots()
    expect(result).toEqual([])

    const after = await indexedDB.databases()
    expect(after.some(db => db.name === LEGACY_EXPORT_DB)).toBe(false)

    // 同步覆盖不支持 indexedDB.databases() 时的 oldVersion===0 回退路径
    const fallbackFactory = {
      open: indexedDB.open.bind(indexedDB),
      deleteDatabase: indexedDB.deleteDatabase.bind(indexedDB),
      cmp: indexedDB.cmp.bind(indexedDB),
    } as unknown as IDBFactory
    expect(await readLocalProjectSnapshots(fallbackFactory)).toEqual([])
    const afterFallback = await indexedDB.databases()
    expect(afterFallback.some(db => db.name === LEGACY_EXPORT_DB)).toBe(false)
  })

  it('安全规范化导出文件名', () => {
    expect(sanitizeExportFilename('产品:主图/V1?*')).toBe('产品_主图_V1__.pixel.json')
    expect(sanitizeExportFilename('   ', '-conflict')).toBe('untitled-project-conflict.pixel.json')
  })

  it('读取、去重并按风险优先级导出与 parseSnapshot 兼容的 .pixel.json', async () => {
    const localSnap = makeSnapshot({
      id: 'local-1',
      name: '仅本地:草稿',
      updatedAt: '2026-12-02T10:00:00.000Z',
    })
    const unsyncedSnap = makeSnapshot({
      id: 'unsynced-2',
      name: '待同步项目',
      updatedAt: '2026-12-03T10:00:00.000Z',
      cloud: { revision: 2, pending: true },
    })
    const syncedSnap = makeSnapshot({
      id: 'synced-3',
      name: '已同步云端',
      updatedAt: '2026-12-06T10:00:00.000Z',
      cloud: { revision: 4, pending: false },
    })
    const conflictSnap = makeSnapshot({
      id: 'unsynced-2',
      name: '待同步项目',
      updatedAt: '2026-12-04T10:00:00.000Z',
      cloud: { revision: 2, pending: true, conflict: true },
    })
    const legacySnap = makeSnapshot({
      id: 'legacy-4',
      name: '历史匿名画布',
      updatedAt: '2026-11-20T08:00:00.000Z',
    })

    // writeCurrentSnapshot 会同时写 `${owner}:project:${id}` 与 `${owner}:current`
    setPersistenceUser('alice')
    await writeCurrentSnapshot(persistableSnapshot(localSnap))
    await writeCurrentSnapshot(persistableSnapshot(unsyncedSnap))
    await saveConflictSnapshot(persistableSnapshot(conflictSnap))

    setPersistenceUser('bob')
    await writeCurrentSnapshot(persistableSnapshot(syncedSnap))

    // 写入旧版匿名 current 键值
    await databaseOperation('projects', 'readwrite', store =>
      store.put(persistableSnapshot(legacySnap), 'current'),
    )

    const entries = await readLocalProjectSnapshots()

    // :current 与 :project:<id> 内容完全一致的副本应合并为 1 条，conflict 与 legacy 均完整保留
    expect(entries).toHaveLength(5)
    expect(entries.map(e => e.syncStatus)).toEqual([
      'conflict',
      'unsynced',
      'local-only',
      'local-only',
      'synced',
    ])

    // 确认保留的是 :project: 键而非重复的 :current 键
    expect(entries.find(e => e.projectId === 'unsynced-2' && e.category !== 'conflict')?.key).toBe('alice:project:unsynced-2')
    expect(entries.find(e => e.projectId === 'synced-3')?.key).toBe('bob:project:synced-3')
    expect(entries.find(e => e.projectId === 'legacy-4')?.key).toBe('current')
    expect(entries.find(e => e.category === 'conflict')?.filename).toBe('待同步项目-conflict.pixel.json')

    for (const entry of entries) {
      expect(entry.filename.endsWith('.pixel.json')).toBe(true)
      expect(/[\\/:*?"<>|]/.test(entry.filename)).toBe(false)
      const parsed = parseSnapshot(entry.json)
      expect(parsed.project.name).toBe(entry.projectName)
      expect(parsed.project.document.scenes).toHaveLength(1)
      expect(parsed.project.document.scenes[0].nodes).toHaveLength(1)
    }
  })
})
