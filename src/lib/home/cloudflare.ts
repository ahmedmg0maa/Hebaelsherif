import { defaultLiveHome, type LiveHomeContent } from './live-content.ts'
import { parseLiveHome } from './live-validation.ts'
import { getHomeDatabase, type HomeDatabase } from './database.ts'
import type { D1Statement } from '../press/database.ts'
import type { PreparedHomeImage } from './images.ts'

type StoredHome = { version: number; draft: string; published: string | null; published_version: number | null }
type Revision = { version: number; operation: 'save' | 'publish' | 'restore'; created_at: string; restored_from: number | null }

function decoded(raw: string) {
  const parsed = parseLiveHome(raw)
  if (!parsed.ok) throw new Error('Invalid stored homepage document')
  return parsed.content
}

export async function readPublicHome() {
  const db = getHomeDatabase()
  if (!db) return defaultLiveHome
  try {
    const row = await db.prepare('SELECT published FROM home_current WHERE id = 1').first<Pick<StoredHome, 'published'>>()
    return row?.published ? decoded(row.published) : defaultLiveHome
  } catch {
    console.error('Published homepage unavailable; serving the bundled homepage')
    return defaultLiveHome
  }
}

export async function readHomeEditor(db: HomeDatabase) {
  const [row, revisions] = await Promise.all([
    db.prepare('SELECT version, draft, published, published_version FROM home_current WHERE id = 1').first<StoredHome>(),
    db.prepare('SELECT version, operation, created_at, restored_from FROM home_revisions ORDER BY version DESC LIMIT 20').all<Revision>(),
  ])
  return {
    version: row?.version ?? 0,
    draft: row ? decoded(row.draft) : defaultLiveHome,
    published: row?.published ? decoded(row.published) : defaultLiveHome,
    publishedVersion: row?.published_version ?? 0,
    revisions: revisions.results,
  }
}

export async function readHomePreview(db: HomeDatabase, version: number) {
  const row = await db.prepare('SELECT version, draft FROM home_current WHERE id = 1').first<Pick<StoredHome, 'version' | 'draft'>>()
  if (version !== (row?.version ?? 0)) return null
  return row ? decoded(row.draft) : defaultLiveHome
}

type HomeWrite = { version: number; actor: string } & (
  { operation: 'save'; draft: LiveHomeContent; image?: PreparedHomeImage } | { operation: 'publish' } | { operation: 'restore'; revision: number }
)

async function writeDraft(db: HomeDatabase, statement: D1Statement, version: number, stamp: string, image?: PreparedHomeImage) {
  if (!image) return statement.first<{ version: number }>()
  // Use the same compare-and-swap condition for the blob and the draft. D1 rolls both back if the audit trigger fails.
  const saveImage = db.prepare(`INSERT INTO home_images (id, mime, image, created_at)
    SELECT ?, ?, ?, ? WHERE COALESCE((SELECT version FROM home_current WHERE id = 1), 0) = ?
    ON CONFLICT (id) DO NOTHING`).bind(image.id, image.mime, image.bytes, stamp, version)
  const [, write] = await db.batch<{ version: number }>([saveImage, statement])
  return write.results[0] ?? null
}

export async function writeHome(db: HomeDatabase, input: HomeWrite, now = new Date()) {
  const { version, operation, actor } = input
  const stamp = now.toISOString()
  if (operation === 'save' && version === 0) {
    const insert = db.prepare(`INSERT INTO home_current (id, version, draft, actor, updated_at, operation)
      VALUES (1, 1, ?, ?, ?, 'save') ON CONFLICT (id) DO NOTHING RETURNING version`)
      .bind(JSON.stringify(input.draft), actor, stamp)
    return writeDraft(db, insert, version, stamp, input.image)
  }
  if (operation === 'publish') {
    return db.prepare(`UPDATE home_current SET version = version + 1, published = draft, published_version = version + 1,
      actor = ?, updated_at = ?, operation = 'publish', restored_from = NULL
      WHERE id = 1 AND version = ? AND published IS NOT draft RETURNING version`)
      .bind(actor, stamp, version).first<{ version: number }>()
  }
  let document: LiveHomeContent
  if (operation === 'save') document = input.draft
  else if (input.revision === 0) document = defaultLiveHome
  else {
    const previous = await db.prepare('SELECT snapshot FROM home_revisions WHERE version = ?').bind(input.revision).first<{ snapshot: string }>()
    if (!previous) return null
    document = decoded(previous.snapshot)
  }
  const update = db.prepare(`UPDATE home_current SET version = version + 1, draft = ?, actor = ?, updated_at = ?, operation = ?, restored_from = ?
    WHERE id = 1 AND version = ? RETURNING version`)
    .bind(JSON.stringify(document), actor, stamp, operation, operation === 'restore' ? input.revision : null, version)
  return writeDraft(db, update, version, stamp, operation === 'save' ? input.image : undefined)
}
