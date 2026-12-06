export const HELP_ARTICLE_SLUGS = [
  'quickstart',
  'credits',
  'ecommerce-suite',
  'bg-remove',
  'workstation',
  'toolbox',
  'canvas',
  'email-assistant',
  'faq',
  'contact',
] as const

export type HelpArticleSlug = (typeof HELP_ARTICLE_SLUGS)[number]
