import { HOME_IMAGE_LIMIT, HOME_MEDIA_PREFIX, homeImageId } from './image-reference.ts'
import { defaultLiveHome, type HomeSectionId, type LiveHomeContent } from './live-content.ts'
import type { HomeDatabase } from './database.ts'

export type PreparedHomeImage = { id: string; mime: string; bytes: ArrayBuffer }

function rasterMime(bytes: ArrayBuffer) {
  if (bytes.byteLength < 20) return null
  const view = new DataView(bytes)
  const tail = bytes.byteLength - 2
  if (view.getUint16(0) === 0xffd8 && view.getUint8(2) === 0xff && view.getUint16(tail) === 0xffd9) return 'image/jpeg'
  if (bytes.byteLength >= 45 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452 && view.getUint32(bytes.byteLength - 8) === 0x49454e44) return 'image/png'
  if (view.getUint32(0) === 0x52494646 && view.getUint32(4, true) === bytes.byteLength - 8 && view.getUint32(8) === 0x57454250 &&
    [0x56503820, 0x5650384c, 0x56503858].includes(view.getUint32(12))) return 'image/webp'
  return null
}

export async function prepareHomeImage(file: File): Promise<{ image: PreparedHomeImage } | { error: string }> {
  if (file.size < 1 || file.size > HOME_IMAGE_LIMIT) return { error: 'اختاري صورة بحجم لا يتجاوز ٥٠٠ كيلوبايت.' }
  const bytes = await file.arrayBuffer()
  const mime = rasterMime(bytes)
  if (!mime) return { error: 'الملف ليس صورة JPEG أو PNG أو WebP صالحة للعرض.' }
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return { image: { id: Buffer.from(digest).toString('hex'), mime, bytes } }
}

export function attachHomeImage(content: LiveHomeContent, section: string, image: PreparedHomeImage) {
  if (!Object.hasOwn(defaultLiveHome.sections, section)) return false
  const item = content.sections[section as HomeSectionId]
  if (!('image' in item)) return false
  item.image = HOME_MEDIA_PREFIX + image.id
  return true
}

export async function homeImagesExist(db: HomeDatabase, content: LiveHomeContent, pending?: PreparedHomeImage) {
  const identifiers = new Set(Object.values(content.sections).flatMap(section => {
    const id = 'image' in section && homeImageId(section.image)
    return id && id !== pending?.id ? [id] : []
  }))
  if (!identifiers.size) return true
  const row = await db.prepare(`SELECT count(*) AS found FROM home_images WHERE id IN (${[...identifiers].map(() => '?').join(',')})`)
    .bind(...identifiers).first<{ found: number }>()
  return row?.found === identifiers.size
}

export async function homeImageResponse(db: HomeDatabase, id: string, draftVersion?: number) {
  const draft = draftVersion !== undefined
  const column = draft ? 'draft' : 'published'
  const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' }
  const row = await db.prepare(`SELECT image, mime FROM home_images WHERE id = ? AND EXISTS (
    SELECT 1 FROM home_current AS home, json_each(home.${column}, '$.sections') AS section
    WHERE home.id = 1 AND json_extract(section.value, '$.image') = ?
    ${draft ? 'AND home.version = ?' : "AND NOT EXISTS (SELECT 1 FROM json_each(home.published, '$.hidden') AS hidden WHERE hidden.value = section.key)"}
  )`).bind(id, HOME_MEDIA_PREFIX + id, ...(draft ? [draftVersion] : [])).first<{ image: number[]; mime: string }>()
  if (!row) return new Response(null, { status: 404, headers: privateHeaders })
  return new Response(new Uint8Array(row.image), { headers: { ...privateHeaders, 'Content-Type': row.mime } })
}
