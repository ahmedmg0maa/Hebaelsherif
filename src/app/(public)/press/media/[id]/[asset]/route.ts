import { getPressDatabase } from '@/lib/press/database'
import { pressAssetResponse } from '@/lib/press/cloudflare'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const db = getPressDatabase()
  if (!db) return new Response(null, { status: 404 })
  const { id, asset } = await params
  return pressAssetResponse(db, id, asset)
}
