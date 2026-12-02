import type { Metadata } from 'next'
import Link from 'next/link'
import { requirePermission } from '@/lib/auth/permissions'
import { adminList, getPublicMediaOptions } from '@/lib/data/cms'
import { PressManager, type AdminPressRow } from '@/components/admin/PressManager'
import { getPressDatabase } from '@/lib/press/database'
import { listCloudflarePressAdmin } from '@/lib/press/cloudflare'

export const metadata: Metadata = { title: 'الظهور الإعلامي — الإدارة' }
export const dynamic = 'force-dynamic'

export default async function AdminPressPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requirePermission('press.manage', { redirectOnFailure: true })
  const database = getPressDatabase()
  if (database) {
    const query = await searchParams
    const term = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
    const parsed = Number(query.page ?? '1')
    const page = Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 1_000_000 ? parsed : 1
    let result
    try {
      result = await listCloudflarePressAdmin(database, { term, offset: (page - 1) * 25 })
    } catch {
      return <div className="mx-auto max-w-5xl space-y-4"><h1 className="text-3xl font-bold">حضور إعلامي</h1><p role="alert">تعذّر تحميل سجلات الظهور الإعلامي. راجعي تهيئة القاعدة، ثم أعيدي المحاولة.</p></div>
    }
    const rows: AdminPressRow[] = result.rows.map(row => ({
      ...row,
      is_featured: Boolean(row.is_featured),
      media_assets: null,
      image_media_id: null,
      preview_image_url: row.has_cover ? `/admin/press/media/${row.id}/cover` : null,
      cloudflare: {
        version: row.version, show_home: Boolean(row.show_home), show_about: Boolean(row.show_about),
        has_cover: Boolean(row.has_cover), has_logo: Boolean(row.has_logo), cover_alt: row.cover_alt,
        cover_rights: row.cover_rights, logo_rights: row.logo_rights,
      },
    }))
    const pageCount = Math.max(1, Math.ceil(result.total / 25))
    const pageUrl = (value: number) => '/admin/press?' + new URLSearchParams({ q: term, page: String(value) })
    return <div className="mx-auto max-w-5xl space-y-7">
      <header><h1 className="text-3xl font-bold text-deep-teal">حضور إعلامي</h1><p className="mt-2 leading-loose text-text-soft">حددي لكل مادة أين تظهر. النشر يضيفها إلى الأرشيف، ويمكن إبرازها في الرئيسية أو صفحة «عن هبة».</p></header>
      <form method="get" action="/admin/press" className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2 text-sm font-semibold">ابحثي باسم الجهة أو عنوان المادة
          <input type="search" name="q" defaultValue={term} maxLength={100} className="min-h-11 rounded-lg border border-line bg-surface-raised px-3" />
        </label>
        <button type="submit" className="min-h-11 rounded-lg bg-deep-teal px-4 text-on-dark">بحث</button>
        {term && <Link href="/admin/press" className="min-h-11 content-center underline">مسح البحث</Link>}
      </form>
      <p className="text-sm text-text-soft">عدد النتائج {result.total.toLocaleString('ar-EG')}</p>
      {rows.length === 0 && <p className="text-sm text-text-soft">لا توجد سجلات مطابقة.</p>}
      {pageCount > 1 || page > 1 ? <nav aria-label="صفحات الظهور الإعلامي" className="flex flex-wrap items-center gap-4 text-sm">
        {page > 1 && <Link href={pageUrl(Math.min(page - 1, pageCount))} className="underline">السابق</Link>}
        <span>الصفحة {page.toLocaleString('ar-EG')} من {pageCount.toLocaleString('ar-EG')}</span>
        {page < pageCount && <Link href={pageUrl(page + 1)} className="underline">التالي</Link>}
      </nav> : null}
      <PressManager rows={rows} cloudflare />
    </div>
  }
  const [rawRows, media] = await Promise.all([
    adminList<AdminPressRow>('press_mentions', 'id, outlet, title, kind, source_classification, original_url, published_on, excerpt, image_media_id, status, publish_at, is_featured, sort, updated_at, media_assets(rights_status, rights_reference)', { orderBy: 'updated_at' }),
    getPublicMediaOptions(),
  ])
  const rows = rawRows.map((row) => ({ ...row, preview_image_url: media.find((item) => item.id === row.image_media_id)?.url ?? null }))
  return <div className="mx-auto max-w-5xl space-y-7"><header><p className="text-sm font-bold text-antique-gold">مصادر وحقوق قبل النشر</p><h1 className="mt-1 text-3xl font-bold text-deep-teal">الظهور الإعلامي</h1><p className="mt-2 max-w-3xl leading-loose text-text-soft">سجّلي الرابط الأصلي والتصنيف الحقيقي. القناة المملوكة أو الشراكة لا تظهر كصحافة مستقلة، والصورة لا تُنشر دون حقوق موثقة في مكتبة الوسائط.</p></header><PressManager rows={rows} media={media} /></div>
}
