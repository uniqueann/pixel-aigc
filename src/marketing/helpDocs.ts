import fs from 'node:fs'
import path from 'node:path'
import { HELP_ARTICLE_SLUGS, type HelpArticleSlug } from '../pages/Help/slugs.js'
import type { MarketingLocale } from './copy.js'
import { renderHelpMarkdown, type HelpTocItem } from './helpMarkdown.js'

export type HelpGroupId = 'quickstart' | 'guides' | 'billing' | 'more'

export interface HelpArticleDoc {
  slug: HelpArticleSlug
  groupId: HelpGroupId
  groupTitle: string
  navTitle: string
  h1Title: string
  summary: string
  html: string
  toc: HelpTocItem[]
  readingMinutes: number
  zhPath: string
  enPath: string
}

export interface HelpGroupSection {
  id: HelpGroupId
  title: string
  articles: HelpArticleDoc[]
}

export interface HelpLocaleCatalog {
  locale: MarketingLocale
  groups: HelpGroupSection[]
  articles: HelpArticleDoc[]
}

const SLUG_GROUP_MAP: Record<HelpArticleSlug, HelpGroupId> = {
  quickstart: 'quickstart',
  'ecommerce-suite': 'guides',
  'bg-remove': 'guides',
  workstation: 'guides',
  toolbox: 'guides',
  canvas: 'guides',
  'email-assistant': 'guides',
  credits: 'billing',
  faq: 'more',
  contact: 'more',
}

const ORDERED_SLUGS: readonly HelpArticleSlug[] = [
  'quickstart',
  'ecommerce-suite',
  'bg-remove',
  'workstation',
  'toolbox',
  'canvas',
  'email-assistant',
  'credits',
  'faq',
  'contact',
]

const GROUP_ORDER: readonly HelpGroupId[] = ['quickstart', 'guides', 'billing', 'more']

interface LocaleHelpJson {
  groups: Record<HelpGroupId, string>
  articles: Record<HelpArticleSlug, string>
}

export function isHelpSlug(value: string): value is HelpArticleSlug {
  return (HELP_ARTICLE_SLUGS as readonly string[]).includes(value)
}

export function loadHelpCatalogForLocale(
  locale: MarketingLocale,
  rootDir = process.cwd(),
): HelpLocaleCatalog {
  const dirLocale = locale === 'zh-CN' ? 'zh-CN' : 'en-US'
  const helpJsonPath = path.join(rootDir, 'src', 'i18n', 'locales', dirLocale, 'help.json')
  const localeMeta = JSON.parse(fs.readFileSync(helpJsonPath, 'utf8')) as LocaleHelpJson

  const articles: HelpArticleDoc[] = ORDERED_SLUGS.map((slug) => {
    const mdPath = path.join(rootDir, 'docs', 'help', dirLocale, `${slug}.md`)
    const markdown = fs.readFileSync(mdPath, 'utf8')
    const parsed = renderHelpMarkdown(markdown, locale)
    const groupId = SLUG_GROUP_MAP[slug]

    return {
      slug,
      groupId,
      groupTitle: localeMeta.groups[groupId],
      navTitle: localeMeta.articles[slug],
      h1Title: parsed.title || localeMeta.articles[slug],
      summary: parsed.summary,
      html: parsed.html,
      toc: parsed.toc,
      readingMinutes: parsed.readingMinutes,
      zhPath: `/help/${slug}`,
      enPath: `/en/help/${slug}`,
    }
  })

  const groups: HelpGroupSection[] = GROUP_ORDER.map((groupId) => ({
    id: groupId,
    title: localeMeta.groups[groupId],
    articles: articles.filter(a => a.groupId === groupId),
  }))

  return { locale, groups, articles }
}

export function loadHelpDocs(rootDir = process.cwd()): Record<MarketingLocale, HelpLocaleCatalog> {
  return {
    'zh-CN': loadHelpCatalogForLocale('zh-CN', rootDir),
    en: loadHelpCatalogForLocale('en', rootDir),
  }
}
