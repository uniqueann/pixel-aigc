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

initThemeToggle()
initLanguagePersistence()
initAuthCtaState()
initPreviewTabs()
initPreviewSubControls()
initModelFilter()
initMobileMenu()
