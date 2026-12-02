import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ManagedHomepage } from '@/components/home/ManagedHomepage'
import { requirePermission } from '@/lib/auth/permissions'
import { getHomeDatabase } from '@/lib/home/database'
import { readHomePreview } from '@/lib/home/cloudflare'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'معاينة خاصة للرئيسية', robots: { index: false, follow: false } }

export default async function PrivateHomePreview({ searchParams }: { searchParams: Promise<{ version?: string }> }) {
  if (!await requirePermission('content.manage')) notFound()
  const { version } = await searchParams
  const db = getHomeDatabase()
  if (!db || typeof version !== 'string' || !/^\d{1,10}$/.test(version)) notFound()
  const draft = await readHomePreview(db, Number(version))
  if (!draft) notFound()
  return <ManagedHomepage content={draft} previewVersion={Number(version)} />
}
