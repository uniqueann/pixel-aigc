export const LEGACY_EXPORT_DB = 'pixel-aigc-projects'
export const LEGACY_EXPORT_STORE = 'projects'

export type SnapshotCategory = 'conflict' | 'legacy' | 'current' | 'project'
export type SnapshotSyncStatus = 'conflict' | 'local-only' | 'unsynced' | 'synced' | 'unknown'

export interface LocalSnapshotEntry {
  key: string
  ownerId: string
  category: SnapshotCategory
  projectId: string
  projectName: string
  updatedAt: string
  syncStatus: SnapshotSyncStatus
  cloudRevision?: number
  json: string
  sizeBytes: number
  filename: string
}

const SYNC_PRIORITY: Record<SnapshotSyncStatus, number> = {
  conflict: 0,
  unsynced: 1,
  'local-only': 2,
  unknown: 3,
  synced: 4,
}

const CATEGORY_PRIORITY: Record<SnapshotCategory, number> = {
  project: 0,
  legacy: 1,
  current: 2,
  conflict: 3,
}

function parseStorageKey(key: string): { ownerId: string; category: SnapshotCategory } {
  if (key === 'current') return { ownerId: 'anonymous', category: 'legacy' }
  const conflictIdx = key.indexOf(':conflict:')
  if (conflictIdx !== -1) return { ownerId: key.slice(0, conflictIdx), category: 'conflict' }
  if (key.endsWith(':current')) return { ownerId: key.slice(0, -':current'.length), category: 'current' }
  const projectIdx = key.indexOf(':project:')
  if (projectIdx !== -1) return { ownerId: key.slice(0, projectIdx), category: 'project' }
  return { ownerId: '', category: 'project' }
}

export function sanitizeExportFilename(name: string, suffix = ''): string {
  const base = (name || '').trim().replace(/[\\/:*?"<>|]/g, '_') || 'untitled-project'
  const cleanSuffix = suffix ? suffix.replace(/[\\/:*?"<>|]/g, '_') : ''
  return `${base}${cleanSuffix}.pixel.json`
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).byteLength
  return text.length
}

export function classifySnapshotRecord(key: string, raw: unknown): LocalSnapshotEntry {
  const { ownerId, category } = parseStorageKey(key)
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  const projectObj = record?.project && typeof record.project === 'object'
    ? (record.project as Record<string, unknown>)
    : null
  const projectId = typeof projectObj?.id === 'string' && projectObj.id ? projectObj.id : key
  const projectName = typeof projectObj?.name === 'string' && projectObj.name.trim()
    ? projectObj.name
    : key
  const updatedAt = typeof projectObj?.updatedAt === 'string' ? projectObj.updatedAt : ''
  const cloudObj = record?.cloud && typeof record.cloud === 'object'
    ? (record.cloud as Record<string, unknown>)
    : null
  const cloudRevision = typeof cloudObj?.revision === 'number' ? cloudObj.revision : undefined

  let syncStatus: SnapshotSyncStatus
  if (category === 'conflict' || cloudObj?.conflict === true) {
    syncStatus = 'conflict'
  } else if (!projectObj) {
    syncStatus = 'unknown'
  } else if (!cloudObj) {
    syncStatus = 'local-only'
  } else if (cloudObj.pending === true) {
    syncStatus = 'unsynced'
  } else {
    syncStatus = 'synced'
  }

  let json: string
  try {
    json = JSON.stringify(raw ?? null) ?? 'null'
  } catch {
    json = 'null'
  }

  return {
    key,
    ownerId,
    category,
    projectId,
    projectName,
    updatedAt,
    syncStatus,
    cloudRevision,
    json,
    sizeBytes: utf8ByteLength(json),
    filename: sanitizeExportFilename(projectName, category === 'conflict' ? '-conflict' : ''),
  }
}

export function deduplicateEntries(entries: LocalSnapshotEntry[]): LocalSnapshotEntry[] {
  const nonConflictMap = new Map<string, LocalSnapshotEntry>()
  const conflicts: LocalSnapshotEntry[] = []

  for (const entry of entries) {
    if (entry.category === 'conflict') {
      conflicts.push(entry)
      continue
    }
    const dedupKey = `${entry.projectId}\0${entry.json}`
    const existing = nonConflictMap.get(dedupKey)
    if (!existing || CATEGORY_PRIORITY[entry.category] < CATEGORY_PRIORITY[existing.category]) {
      nonConflictMap.set(dedupKey, entry)
    }
  }

  const combined = [...conflicts, ...nonConflictMap.values()]
  combined.sort((a, b) => {
    const statusDiff = SYNC_PRIORITY[a.syncStatus] - SYNC_PRIORITY[b.syncStatus]
    if (statusDiff !== 0) return statusDiff
    const timeA = a.updatedAt ? Date.parse(a.updatedAt) : Number.NaN
    const timeB = b.updatedAt ? Date.parse(b.updatedAt) : Number.NaN
    const validA = Number.isFinite(timeA) ? timeA : 0
    const validB = Number.isFinite(timeB) ? timeB : 0
    if (validB !== validA) return validB - validA
    return a.key.localeCompare(b.key)
  })

  const usedFilenames = new Set<string>()
  return combined.map((entry) => {
    let candidate = entry.filename
    if (usedFilenames.has(candidate.toLowerCase())) {
      const stem = candidate.replace(/\.pixel\.json$/i, '')
      let counter = 2
      while (usedFilenames.has(`${stem}-${counter}.pixel.json`.toLowerCase())) {
        counter += 1
      }
      candidate = `${stem}-${counter}.pixel.json`
    }
    usedFilenames.add(candidate.toLowerCase())
    return candidate === entry.filename ? entry : { ...entry, filename: candidate }
  })
}

export async function readLocalProjectSnapshots(
  idb: IDBFactory | undefined = typeof indexedDB !== 'undefined' ? indexedDB : undefined,
): Promise<LocalSnapshotEntry[]> {
  if (!idb) return []

  if (typeof idb.databases === 'function') {
    try {
      const databases = await idb.databases()
      if (!databases.some(db => db.name === LEGACY_EXPORT_DB)) {
        return []
      }
    } catch {
      // Fall back to open-and-check when databases() rejects or is restricted
    }
  }

  return new Promise((resolve, reject) => {
    let abortedMissingDb = false
    const openReq = idb.open(LEGACY_EXPORT_DB)

    openReq.onupgradeneeded = (event) => {
      if (event.oldVersion === 0) {
        abortedMissingDb = true
        try {
          openReq.transaction?.abort()
        } catch {
          // Ignore abort failure if transaction already closing
        }
      }
    }

    openReq.onerror = () => {
      if (abortedMissingDb || openReq.error?.name === 'AbortError') {
        try {
          idb.deleteDatabase(LEGACY_EXPORT_DB)
        } catch {
          // Ignore cleanup failure
        }
        resolve([])
        return
      }
      reject(openReq.error ?? new Error('Failed to open local project database'))
    }

    openReq.onblocked = () => {
      reject(new Error('Local project database is currently blocked by another tab'))
    }

    openReq.onsuccess = () => {
      if (abortedMissingDb) {
        try {
          openReq.result.close()
        } catch {
          // Ignore close error
        }
        resolve([])
        return
      }

      const db = openReq.result
      if (!db.objectStoreNames.contains(LEGACY_EXPORT_STORE)) {
        db.close()
        resolve([])
        return
      }

      const records: Array<{ key: string; raw: unknown }> = []
      const tx = db.transaction(LEGACY_EXPORT_STORE, 'readonly')
      const store = tx.objectStore(LEGACY_EXPORT_STORE)
      const cursorReq = store.openCursor()

      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result
        if (!cursor) return
        records.push({ key: String(cursor.key), raw: cursor.value })
        cursor.continue()
      }

      tx.oncomplete = () => {
        db.close()
        const entries = records.map(({ key, raw }) => classifySnapshotRecord(key, raw))
        resolve(deduplicateEntries(entries))
      }

      tx.onabort = tx.onerror = () => {
        db.close()
        reject(tx.error ?? cursorReq.error ?? new Error('Failed to read local projects'))
      }
    }
  })
}

export function triggerJsonDownload(filename: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type ExportLocale = 'zh-CN' | 'en-US'

const EXPORT_COPY = {
  'zh-CN': {
    title: '旧域名本地项目导出工具',
    subtitle: '浏览器按域名隔离本地 IndexedDB 存储。此工具仅在当前域名读取本机未同步或本地画布存档，导出为标准 .pixel.json 文件以便导入新域名工作台。',
    originLabel: '当前读取域名：',
    goNewWorkbench: '前往新工作台',
    stepsTitle: '3 步迁移到本地项目',
    steps: [
      '在下方找到需要保留的本地画布或冲突备份，点击「导出 .pixel.json」（或「导出全部」）。',
      '点击右上角或新域名链接，打开 <strong>https://aigc.pixelsai.app/canvas</strong> 并登录你的账号。',
      '在自由画布顶部项目栏点击 <strong>··· → 导入 JSON</strong>，选择刚导出的 <code>.pixel.json</code> 文件即可恢复画布与历史记录。',
    ],
    loading: '正在扫描当前浏览器的本地画布存档…',
    foundPrefix: '共检测到 ',
    foundSuffix: ' 个可导出项目存档',
    exportAll: '导出全部',
    refresh: '重新扫描',
    exportOne: '导出 .pixel.json',
    emptyTitle: '当前域名下未检测到本地画布存档。',
    emptyDesc: '如果你此前在旧域名使用过自由画布且未同步云端，请确认使用的是同一台电脑和同一个浏览器，并在旧域名页面执行导出。',
    jumpOldDomain: '前往 aigc.contentup.cc/local-export 扫描旧域名 →',
    badges: {
      conflict: '冲突备份',
      unsynced: '待同步修改',
      'local-only': '仅本地存档',
      synced: '已同步云端',
      unknown: '原始存档',
    } as Record<SnapshotSyncStatus, string>,
    updatedLabel: '更新于',
    sizeLabel: '大小',
    ownerLabel: '账号分区',
    keyLabel: '存储键',
    noTime: '未知时间',
    switchLang: 'English',
    switchToLight: '切换到浅色模式',
    switchToDark: '切换到深色模式',
    loadError: '读取本地数据库失败：',
  },
  'en-US': {
    title: 'Legacy Local Project Exporter',
    subtitle: 'Browser IndexedDB storage is isolated per origin. This tool scans local-only and unsynced canvas snapshots on this origin and exports standard .pixel.json files for importing into the new domain.',
    originLabel: 'Scanning origin:',
    goNewWorkbench: 'Open New Workbench',
    stepsTitle: 'Migrate in 3 Steps',
    steps: [
      'Click <strong>Export .pixel.json</strong> (or <strong>Export All</strong>) for each local project or conflict backup below.',
      'Open <strong>https://aigc.pixelsai.app/canvas</strong> and sign in to your account.',
      'Click <strong>··· → Import JSON</strong> in the top canvas header and select the downloaded <code>.pixel.json</code> file.',
    ],
    loading: 'Scanning IndexedDB local canvas snapshots…',
    foundPrefix: 'Found ',
    foundSuffix: ' exportable snapshot(s)',
    exportAll: 'Export All',
    refresh: 'Rescan',
    exportOne: 'Export .pixel.json',
    emptyTitle: 'No local canvas snapshots found on this origin.',
    emptyDesc: 'If you saved unsynced projects on the legacy domain, open this page on aigc.contentup.cc in the same browser you used previously.',
    jumpOldDomain: 'Scan legacy domain at aigc.contentup.cc/local-export →',
    badges: {
      conflict: 'Conflict Backup',
      unsynced: 'Unsynced Changes',
      'local-only': 'Local Only',
      synced: 'Synced to Cloud',
      unknown: 'Raw Record',
    } as Record<SnapshotSyncStatus, string>,
    updatedLabel: 'Updated',
    sizeLabel: 'Size',
    ownerLabel: 'Account scope',
    keyLabel: 'Storage key',
    noTime: 'Unknown',
    switchLang: '简体中文',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    loadError: 'Failed to read IndexedDB: ',
  },
} as const

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function badgeClass(status: SnapshotSyncStatus): string {
  if (status === 'conflict') return 'le-badge le-badge-conflict'
  if (status === 'unsynced') return 'le-badge le-badge-unsynced'
  if (status === 'local-only') return 'le-badge le-badge-local'
  if (status === 'synced') return 'le-badge le-badge-synced'
  return 'le-badge le-badge-unknown'
}

function getLocale(): ExportLocale {
  return document.documentElement.lang === 'en-US' ? 'en-US' : 'zh-CN'
}

function getTheme(): 'dark' | 'light' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export async function mountLocalExportPage(): Promise<void> {
  const root = document.getElementById('local-export-app')
  if (!root) return

  let locale: ExportLocale = getLocale()
  let entries: LocalSnapshotEntry[] = []
  let loading = true
  let errorMessage = ''

  const render = () => {
    const copy = EXPORT_COPY[locale]
    const theme = getTheme()
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const isOldDomain = typeof window !== 'undefined' && window.location.hostname === 'aigc.contentup.cc'

    const listMarkup = loading
      ? `<div class="le-card"><p class="le-subtitle">${escapeHtml(copy.loading)}</p></div>`
      : errorMessage
        ? `<div class="le-error">${escapeHtml(copy.loadError + errorMessage)}</div>`
        : entries.length === 0
          ? `<div class="le-card le-empty">
              <p><strong>${escapeHtml(copy.emptyTitle)}</strong></p>
              <p>${escapeHtml(copy.emptyDesc)}</p>
              ${!isOldDomain ? `<a class="le-legacy-jump" href="https://aigc.contentup.cc/local-export">${escapeHtml(copy.jumpOldDomain)}</a>` : ''}
            </div>`
          : `<div class="le-card">
              <div class="le-toolbar">
                <span class="le-count">${escapeHtml(copy.foundPrefix)}<strong>${entries.length}</strong>${escapeHtml(copy.foundSuffix)}</span>
                <div class="le-actions">
                  <button type="button" class="le-pill" data-action="refresh">${escapeHtml(copy.refresh)}</button>
                  ${entries.length > 1 ? `<button type="button" class="le-btn-primary" data-action="export-all">${escapeHtml(copy.exportAll)}</button>` : ''}
                </div>
              </div>
              <div class="le-list">
                ${entries.map((entry, idx) => `
                  <article class="le-item">
                    <div class="le-item-info">
                      <div class="le-item-top">
                        <h2 class="le-item-name">${escapeHtml(entry.projectName)}</h2>
                        <span class="${badgeClass(entry.syncStatus)}">${escapeHtml(copy.badges[entry.syncStatus])}</span>
                      </div>
                      <div class="le-meta">
                        <span>${escapeHtml(copy.updatedLabel)}: ${escapeHtml(entry.updatedAt || copy.noTime)}</span>
                        <span>${escapeHtml(copy.sizeLabel)}: ${escapeHtml(formatSize(entry.sizeBytes))}</span>
                        <span>${escapeHtml(copy.ownerLabel)}: ${escapeHtml(entry.ownerId || '—')}</span>
                      </div>
                      <div class="le-meta">
                        <span>${escapeHtml(copy.keyLabel)}: <code>${escapeHtml(entry.key)}</code></span>
                      </div>
                    </div>
                    <button type="button" class="le-btn-primary" data-export-index="${idx}">${escapeHtml(copy.exportOne)}</button>
                  </article>
                `).join('')}
              </div>
            </div>`

    root.innerHTML = `
      <header class="le-header">
        <div class="le-container le-header-inner">
          <a class="le-brand" href="https://aigc.pixelsai.app/">
            <img src="/brand/pixel-aigc-icon.svg" width="28" height="28" alt="" />
            <span>Pixels<span class="le-brand-accent">AI</span></span>
          </a>
          <div class="le-actions">
            <button type="button" class="le-pill" data-action="toggle-theme">${escapeHtml(theme === 'dark' ? copy.switchToLight : copy.switchToDark)}</button>
            <button type="button" class="le-pill" data-action="toggle-lang">${escapeHtml(copy.switchLang)}</button>
            <a class="le-btn-primary" href="https://aigc.pixelsai.app/canvas">${escapeHtml(copy.goNewWorkbench)}</a>
          </div>
        </div>
      </header>
      <main class="le-main">
        <div class="le-container">
          <div class="le-hero">
            <h1>${escapeHtml(copy.title)}</h1>
            <p class="le-subtitle">${escapeHtml(copy.subtitle)}</p>
            <div class="le-origin-bar">
              <span>${escapeHtml(copy.originLabel)}</span>
              <code>${escapeHtml(origin)}</code>
            </div>
          </div>
          <section class="le-card">
            <h2 class="le-steps-title">${escapeHtml(copy.stepsTitle)}</h2>
            <ol class="le-steps">
              ${copy.steps.map(step => `<li>${step}</li>`).join('')}
            </ol>
          </section>
          ${listMarkup}
        </div>
      </main>
    `

    root.querySelector('[data-action="toggle-theme"]')?.addEventListener('click', () => {
      const next = getTheme() === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      document.documentElement.style.colorScheme = next
      try {
        localStorage.setItem('pixel:theme-mode', next)
      } catch {
        // Ignore private mode storage errors
      }
      render()
    })

    root.querySelector('[data-action="toggle-lang"]')?.addEventListener('click', () => {
      locale = locale === 'zh-CN' ? 'en-US' : 'zh-CN'
      document.documentElement.lang = locale
      try {
        localStorage.setItem('pixel:locale', locale)
      } catch {
        // Ignore private mode storage errors
      }
      render()
    })

    root.querySelector('[data-action="refresh"]')?.addEventListener('click', () => {
      void loadSnapshots()
    })

    root.querySelector('[data-action="export-all"]')?.addEventListener('click', () => {
      entries.forEach((entry, index) => {
        setTimeout(() => {
          triggerJsonDownload(entry.filename, entry.json)
        }, index * 120)
      })
    })

    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-export-index]')) {
      btn.addEventListener('click', () => {
        const index = Number(btn.dataset.exportIndex)
        const entry = entries[index]
        if (entry) triggerJsonDownload(entry.filename, entry.json)
      })
    }
  }

  const loadSnapshots = async () => {
    loading = true
    errorMessage = ''
    render()
    try {
      entries = await readLocalProjectSnapshots()
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : String(err)
      entries = []
    } finally {
      loading = false
      render()
    }
  }

  await loadSnapshots()
}

if (typeof document !== 'undefined' && document.getElementById('local-export-app')) {
  void mountLocalExportPage()
}
