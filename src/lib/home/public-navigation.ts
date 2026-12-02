import type { LiveHomeContent, HomeSectionId } from './live-content'
import type { PublicNavigationItem } from '@/lib/data/cms'

const sectionPages: Record<string, string> = {
  '#about': '/about', '#tracks': '/start-here', '#courses': '/courses', '#books': '/books', '#sessions': '/booking',
}

export function sharedHeaderLinks(home: LiveHomeContent, navigation: PublicNavigationItem[]) {
  const featured = home.header.items.flatMap(({ label, href }) => {
    if (!href.startsWith('#')) return [{ label, href }]
    if (sectionPages[href]) return [{ label: href === '#tracks' && label === 'المسارات' ? 'ابدئي من هنا' : label, href: sectionPages[href] }]
    return home.hidden.includes(href.slice(1) as HomeSectionId) ? [] : [{ label, href: '/' + href }]
  })
  const extras = navigation.filter(item => item.menu === 'header')
  const known = new Set<string>()
  return [...featured, ...extras].filter(({ href }) => {
    if (href === '/' || known.has(href)) return false
    known.add(href)
    return true
  })
}

export function sharedFooterLinks(home: LiveHomeContent, navigation: PublicNavigationItem[]) {
  const footer = home.footer
  function merge(links: typeof footer.platform, menu: string) {
    const known = new Set(links.map(link => link.href))
    return [...links, ...navigation.filter(item => item.menu === menu && !known.has(item.href))]
  }
  return {
    ...footer,
    platform: merge(footer.platform, 'footer_platform'),
    about: merge(footer.about, 'footer_about'),
    legal: merge(footer.legal, 'footer_legal'),
  }
}
