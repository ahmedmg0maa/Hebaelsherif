import Link from 'next/link'
import type { Metadata } from 'next'
import { LiveHomeEditor } from '@/components/admin/LiveHomeEditor'
import { requirePermission } from '@/lib/auth/permissions'
import { readHomeEditor } from '@/lib/home/cloudflare'
import { getHomeDatabase } from '@/lib/home/database'

export const metadata: Metadata = { title: 'إدارة الرئيسية — هبة الشريف' }
export const dynamic = 'force-dynamic'

export default async function AdminHomepage() {
  if (!await requirePermission('content.manage', { redirectOnFailure: true })) return null
  const db = getHomeDatabase()
  let editor: Awaited<ReturnType<typeof readHomeEditor>> | null = null
  try { if (db) editor = await readHomeEditor(db) } catch { console.error('Homepage editor could not load D1') }
  const canPublish = Boolean(editor && await requirePermission('content.publish'))
  return <div className="mx-auto max-w-5xl space-y-6">
    <Link href="/admin/pages" className="text-sm font-semibold underline">الصفحات</Link>
    <header><h1 className="text-3xl font-bold text-deep-teal">إدارة الرئيسية</h1><p className="mt-2 text-text-soft">عدّلي النصوص والصور والروابط، ثم احفظي المسودة وراجعيها قبل إظهارها للزائرات.</p></header>
    {editor ? <LiveHomeEditor initial={editor} canPublish={canPublish} /> : <p role="alert" className="rounded-xl border border-line p-4">تعذّر تحميل محرر الرئيسية. راجعي ربط قاعدة Cloudflare والترحيلات ثم أعيدي فتح الصفحة.</p>}
  </div>
}
