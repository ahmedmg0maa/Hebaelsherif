import { defaultLiveHome, homePhotos, type HomeSectionId, type LiveHomeContent } from './live-content.ts'
import { homeImageId } from './image-reference.ts'

export const HOME_LIMITS = { rows: 10, bytes: 75_000 }
const anchors = new Set(['main-content', 'footer', ...defaultLiveHome.order.filter(id => id !== 'press')])
const fields400 = new Set(['lead', 'body', 'text', 'explanation', 'example'])

export function homeFieldLimit(key: string, path: string) {
  if (key === 'image' || key.endsWith('Href') || key === 'href') return 240
  if (key === 'alt') return 180
  if (path.startsWith('header') && (key === 'label' || key === 'primaryLabel')) return 28
  if (key.startsWith('headline')) return 40
  if (key === 'title' || key === 'heading' || key.endsWith('Heading')) return 110
  if (fields400.has(key)) return path.startsWith('footer') ? 320 : 420
  return 120
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const platformHosts: Record<string, string> = {
  facebookHref: 'facebook.com', instagramHref: 'instagram.com', youtubeHref: 'youtube.com',
  linkedinHref: 'linkedin.com', tiktokHref: 'tiktok.com',
}

export function isChannelField(key: string) {
  return Object.hasOwn(platformHosts, key)
}

function safeDestination(value: string, key: string) {
  if (isChannelField(key)) {
    if (value === '') return true
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port &&
        [platformHosts[key], 'www.' + platformHosts[key]].includes(parsed.hostname) && parsed.pathname !== '/'
    } catch { return false }
  }
  if (value.startsWith('#')) return anchors.has(value.slice(1))
  if (!/^\/(?!\/)[a-z\d/_?&=.#%+\-]*$/i.test(value)) return false
  try {
    const address = new URL(value, 'https://hebaelsherif.com')
    const path = address.pathname.toLowerCase()
    return !/[\\\s%]/u.test(path) && !/^\/(?:admin(?:\/|$)|auth\/admin(?:\/|$)|preview(?:\/|$)|home-preview(?:\/|$))/.test(path)
  } catch { return false }
}

function readField(input: unknown, template: unknown, path: string): unknown {
  if (Array.isArray(template)) {
    if (!Array.isArray(input) || input.length > HOME_LIMITS.rows) throw new Error(path)
    return input.map((entry, index) => readField(entry, template[0], `${path}.${index + 1}`))
  }
  if (isRecord(template)) {
    if (!isRecord(input)) throw new Error(path)
    return Object.fromEntries(Object.entries(template).map(([key, value]) => [key, readField(input[key], value, `${path}.${key}`)]))
  }
  const key = path.split('.').at(-1) ?? ''
  if (input === undefined && path.startsWith('footer.') && isChannelField(key) && template === '') return ''
  if (typeof input !== 'string' || input.length > homeFieldLimit(key, path) || /[<>\u0000-\u0008\u000b-\u001f\u007f]/u.test(input)) throw new Error(path)
  const value = input.trim()
  if (!value && key !== 'alt' && !isChannelField(key)) throw new Error(path)
  if ((key === 'href' || key.endsWith('Href')) && !safeDestination(value, key)) throw new Error(path)
  if (key === 'image' && !Object.hasOwn(homePhotos, value) && !homeImageId(value) && !/^\/(?:images|brand)\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:avif|webp|png|jpe?g)$/i.test(value)) throw new Error(path)
  if ((key === 'focusX' || key === 'focusY') && !/^(?:100|[1-9]?\d)$/.test(value)) throw new Error(path)
  return value
}

export function parseLiveHome(raw: string): { ok: true; content: LiveHomeContent } | { ok: false; field: string } {
  if (!raw || new TextEncoder().encode(raw).byteLength > HOME_LIMITS.bytes) return { ok: false, field: 'size' }
  try {
    const input: unknown = JSON.parse(raw)
    if (!isRecord(input) || input.schema !== 1) return { ok: false, field: 'schema' }
    const recognized = (value: unknown): value is HomeSectionId => typeof value === 'string' && Object.hasOwn(defaultLiveHome.sections, value)
    const { order, hidden } = input
    if (!Array.isArray(order) || !order.every(recognized) || order.length !== defaultLiveHome.order.length || new Set(order).size !== order.length) return { ok: false, field: 'order' }
    if (!Array.isArray(hidden) || !hidden.every(recognized) || hidden.length >= order.length || new Set(hidden).size !== hidden.length) return { ok: false, field: 'hidden' }
    const sections = readField(input.sections, defaultLiveHome.sections, 'sections') as LiveHomeContent['sections']
    const header = readField(input.header, defaultLiveHome.header, 'header') as LiveHomeContent['header']
    const footer = readField(input.footer, defaultLiveHome.footer, 'footer') as LiveHomeContent['footer']
    // Only upgrade the exact original stock layout on documents predating channel editing.
    const legacyStockOrder = isRecord(input.footer) && !Object.hasOwn(input.footer, 'instagramHref') &&
      order.join(',') === Object.keys(defaultLiveHome.sections).join(',')
    return { ok: true, content: { schema: 1, sections, order: legacyStockOrder ? [...defaultLiveHome.order] : order, hidden, header, footer } }
  } catch (error) {
    return { ok: false, field: error instanceof SyntaxError ? 'schema' : (error as Error).message }
  }
}
