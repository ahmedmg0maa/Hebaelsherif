'use client'

import Image from 'next/image'
import { AdminField, AdminSelect, AdminTextarea } from './AdminField'

import { formatCairoLocalDateTime } from '@/lib/booking/cairo-time'
import { ActionFeedback } from '@/components/admin/ActionFeedback'
import { useAdminAction } from '@/components/admin/useAdminAction'

import { deletePressMention, savePressMention } from '@/lib/actions/press'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import type { MediaOption } from '@/lib/data/cms'
import { PRESS_CLASSIFICATIONS, PRESS_CLASSIFICATION_LABELS, PRESS_KINDS, PRESS_KIND_LABELS, PRESS_STATUSES, type PressClassification, type PressKind, type PressStatus } from '@/lib/press/governance'
import { PressCard } from '@/components/press/PressCard'

export type AdminPressRow = {
  id: string; outlet: string; title: string; kind: PressKind; source_classification: PressClassification
  original_url: string; published_on: string; excerpt: string; image_media_id: string | null
  status: PressStatus; publish_at: string | null; is_featured: boolean; sort: number; updated_at: string
  media_assets: { rights_status: string; rights_reference: string } | { rights_status: string; rights_reference: string }[] | null
  preview_image_url?: string | null
  cloudflare?: {
    version: number; show_home: boolean; show_about: boolean; has_cover: boolean; has_logo: boolean
    cover_alt: string | null; cover_rights: string | null; logo_rights: string | null
  }
}

const statusLabels: Record<PressStatus, string> = { draft: 'مسودة', scheduled: 'مجدول', published: 'منشور', archived: 'مؤرشف' }

const check = 'flex items-center gap-2 text-sm font-semibold text-deep-teal'

function CloudflarePressFields({ row }: { row?: AdminPressRow }) {
  const info = row?.cloudflare
  return <>
    {info && <input type="hidden" name="version" value={info.version} />}
    <label className={check}><input type="checkbox" name="show_home" defaultChecked={info?.show_home} />إظهار في الرئيسية</label>
    <label className={check}><input type="checkbox" name="show_about" defaultChecked={info?.show_about} />إظهار في «عن هبة»</label>
    {(['cover', 'logo'] as const).map(asset => {
      const name = asset === 'cover' ? 'الغلاف' : 'الشعار'
      const hasAsset = asset === 'cover' ? info?.has_cover : info?.has_logo
      const rights = asset === 'cover' ? info?.cover_rights : info?.logo_rights
      return <div key={asset} className="space-y-3 rounded-xl border border-line p-4 md:col-span-2">
        <AdminField label={hasAsset ? 'استبدال ' + name : 'رفع ' + name} name={asset + '_upload'} type="file" accept="image/jpeg,image/png,image/webp" hint="اختاري صورة JPEG أو PNG أو WebP حتى ٢٠٠ كيلوبايت." example="صورة مرخّصة من صفحة المادة الأصلية" />
        <AdminField label={'مرجع حقوق ' + name + ' عند الرفع'} name={asset + '_rights'} maxLength={300} hint="مطلوب عند إضافة ملف. احفظي وصفًا مختصرًا لإذن الاستخدام." example="رقم الترخيص أو رابط إذن النشر" />
        {rights && <p className="break-words text-sm text-text-soft">مرجع الحقوق المحفوظ: {rights}</p>}
        {asset === 'cover' && <AdminField label="وصف بديل للغلاف عند الرفع" name="cover_alt" maxLength={200} hint="مطلوب عند رفع الغلاف، لشرح ما فيه لمن لا ترى الصورة." example="هبة خلال حوار عن ترتيب الأولويات" />}
        {hasAsset && <label className={check}><input type="checkbox" name={asset + '_remove'} />إزالة {name} المحفوظ</label>}
      </div>
    })}
  </>
}

function PressFields({ row, media, cloudflare }: { row?: AdminPressRow; media: MediaOption[]; cloudflare: boolean }) {
  return <>
    {row && <input type="hidden" name="id" value={row.id} />}
    <div className="grid gap-3 md:grid-cols-2">
      <AdminField label="الجهة الأصلية" name="outlet" defaultValue={row?.outlet ?? ''} minLength={2} maxLength={160} required />
      <AdminField label="عنوان الظهور" name="title" defaultValue={row?.title ?? ''} minLength={4} maxLength={240} required />
      <AdminSelect label="شكل المادة" name="kind" hint="اختاري كيف نُشرت المادة." example="بودكاست لحلقة صوتية" defaultValue={row?.kind ?? 'article'}>{PRESS_KINDS.map((kind) => <option key={kind} value={kind}>{PRESS_KIND_LABELS[kind]}</option>)}</AdminSelect>
      <AdminSelect label="علاقتنا بالجهة الناشرة" name="source_classification" hint="اختاري العلاقة الفعلية كي تظهر بوضوح للزائرة." example="قناة مملوكة إذا نُشر المحتوى على حساب هبة" defaultValue={row?.source_classification ?? 'independent_editorial'}>{PRESS_CLASSIFICATIONS.map((kind) => <option key={kind} value={kind}>{PRESS_CLASSIFICATION_LABELS[kind]}</option>)}</AdminSelect>
      <AdminField className="grid gap-1 text-sm font-semibold text-deep-teal md:col-span-2" label="رابط المادة الأصلية" name="original_url" type="url" pattern="https://.*" dir="ltr" defaultValue={row?.original_url ?? ''} required />
      <AdminField label="تاريخ الظهور" name="published_on" type="date" hint="تاريخ إصدار المادة الأصلية لدى الجهة." example="يوم بث اللقاء" defaultValue={row?.published_on ?? ''} required />
      {!cloudflare && <AdminSelect label="صورة من المكتبة" name="image_media_id" defaultValue={row?.image_media_id ?? ''}><option value="">دون صورة</option>{media.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</AdminSelect>}
      <AdminTextarea className="grid gap-1 text-sm font-semibold text-deep-teal md:col-span-2" label="مقتطف محدود — لا تنسخي مقالًا كاملًا" name="excerpt" rows={4} maxLength={500} defaultValue={row?.excerpt ?? ''} />
      <AdminSelect label="حالة الظهور للزائرات" name="status" hint="احفظي مسودة للمراجعة أو اختاري النشر أو الجدولة. الأرشفة تخفي المادة." example="مسودة أثناء مراجعة رابط المصدر" defaultValue={row?.status ?? 'draft'}>{PRESS_STATUSES.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</AdminSelect>
      <AdminField label="موعد النشر بتوقيت القاهرة" name="publish_at" type="datetime-local" defaultValue={(row?.publish_at ? formatCairoLocalDateTime(row.publish_at) : '') ?? ''} />
      <AdminField label="ترتيب العرض" name="sort" type="number" min={0} max={10000} hint="تسبق المواد المميّزة غيرها، ثم يأتي الرقم الأصغر أولًا." example="10 قبل 20" defaultValue={row?.sort ?? 100} />
      <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold text-deep-teal"><input name="is_featured" type="checkbox" defaultChecked={row?.is_featured ?? false} />إبراز المادة في الأماكن المختارة</label>
      {cloudflare && <CloudflarePressFields row={row} />}
    </div>
  </>
}

function PressEditor({ row, media, cloudflare }: { row?: AdminPressRow; media: MediaOption[]; cloudflare: boolean }) {
  const { busy, feedback, run } = useAdminAction()
  const form = <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); const form = event.currentTarget, data = new FormData(form); if (await run(() => savePressMention(data), 'حُفظ السجل وسجل التدقيق.')) { if (!row) form.reset() } }}>
    <fieldset key={row?.cloudflare?.version} disabled={busy}><PressFields row={row} media={media} cloudflare={cloudflare} /></fieldset>
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" size="sm" disabled={busy}>{row ? 'حفظ التعديلات' : 'حفظ الظهور'}</Button>
      {row && !cloudflare && <Button type="button" size="sm" variant="burgundy" disabled={busy} onClick={async () => { if (window.confirm('هل تريدين حذف هذا الظهور؟')) await run(() => deletePressMention(row.id), 'حُذف السجل.') }}>حذف آمن</Button>}
      <ActionFeedback feedback={feedback} />
    </div>
  </form>
  if (!row) return <section className="rounded-2xl border border-line bg-surface-raised p-5"><h2 className="mb-4 text-xl font-bold text-deep-teal">إضافة ظهور موثّق</h2>{form}</section>
  const rights = Array.isArray(row.media_assets) ? row.media_assets[0] : row.media_assets
  const cleared = rights?.rights_status && rights.rights_status !== 'unverified' && rights.rights_reference
  const mention = {
    id: row.id, outlet: row.outlet, title: row.title, kind: row.kind, sourceClassification: row.source_classification,
    originalUrl: row.original_url, publishedOn: row.published_on, excerpt: row.excerpt, isFeatured: row.is_featured,
    imageUrl: row.preview_image_url ?? null, imageAlt: row.cloudflare?.cover_alt ?? '', imageCaption: '', imageCredit: '',
  }
  return <details className="rounded-2xl border border-line bg-surface-raised p-5">
    <summary className="cursor-pointer list-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-bold text-deep-teal">{row.title}</h2><p className="mt-1 text-sm text-text-soft">{row.outlet} · {PRESS_KIND_LABELS[row.kind]}</p></div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={row.status === 'published' ? 'success' : row.status === 'scheduled' ? 'pending' : 'sand'}>{statusLabels[row.status]}</Badge>
          {row.image_media_id && <Badge tone={cleared ? 'teal' : 'danger'}>{cleared ? 'حقوق الصورة موثقة' : 'حقوق الصورة ناقصة'}</Badge>}
        </div>
      </div>
    </summary>
    <div className="mt-5 space-y-5 border-t border-line pt-5">
      {form}
      <details className="rounded-xl border border-dashed border-antique-gold/50 p-4">
        <summary className="cursor-pointer text-sm font-bold text-deep-teal">معاينة البطاقة بعد الحفظ</summary>
        {row.cloudflare?.has_logo && <Image className="mt-4 max-h-16 w-auto max-w-32 object-contain" unoptimized width={128} height={64} alt={`شعار ${row.outlet}`} src={`/admin/press/media/${row.id}/logo`} />}
        <div className="mt-4"><PressCard preview headingLevel={3} mention={mention} /></div>
      </details>
    </div>
  </details>
}

export function PressManager({ rows, media = [], cloudflare = false }: { rows: AdminPressRow[]; media?: MediaOption[]; cloudflare?: boolean }) {
  return <div className="space-y-5"><PressEditor media={media} cloudflare={cloudflare} />{rows.map((row) => <PressEditor key={row.id} row={row} media={media} cloudflare={cloudflare} />)}</div>
}
