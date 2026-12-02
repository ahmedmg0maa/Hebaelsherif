import type { PressMention } from '../data/press'
import type { PressDatabase } from './database'
import { normalizePressInput, type NormalizedPressInput, type PressStatus } from './governance.ts'

type Asset = 'logo' | 'cover'
type BindingValue = string | number | null | ArrayBuffer
type PressRow = {
  id: string
  outlet: string
  title: string
  kind: NormalizedPressInput['kind']
  source_classification: NormalizedPressInput['sourceClassification']
  original_url: string
  published_on: string
  excerpt: string
  is_featured: 0 | 1
  show_home: 0 | 1
  show_about: 0 | 1
  sort: number
  status: PressStatus
  publish_at: string | null
  version: number
  updated_at: string
  has_cover: 0 | 1
  has_logo: 0 | 1
  cover_alt: string | null
  cover_rights: string | null
  logo_rights: string | null
}

export const PRESS_IMAGE_LIMIT = 200 * 1024
const itemColumns = 'id, outlet, title, kind, source_classification, original_url, published_on, excerpt, is_featured, show_home, show_about, sort, status, publish_at, version, updated_at, cover IS NOT NULL AS has_cover, logo IS NOT NULL AS has_logo, cover_alt, cover_rights, logo_rights'
const publicItem = "status IN ('published', 'scheduled') AND (publish_at IS NULL OR publish_at <= ?)"
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function toPressMention(row: PressRow, preview = false): PressMention {
  const assetBase = preview ? '/admin/press/media' : '/press/media'
  return {
    id: row.id,
    outlet: row.outlet,
    title: row.title,
    kind: row.kind,
    sourceClassification: row.source_classification,
    originalUrl: row.original_url,
    publishedOn: row.published_on,
    excerpt: row.excerpt,
    isFeatured: Boolean(row.is_featured),
    imageUrl: row.has_cover ? `${assetBase}/${row.id}/cover` : null,
    logoUrl: row.has_logo ? `${assetBase}/${row.id}/logo` : null,
    imageAlt: row.cover_alt ?? '',
    imageCaption: '',
    imageCredit: '',
  }
}

export async function listCloudflarePress(db: PressDatabase, input: {
  kind?: NormalizedPressInput['kind'] | null
  limit: number
  surface?: 'home' | 'about'
}, now = new Date()) {
  const filter = [publicItem]
  const parameters: BindingValue[] = [now.toISOString()]
  if (input.kind) {
    filter.push('kind = ?')
    parameters.push(input.kind)
  }
  if (input.surface) filter.push(input.surface === 'home' ? 'show_home = 1' : 'show_about = 1')
  const limit = Math.min(100, Math.max(1, Math.trunc(input.limit) || 1))
  const { results } = await db.prepare(`SELECT ${itemColumns} FROM press_items WHERE ${filter.join(' AND ')}
    ORDER BY is_featured DESC, sort, published_on DESC, id LIMIT ?`).bind(...parameters, limit).all<PressRow>()
  return results.map(row => toPressMention(row))
}

export async function listCloudflarePressAdmin(db: PressDatabase, { term = '', offset = 0 }: { term?: string; offset?: number } = {}) {
  const filter = term ? 'WHERE instr(outlet, ?) > 0 OR instr(title, ?) > 0' : ''
  const parameters = term ? [term, term] : []
  const options = db.prepare(`SELECT count(*) AS total FROM press_items ${filter}`)
  const statement = db.prepare(`SELECT ${itemColumns} FROM press_items ${filter}
    ORDER BY updated_at DESC, id LIMIT 25 OFFSET ?`).bind(...parameters, offset)
  const [data, count] = await Promise.all([
    statement.all<PressRow>(),
    (term ? options.bind(...parameters) : options).first<{ total: number }>(),
  ])
  const now = new Date().toISOString()
  const rows = data.results.map(row => row.status === 'scheduled' && row.publish_at && row.publish_at <= now
    ? { ...row, status: 'published' as const }
    : row)
  return { rows, total: count?.total ?? 0 }
}

function imageType(bytes: Uint8Array) {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return 'image/png'
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp'
  return null
}

class InvalidPressAsset extends Error {}

async function imageChanges(data: FormData, asset: Asset): Promise<Record<string, BindingValue>> {
  const field = data.get(asset + '_upload')
  const upload = field instanceof File && field.size > 0 ? field : null
  const remove = data.get(asset + '_remove') === 'on'
  const title = asset === 'logo' ? 'الشعار' : 'الغلاف'
  if (upload && remove) throw new InvalidPressAsset(`اختاري إما استبدال ${title} أو إزالته.`)
  if (!upload && !remove) return {}
  const alt = data.get('cover_alt')?.toString().trim() ?? ''
  const rights = data.get(asset + '_rights')?.toString().trim() ?? ''
  const fields: Record<string, BindingValue> = {
    [asset]: null,
    [asset + '_mime']: null,
    [asset + '_rights']: null,
    ...(asset === 'cover' ? { cover_alt: null } : {}),
  }
  if (!upload) return fields
  if (upload.size > PRESS_IMAGE_LIMIT) throw new InvalidPressAsset(`${title} يتجاوز ٢٠٠ كيلوبايت.`)
  const buffer = await upload.arrayBuffer()
  const detected = imageType(new Uint8Array(buffer))
  if (!detected) throw new InvalidPressAsset(`اختاري صورة فعلية من نوع JPEG أو PNG أو WebP لـ${title}.`)
  if (rights.length < 3 || rights.length > 300 || (asset === 'cover' && (alt.length < 2 || alt.length > 200))) {
    throw new InvalidPressAsset(`أضيفي مرجع حقوق ${title} ووصفًا بديلًا للغلاف عند رفعه.`)
  }
  return {
    [asset]: buffer,
    [asset + '_mime']: detected,
    [asset + '_rights']: rights,
    ...(asset === 'cover' ? { cover_alt: alt } : {}),
  }
}

export async function saveCloudflarePress(db: PressDatabase, actorId: string, form: FormData, now = new Date()) {
  const input = normalizePressInput(form, now)
  if (!input.ok) return input
  const v = input.value
  const version = Number(form.get('version'))
  if (!actorId || (v.id && (!Number.isSafeInteger(version) || version < 1))) {
    return { ok: false as const, error: 'أعيدي فتح السجل قبل حفظ التعديلات.' }
  }
  const id = v.id ?? crypto.randomUUID()
  try {
    const [cover, logo] = await Promise.all([imageChanges(form, 'cover'), imageChanges(form, 'logo')])
    const values: Record<string, BindingValue> = {
      outlet: v.outlet, title: v.title, kind: v.kind, source_classification: v.sourceClassification,
      original_url: v.originalUrl, published_on: v.publishedOn, excerpt: v.excerpt,
      status: v.status, publish_at: v.status === 'scheduled' ? v.publishAt : null,
      is_featured: Number(v.isFeatured), show_home: Number(form.get('show_home') === 'on'),
      show_about: Number(form.get('show_about') === 'on'), sort: v.sort,
      updated_at: now.toISOString(), updated_by: actorId,
      version: v.id ? version + 1 : 1, ...cover, ...logo,
    }
    const keys = Object.keys(values)
    const parameters = Object.values(values)
    if (v.id) {
      const updated = await db.prepare(`UPDATE press_items SET ${keys.map(key => key + ' = ?').join(', ')}
        WHERE id = ? AND version = ? RETURNING id`).bind(...parameters, id, version).first<{ id: string }>()
      if (!updated) return { ok: false as const, error: 'تغيّر السجل منذ فتحه. حدّثي الصفحة وراجعي التعديل الأحدث.' }
    } else {
      await db.prepare(`INSERT INTO press_items (id, ${keys.join(', ')}) VALUES (?, ${keys.map(() => '?').join(', ')})`).bind(id, ...parameters).run()
    }
    return { ok: true as const, id }
  } catch (error) {
    if (error instanceof InvalidPressAsset) return { ok: false as const, error: error.message }
    console.error('Cloudflare press save failed')
    return { ok: false as const, error: 'تعذّر الحفظ. تحققي من تهيئة قاعدة الظهور الإعلامي وأعيدي المحاولة.' }
  }
}

export async function pressAssetResponse(db: PressDatabase, id: string, key: string, preview = false, now = new Date()) {
  if (!UUID.test(id) || (key !== 'logo' && key !== 'cover')) return new Response(null, { status: 404 })
  const filter = preview ? 'id = ?' : 'id = ? AND ' + publicItem
  const parameters = preview ? [id] : [id, now.toISOString()]
  const row = await db.prepare(`SELECT ${key} AS bytes, ${key}_mime AS mime FROM press_items
    WHERE ${filter} AND ${key} IS NOT NULL`).bind(...parameters).first<{ bytes: number[]; mime: string }>()
  if (!row) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(row.bytes), {
    headers: { 'Content-Type': row.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' },
  })
}
