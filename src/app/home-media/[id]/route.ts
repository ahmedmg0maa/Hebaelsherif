import { requirePermission } from '@/lib/auth/permissions'
import { getHomeDatabase } from '@/lib/home/database'
import { HOME_IMAGE_ID } from '@/lib/home/image-reference'
import { homeImageResponse } from '@/lib/home/images'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  const { id } = await params
  const db = getHomeDatabase()
  if (!db || !HOME_IMAGE_ID.test(id)) return notFound()
  const draft = new URL(request.url).searchParams.get('draft')
  if (draft === null) return homeImageResponse(db, id)
  if (!/^\d{1,10}$/.test(draft) || !await requirePermission('content.manage')) return notFound()
  return homeImageResponse(db, id, Number(draft))
}
