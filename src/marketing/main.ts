import { initAttributionTracking } from './attribution.js'
import {
  clampQuantity,
  computePricingEstimate,
  isValidReplicationMatrix,
  type CalcCategory,
  type PricingCalculatorPayload,
} from './calculator.js'
import { hasValidStoredSession } from './session.js'

const THEME_STORAGE_KEY = 'pixel:theme-mode'
const LOCALE_STORAGE_KEY = 'pixel:locale'

function currentTheme(): 'dark' | 'light' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

function applyTheme(theme: 'dark' | 'light'): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const toggles = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')
  for (const btn of toggles) {
    const label = theme === 'dark'
      ? (btn.dataset.labelLight ?? 'Switch to light mode')
      : (btn.dataset.labelDark ?? 'Switch to dark mode')
    btn.setAttribute('aria-label', label)
    btn.setAttribute('title', label)
    btn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false')
  }
}

function initThemeToggle(): void {
  applyTheme(currentTheme())
  const toggles = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')
  for (const btn of toggles) {
    btn.addEventListener('click', () => {
      const next: 'dark' | 'light' = currentTheme() === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // Ignore storage errors in private browsing
      }
      applyTheme(next)
    })
  }
  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY)
        if (stored === 'dark' || stored === 'light') return
      } catch {
        // Ignore storage read error
      }
      applyTheme(event.matches ? 'dark' : 'light')
    }
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
    }
  }
}

function initLanguagePersistence(): void {
  const links = document.querySelectorAll<HTMLAnchorElement>('[data-lang-switch]')
  for (const link of links) {
    link.addEventListener('click', () => {
      const target = link.dataset.langSwitch
      if (!target) return
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, target)
      } catch {
        // Ignore storage errors
      }
    })
  }
}

function initAuthCtaState(): void {
  if (!hasValidStoredSession()) return
  const ctas = document.querySelectorAll<HTMLAnchorElement>('[data-auth-cta]')
  for (const cta of ctas) {
    const authedHref = cta.dataset.authedHref
    const authedLabel = cta.dataset.authedLabel
    if (authedHref) cta.setAttribute('href', authedHref)
    if (authedLabel) {
      const span = cta.querySelector('span')
      if (span) span.textContent = authedLabel
      else cta.textContent = authedLabel
    }
  }
  const guestOnly = document.querySelectorAll<HTMLElement>('[data-auth-guest-only]')
  for (const el of guestOnly) {
    el.hidden = true
  }
}

function initPreviewTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-preview-tab]'))
  const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-preview-panel]'))
  const routeEl = document.querySelector<HTMLElement>('[data-preview-route]')
  const summaryEl = document.querySelector<HTMLElement>('[data-preview-summary-text]')
  if (!tabs.length || !panels.length) return

  const selectTab = (targetTab: HTMLButtonElement, focusTab = false) => {
    const id = targetTab.dataset.previewTab
    if (!id) return
    for (const tab of tabs) {
      const active = tab === targetTab
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', active ? 'true' : 'false')
      tab.setAttribute('tabindex', active ? '0' : '-1')
    }
    for (const panel of panels) {
      const active = panel.dataset.previewPanel === id
      panel.classList.toggle('is-active', active)
      panel.hidden = !active
    }
    if (routeEl && targetTab.dataset.previewRouteValue) {
      routeEl.textContent = targetTab.dataset.previewRouteValue
    }
    if (summaryEl && targetTab.dataset.previewSummary) {
      summaryEl.textContent = targetTab.dataset.previewSummary
    }
    if (focusTab) targetTab.focus()
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab))
    tab.addEventListener('keydown', (event: KeyboardEvent) => {
      let nextIndex = -1
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
      else if (event.key === 'Home') nextIndex = 0
      else if (event.key === 'End') nextIndex = tabs.length - 1
      if (nextIndex !== -1) {
        event.preventDefault()
        selectTab(tabs[nextIndex], true)
      }
    })
  }
}

function initPreviewSubControls(): void {
  const resButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-res-choice]'))
  const creditEls = document.querySelectorAll<HTMLElement>('[data-res-credits-value]')
  for (const btn of resButtons) {
    btn.addEventListener('click', () => {
      const credits = btn.dataset.resCredits
      for (const other of resButtons) {
        const selected = other === btn
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      if (credits) {
        for (const el of creditEls) {
          el.textContent = credits
        }
      }
    })
  }

  const slotButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-suite-slot]'))
  const activeSlotLabel = document.querySelector<HTMLElement>('[data-suite-active-label]')
  for (const slot of slotButtons) {
    slot.addEventListener('click', () => {
      for (const other of slotButtons) {
        const selected = other === slot
        other.classList.toggle('is-selected', selected)
        other.setAttribute('aria-pressed', selected ? 'true' : 'false')
      }
      if (activeSlotLabel && slot.dataset.suiteSlot) {
        activeSlotLabel.textContent = slot.dataset.suiteSlot
      }
    })
  }
}

function initModelFilter(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-model-filter]'))
  const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-model-group]'))
  if (!buttons.length || !groups.length) return

  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.modelFilter ?? 'all'
      for (const other of buttons) {
        const active = other === btn
        other.classList.toggle('is-active', active)
        other.setAttribute('aria-pressed', active ? 'true' : 'false')
      }
      for (const group of groups) {
        const kind = group.dataset.modelGroup
        group.hidden = filter !== 'all' && kind !== filter
      }
    })
  }
}

function initBeforeAfterCompare(): void {
  const containers = Array.from(document.querySelectorAll<HTMLElement>('[data-ba-compare]'))
  for (const container of containers) {
    const handle = container.querySelector<HTMLButtonElement>('[data-ba-handle]')
    if (!handle) continue

    const setPercent = (rawPercent: number) => {
      const pct = Math.max(4, Math.min(96, Math.round(rawPercent)))
      container.style.setProperty('--ba-pos', `${pct}%`)
      handle.setAttribute('aria-valuenow', String(pct))
      const prefix = handle.dataset.baValuetextPrefix ?? 'Before'
      handle.setAttribute('aria-valuetext', `${prefix} ${pct}%`)
    }

    const updateFromClientX = (clientX: number) => {
      const rect = container.getBoundingClientRect()
      if (rect.width <= 0) return
      const ratio = ((clientX - rect.left) / rect.width) * 100
      setPercent(ratio)
    }

    let dragging = false
    let activePointerId: number | null = null
    container.addEventListener('pointerdown', (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      event.preventDefault()
      dragging = true
      activePointerId = event.pointerId
      if (typeof container.setPointerCapture === 'function') {
        try {
          container.setPointerCapture(event.pointerId)
        } catch {
          // Ignore unsupported capture
        }
      }
      updateFromClientX(event.clientX)
    })

    window.addEventListener('pointermove', (event: PointerEvent) => {
      if (!dragging) return
      if (activePointerId !== null && event.pointerId !== activePointerId) return
      updateFromClientX(event.clientX)
    })

    const stopDrag = (event: PointerEvent) => {
      if (!dragging) return
      if (activePointerId !== null && event.pointerId !== activePointerId) return
      dragging = false
      const pointerId = activePointerId
      activePointerId = null
      if (pointerId !== null && typeof container.releasePointerCapture === 'function') {
        try {
          container.releasePointerCapture(pointerId)
        } catch {
          // Ignore release failure
        }
      }
    }
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)

    handle.addEventListener('keydown', (event: KeyboardEvent) => {
      const current = Number(handle.getAttribute('aria-valuenow') ?? 50)
      const step = event.shiftKey ? 15 : 5
      let next: number | null = null
      if (event.key === 'ArrowLeft') next = current - step
      else if (event.key === 'ArrowRight') next = current + step
      else if (event.key === 'Home') next = 4
      else if (event.key === 'End') next = 96
      if (next !== null) {
        event.preventDefault()
        setPercent(next)
      }
    })
  }
}

function initPricingCalculator(): ((matrix: number[][]) => void) | undefined {
  const root = document.querySelector<HTMLElement>('[data-pricing-calc]')
  const dataEl = document.getElementById('pricing-calc-data')
  if (!root || !dataEl?.textContent) return undefined

  let payload: PricingCalculatorPayload
  try {
    payload = JSON.parse(dataEl.textContent) as PricingCalculatorPayload
  } catch {
    return undefined
  }

  const isZh = document.documentElement.lang.toLowerCase().startsWith('zh')
  const catButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-calc-cat]'))
  const itemWrap = root.querySelector<HTMLElement>('[data-calc-item-wrap]')
  const itemLabel = root.querySelector<HTMLElement>('[data-calc-item-label]')
  const itemSelect = root.querySelector<HTMLSelectElement>('[data-calc-item]')
  const optAWrap = root.querySelector<HTMLElement>('[data-calc-option-a-wrap]')
  const optALabel = root.querySelector<HTMLElement>('[data-calc-option-a-label]')
  const optAGroup = root.querySelector<HTMLElement>('[data-calc-option-a-group]')
  const optBWrap = root.querySelector<HTMLElement>('[data-calc-option-b-wrap]')
  const optBLabel = root.querySelector<HTMLElement>('[data-calc-option-b-label]')
  const optBGroup = root.querySelector<HTMLElement>('[data-calc-option-b-group]')
  const qtyLabel = root.querySelector<HTMLElement>('[data-calc-qty-label]')
  const qtyRange = root.querySelector<HTMLInputElement>('[data-calc-qty-range]')
  const qtyInput = root.querySelector<HTMLInputElement>('[data-calc-qty-input]')
  const totalEl = root.querySelector<HTMLElement>('[data-calc-total]')
  const unitEl = root.querySelector<HTMLElement>('[data-calc-unit]')
  const breakdownEl = root.querySelector<HTMLElement>('[data-calc-breakdown]')
  const starterEl = root.querySelector<HTMLElement>('[data-calc-starter-runs]')

  if (
    !itemWrap || !itemLabel || !itemSelect || !optAWrap || !optALabel || !optAGroup
    || !optBWrap || !optBLabel || !optBGroup || !qtyLabel || !qtyRange || !qtyInput
    || !totalEl || !unitEl || !breakdownEl || !starterEl
  ) {
    return undefined
  }

  let liveMatrix: number[][] | undefined
  let category: CalcCategory = 'image'
  let itemId = payload.imageModels[0]?.id ?? ''
  let optionA = '2k'
  let optionB = '5'
  let quantity = 1

  const renderPillGroup = (
    container: HTMLElement,
    options: Array<{ value: string; label: string }>,
    selectedValue: string,
    onSelect: (value: string) => void,
  ) => {
    container.textContent = ''
    for (const opt of options) {
      const btn = document.createElement('button')
      btn.type = 'button'
      const active = opt.value === selectedValue
      btn.className = `seg-btn${active ? ' is-selected' : ''}`
      btn.textContent = opt.label
      btn.setAttribute('aria-pressed', active ? 'true' : 'false')
      btn.addEventListener('click', () => onSelect(opt.value))
      container.appendChild(btn)
    }
  }

  const syncControls = () => {
    itemSelect.textContent = ''
    let maxQty: number

    if (category === 'image' || category === 'ecommerce') {
      itemWrap.hidden = false
      itemLabel.textContent = isZh ? '图像模型' : 'Image Model'
      for (const m of payload.imageModels) {
        const opt = document.createElement('option')
        opt.value = m.id
        opt.textContent = `${m.label} (${m.vendorLabel})`
        if (m.id === itemId) opt.selected = true
        itemSelect.appendChild(opt)
      }
      const model = payload.imageModels.find(m => m.id === itemId) ?? payload.imageModels[0]
      itemId = model.id
      if (!model.resolutions.includes(optionA as '1k' | '2k' | '4k')) {
        optionA = model.resolutions[Math.min(1, model.resolutions.length - 1)]
      }
      optAWrap.hidden = false
      optALabel.textContent = isZh ? '渲染分辨率' : 'Resolution'
      renderPillGroup(
        optAGroup,
        model.resolutions.map(r => ({ value: r, label: r.toUpperCase() })),
        optionA,
        (val) => {
          optionA = val
          syncControls()
        },
      )
      optBWrap.hidden = true
      maxQty = category === 'ecommerce' ? payload.ecommerceSlots : 50
      qtyLabel.textContent = category === 'ecommerce'
        ? (isZh ? `需 AI 生成的槽位数 (1–${maxQty})` : `Slots to Generate (1–${maxQty})`)
        : (isZh ? '生成张数' : 'Images')
    } else if (category === 'sync') {
      itemWrap.hidden = false
      itemLabel.textContent = isZh ? '同步工具' : 'Sync Tool'
      for (const tool of payload.syncTools) {
        const opt = document.createElement('option')
        opt.value = tool.id
        opt.textContent = tool.label
        if (tool.id === itemId) opt.selected = true
        itemSelect.appendChild(opt)
      }
      const selectedTool = payload.syncTools.find(t => t.id === itemId) ?? payload.syncTools[0]
      itemId = selectedTool.id
      optAWrap.hidden = true
      optBWrap.hidden = true
      maxQty = selectedTool.id === 'bg-remove' ? 60 : 50
      qtyLabel.textContent = selectedTool.id === 'bg-remove'
        ? (isZh ? '本月拟抠图张数' : 'Monthly Cutouts')
        : (isZh ? '运行次数' : 'Runs')
    } else if (category === 'video') {
      itemWrap.hidden = false
      itemLabel.textContent = isZh ? '视频模型' : 'Video Model'
      for (const v of payload.videoModels) {
        const opt = document.createElement('option')
        opt.value = v.id
        opt.textContent = v.label
        if (v.id === itemId) opt.selected = true
        itemSelect.appendChild(opt)
      }
      const model = payload.videoModels.find(v => v.id === itemId) ?? payload.videoModels[0]
      itemId = model.id
      const resObj = model.resolutions.find(r => r.key === optionA) ?? model.resolutions[0]
      optionA = resObj.key
      optAWrap.hidden = false
      optALabel.textContent = isZh ? '视频分辨率' : 'Resolution'
      renderPillGroup(
        optAGroup,
        model.resolutions.map(r => ({ value: r.key, label: r.label })),
        optionA,
        (val) => {
          optionA = val
          syncControls()
        },
      )

      const durObj = resObj.durations.find(d => String(d.seconds) === optionB) ?? resObj.durations[0]
      optionB = String(durObj.seconds)
      optBWrap.hidden = false
      optBLabel.textContent = isZh ? '视频时长' : 'Duration'
      renderPillGroup(
        optBGroup,
        resObj.durations.map(d => ({ value: String(d.seconds), label: isZh ? `${d.seconds} 秒` : `${d.seconds}s` })),
        optionB,
        (val) => {
          optionB = val
          syncControls()
        },
      )
      maxQty = 10
      qtyLabel.textContent = isZh ? '生成条数' : 'Video Clips'
    } else if (category === 'replication') {
      itemWrap.hidden = true
      const refIdx = String(clampQuantity(Number(optionA || 0), 0, 2))
      const outIdx = String(clampQuantity(Number(optionB || 0), 0, 2))
      optionA = refIdx
      optionB = outIdx
      optAWrap.hidden = false
      optALabel.textContent = isZh ? '参考视频时长档位' : 'Reference Duration Tier'
      renderPillGroup(
        optAGroup,
        payload.replication.refTiers.map(t => ({ value: String(t.index), label: t.label })),
        optionA,
        (val) => {
          optionA = val
          syncControls()
        },
      )
      optBWrap.hidden = false
      optBLabel.textContent = isZh ? '成片输出时长档位' : 'Output Duration Tier'
      renderPillGroup(
        optBGroup,
        payload.replication.outTiers.map(t => ({ value: String(t.index), label: t.label })),
        optionB,
        (val) => {
          optionB = val
          syncControls()
        },
      )
      maxQty = 10
      qtyLabel.textContent = isZh ? '复刻条数' : 'Replications'
    } else if (category === 'email') {
      itemWrap.hidden = false
      itemLabel.textContent = isZh ? '邮件模型' : 'Email Model'
      for (const em of payload.emailModels) {
        const opt = document.createElement('option')
        opt.value = em.id
        opt.textContent = `${em.label} (${em.credits} ${isZh ? '积分/封' : 'cr/msg'})`
        if (em.id === itemId) opt.selected = true
        itemSelect.appendChild(opt)
      }
      const model = payload.emailModels.find(m => m.id === itemId) ?? payload.emailModels[0]
      itemId = model.id
      optAWrap.hidden = true
      optBWrap.hidden = true
      maxQty = 50
      qtyLabel.textContent = isZh ? '处理封数' : 'Emails'
    } else {
      itemWrap.hidden = false
      itemLabel.textContent = isZh ? '本地 0 积分工具' : '0-Credit Local Tool'
      for (const tool of payload.localZeroTools) {
        const opt = document.createElement('option')
        opt.value = tool.id
        opt.textContent = tool.label
        if (tool.id === itemId) opt.selected = true
        itemSelect.appendChild(opt)
      }
      const selected = payload.localZeroTools.find(t => t.id === itemId) ?? payload.localZeroTools[0]
      itemId = selected.id
      optAWrap.hidden = true
      optBWrap.hidden = true
      maxQty = 100
      qtyLabel.textContent = isZh ? '批量张数' : 'Images'
    }

    quantity = clampQuantity(quantity, 1, maxQty)
    qtyRange.max = String(maxQty)
    qtyInput.max = String(maxQty)
    qtyRange.value = String(quantity)
    qtyInput.value = String(quantity)

    const result = computePricingEstimate(
      payload,
      { category, itemId, optionA, optionB, quantity },
      liveMatrix,
    )

    if (result.totalCredits === null) {
      totalEl.textContent = isZh ? '实时报价' : 'Live Quote'
      unitEl.hidden = true
    } else {
      totalEl.textContent = String(result.totalCredits)
      unitEl.hidden = false
      unitEl.textContent = isZh ? '积分' : 'credits'
    }
    breakdownEl.textContent = isZh ? result.formulaZh : result.formulaEn
    starterEl.textContent = isZh ? result.starterCapacityZh : result.starterCapacityEn
  }

  for (const btn of catButtons) {
    btn.addEventListener('click', () => {
      const nextCat = btn.dataset.calcCat as CalcCategory | undefined
      if (!nextCat || nextCat === category) return
      category = nextCat
      for (const other of catButtons) {
        const active = other === btn
        other.classList.toggle('is-active', active)
        other.setAttribute('aria-selected', active ? 'true' : 'false')
      }
      if (category === 'image') {
        itemId = payload.imageModels[0]?.id ?? ''
        optionA = '2k'
        quantity = 1
      } else if (category === 'ecommerce') {
        itemId = payload.imageModels[0]?.id ?? ''
        optionA = '2k'
        quantity = payload.ecommerceSlots
      } else if (category === 'sync') {
        itemId = payload.syncTools[0]?.id ?? ''
        quantity = 1
      } else if (category === 'video') {
        itemId = payload.videoModels[0]?.id ?? ''
        optionA = payload.videoModels[0]?.resolutions[0]?.key ?? '720p'
        optionB = '5'
        quantity = 1
      } else if (category === 'replication') {
        optionA = '0'
        optionB = '0'
        quantity = 1
      } else if (category === 'email') {
        itemId = payload.emailModels[0]?.id ?? ''
        quantity = 1
      } else {
        itemId = payload.localZeroTools[0]?.id ?? ''
        quantity = 10
      }
      syncControls()
    })
  }

  itemSelect.addEventListener('change', () => {
    itemId = itemSelect.value
    syncControls()
  })

  const onQtyChange = (val: string) => {
    const parsed = Number(val)
    if (!Number.isFinite(parsed)) return
    quantity = parsed
    syncControls()
  }
  qtyRange.addEventListener('input', () => onQtyChange(qtyRange.value))
  qtyInput.addEventListener('change', () => onQtyChange(qtyInput.value))

  syncControls()

  return (matrix: number[][]) => {
    if (isValidReplicationMatrix(matrix)) {
      liveMatrix = matrix
      syncControls()
    }
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<unknown> {
  if (typeof fetch !== 'function') return null
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : undefined
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  } finally {
    if (timer !== undefined) window.clearTimeout(timer)
  }
}

function initLiveModelStatus(onLiveReplicationMatrix?: (matrix: number[][]) => void): void {
  const host = document.querySelector<HTMLElement>('[data-live-pricing]')
  if (!host) return
  const isZh = document.documentElement.lang.toLowerCase().startsWith('zh')

  void (async () => {
    const imageJson = await fetchJsonWithTimeout('/api/image-models')
    if (imageJson && typeof imageJson === 'object' && Array.isArray((imageJson as { items?: unknown }).items)) {
      const items = (imageJson as { items: Array<{ id?: unknown }> }).items
      if (items.length > 0) {
        const activeIds = new Set(items.map(i => (typeof i.id === 'string' ? i.id : '')).filter(Boolean))
        for (const badge of document.querySelectorAll<HTMLElement>('[data-live-model-id]')) {
          const id = badge.dataset.liveModelId
          if (!id) continue
          if (activeIds.has(id)) {
            badge.textContent = isZh ? '当前环境可用' : 'Live & Active'
            badge.classList.add('is-live')
          } else {
            badge.textContent = isZh ? '当前环境暂未启用' : 'Disabled in Env'
            badge.classList.add('is-muted')
          }
        }
      }
    }

    const videoJson = await fetchJsonWithTimeout('/api/video-models')
    if (videoJson && typeof videoJson === 'object' && Array.isArray((videoJson as { items?: unknown }).items)) {
      const items = (videoJson as {
        items: Array<{
          id?: unknown
          available?: unknown
          replicationPricing?: { credits?: unknown }
        }>
      }).items

      const anyAvailable = items.some(i => i.available === true)
      if (anyAvailable) {
        for (const badge of document.querySelectorAll<HTMLElement>('[data-live-video-id]')) {
          const id = badge.dataset.liveVideoId
          const matched = items.find(i => i.id === id)
          if (matched?.available === true) {
            badge.textContent = isZh ? '当前环境已开启' : 'Live & Active'
            badge.classList.add('is-live')
          } else if (matched) {
            badge.textContent = isZh ? '当前环境暂未开启' : 'Disabled in Env'
            badge.classList.add('is-muted')
          }
        }
      }

      const repItem = items.find(i => i.id === 'seedance-fast-video-replication')
      const matrix = repItem?.replicationPricing?.credits
      if (isValidReplicationMatrix(matrix)) {
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const cell = document.querySelector<HTMLElement>(`[data-rep-cell="${r}-${c}"]`)
            if (!cell) continue
            const credits = matrix[r][c]
            cell.innerHTML = `<strong class="rep-live-val">${credits}</strong> <span class="rep-live-unit">${isZh ? '积分' : 'cr'}</span>`
          }
        }
        onLiveReplicationMatrix?.(matrix)
      }
    }
  })()
}

function initHelpSearch(): void {
  const input = document.querySelector<HTMLInputElement>('[data-help-search]')
  if (!input) return
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-help-card]'))
  const groups = Array.from(document.querySelectorAll<HTMLElement>('[data-help-group]'))
  const emptyEl = document.querySelector<HTMLElement>('[data-help-empty]')

  const applyFilter = () => {
    const query = input.value.trim().toLowerCase()
    let visibleCount = 0
    for (const card of cards) {
      const text = card.dataset.searchText ?? ''
      const matched = !query || text.includes(query)
      card.hidden = !matched
      if (matched) visibleCount++
    }
    for (const group of groups) {
      const hasVisible = Array.from(group.querySelectorAll<HTMLElement>('[data-help-card]')).some(c => !c.hidden)
      group.hidden = !hasVisible
    }
    if (emptyEl) emptyEl.hidden = visibleCount > 0
  }

  input.addEventListener('input', applyFilter)
}

function initMobileMenu(): void {
  const toggle = document.querySelector<HTMLButtonElement>('[data-mobile-menu-toggle]')
  const drawer = document.getElementById('mobile-nav-drawer')
  if (!toggle || !drawer) return

  const setOpen = (open: boolean) => {
    drawer.hidden = !open
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
    const label = open ? toggle.dataset.labelClose : toggle.dataset.labelOpen
    if (label) toggle.setAttribute('aria-label', label)
  }

  toggle.addEventListener('click', () => {
    setOpen(drawer.hidden)
  })
  for (const link of drawer.querySelectorAll('a')) {
    link.addEventListener('click', () => setOpen(false))
  }
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !drawer.hidden) {
      setOpen(false)
      toggle.focus()
    }
  })
}

initAttributionTracking()
initThemeToggle()
initLanguagePersistence()
initAuthCtaState()
initPreviewTabs()
initPreviewSubControls()
initModelFilter()
initBeforeAfterCompare()
const updateLiveMatrix = initPricingCalculator()
initLiveModelStatus(updateLiveMatrix)
initHelpSearch()
initMobileMenu()
