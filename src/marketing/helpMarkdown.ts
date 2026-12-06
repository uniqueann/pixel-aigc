import type { MarketingLocale } from './copy.js'
import { escapeHtml } from './layout.js'

export interface HelpTocItem {
  id: string
  level: 2 | 3
  text: string
}

export interface ParsedHelpMarkdown {
  title: string
  summary: string
  html: string
  toc: HelpTocItem[]
  readingMinutes: number
}

function stripInlineSyntax(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}

function rewriteHref(href: string, locale: MarketingLocale): string {
  if (locale !== 'en') return href
  if (href === '/help' || href === '/help/') return '/en/help'
  if (href.startsWith('/help/')) return `/en${href}`
  if (href === '/features' || href === '/features/') return '/en/features'
  if (href.startsWith('/features/')) return `/en${href}`
  if (href === '/try' || href === '/try/') return '/en/try'
  if (href === '/pricing' || href === '/pricing/') return '/en/pricing'
  if (href === '/') return '/en'
  return href
}

function renderInlineHtml(text: string, locale: MarketingLocale): string {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  const parts = text.split(pattern)
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return `<strong>${renderInlineHtml(part.slice(2, -2), locale)}</strong>`
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return `<code>${escapeHtml(part.slice(1, -1))}</code>`
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    if (linkMatch) {
      const rawHref = linkMatch[2]
      const href = rewriteHref(rawHref, locale)
      const external = /^https?:\/\//.test(href)
      const attrs = external
        ? `href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`
        : `href="${escapeHtml(href)}"`
      return `<a ${attrs}>${renderInlineHtml(linkMatch[1], locale)}</a>`
    }
    return escapeHtml(part)
  }).join('')
}

function createSlugger() {
  const counts = new Map<string, number>()
  return (headingText: string): string => {
    const clean = stripInlineSyntax(headingText)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-')
    const base = clean || 'section'
    const seen = counts.get(base) ?? 0
    counts.set(base, seen + 1)
    return seen === 0 ? base : `${base}-${seen + 1}`
  }
}

function parseTableBlock(lines: string[]): { header: string[]; rows: string[][] } | null {
  if (lines.length < 2) return null
  const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  const header = cells(lines[0])
  const separator = cells(lines[1])
  if (!separator.every(c => /^:?-+:?$/.test(c))) return null
  return { header, rows: lines.slice(2).map(cells) }
}

function countWordsOrChars(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#|`*>-]/g, ' ')
    .trim()
  const cjk = (plain.match(/[\u4e00-\u9fff]/g) ?? []).length
  const words = (plain.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9_]+/g) ?? []).length
  const readingUnits = cjk / 320 + words / 190
  return Math.max(1, Math.round(readingUnits))
}

export function renderHelpMarkdown(markdown: string, locale: MarketingLocale): ParsedHelpMarkdown {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const blocks: string[] = []
  const toc: HelpTocItem[] = []
  const makeId = createSlugger()

  let title = ''
  let summary = ''
  let paragraph: string[] = []
  let i = 0

  const flushParagraph = () => {
    if (paragraph.length === 0) return
    const raw = paragraph.join(' ')
    if (!summary) {
      summary = stripInlineSyntax(raw)
    }
    blocks.push(`<p>${renderInlineHtml(raw, locale)}</p>`)
    paragraph = []
  }

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      flushParagraph()
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      i += 1
      blocks.push(`<pre class="help-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
      continue
    }

    if (trimmed.startsWith('>')) {
      flushParagraph()
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i += 1
      }
      blocks.push(`<blockquote class="help-callout"><p>${renderInlineHtml(quoteLines.join(' '), locale)}</p></blockquote>`)
      continue
    }

    if (trimmed.startsWith('|')) {
      flushParagraph()
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i])
        i += 1
      }
      const table = parseTableBlock(tableLines)
      if (table) {
        const headHtml = table.header.map(cell => `<th scope="col">${renderInlineHtml(cell, locale)}</th>`).join('')
        const bodyHtml = table.rows
          .map(row => `<tr>${row.map(cell => `<td>${renderInlineHtml(cell, locale)}</td>`).join('')}</tr>`)
          .join('')
        blocks.push(
          `<div class="table-scroll"><table class="help-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`,
        )
      }
      continue
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph()
      const headingRaw = trimmed.slice(4).trim()
      const id = makeId(headingRaw)
      toc.push({ id, level: 3, text: stripInlineSyntax(headingRaw) })
      blocks.push(`<h3 id="${escapeHtml(id)}"><a class="help-anchor" href="#${escapeHtml(id)}">${renderInlineHtml(headingRaw, locale)}</a></h3>`)
      i += 1
      continue
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph()
      const headingRaw = trimmed.slice(3).trim()
      const id = makeId(headingRaw)
      toc.push({ id, level: 2, text: stripInlineSyntax(headingRaw) })
      blocks.push(`<h2 id="${escapeHtml(id)}"><a class="help-anchor" href="#${escapeHtml(id)}">${renderInlineHtml(headingRaw, locale)}</a></h2>`)
      i += 1
      continue
    }

    if (trimmed.startsWith('# ')) {
      flushParagraph()
      const h1Raw = trimmed.slice(2).trim()
      if (!title) title = stripInlineSyntax(h1Raw)
      i += 1
      continue
    }

    if (/^\d+\.\s/.test(trimmed)) {
      flushParagraph()
      const items: Array<{ text: string; subItems: string[] }> = []
      while (i < lines.length) {
        const currTrimmed = lines[i].trim()
        const match = /^(\d+)\.\s/.exec(currTrimmed)
        if (!match) break
        const item = { text: currTrimmed.slice(match[0].length), subItems: [] as string[] }
        i += 1
        while (i < lines.length && /^\s+-\s/.test(lines[i])) {
          item.subItems.push(lines[i].trim().slice(2))
          i += 1
        }
        items.push(item)
      }
      const itemsHtml = items.map((item) => {
        const subHtml = item.subItems.length > 0
          ? `<ul>${item.subItems.map(sub => `<li>${renderInlineHtml(sub, locale)}</li>`).join('')}</ul>`
          : ''
        return `<li>${renderInlineHtml(item.text, locale)}${subHtml}</li>`
      }).join('')
      blocks.push(`<ol>${itemsHtml}</ol>`)
      continue
    }

    if (trimmed.startsWith('- ')) {
      flushParagraph()
      const items: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('- ')) {
        items.push(lines[i].trim().slice(2))
        i += 1
      }
      blocks.push(`<ul>${items.map(item => `<li>${renderInlineHtml(item, locale)}</li>`).join('')}</ul>`)
      continue
    }

    if (trimmed === '') {
      flushParagraph()
      i += 1
      continue
    }

    paragraph.push(trimmed)
    i += 1
  }

  flushParagraph()

  if (!summary && toc.length > 0) {
    summary = toc.map(item => item.text).slice(0, 3).join(' · ')
  }

  return {
    title,
    summary,
    html: blocks.join('\n'),
    toc,
    readingMinutes: countWordsOrChars(markdown),
  }
}
