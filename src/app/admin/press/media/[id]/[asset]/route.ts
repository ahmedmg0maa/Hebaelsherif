import { getPressDatabase } from '@/lib/press/database'
import { pressAssetResponse } from '@/lib/press/cloudflare'
import { requirePermission } from '@/lib/auth/permissions'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const db = getPressDatabase()
  if (!db || !await requirePermission('press.manage')) return new Response(null, { status: 404 })
  const { id, asset } = await params
  return pressAssetResponse(db, id, asset, true)
}
