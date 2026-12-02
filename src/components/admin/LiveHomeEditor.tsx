'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AdminField, AdminTextarea } from '@/components/admin/AdminField'
import { Button } from '@/components/ui/Button'
import { changeLiveHome } from '@/lib/actions/live-home'
import type { readHomeEditor } from '@/lib/home/cloudflare'
import { defaultLiveHome, homeSectionLabels, type HomeSectionId, type LiveHomeContent } from '@/lib/home/live-content'
import { HOME_IMAGE_LIMIT, homeImageId } from '@/lib/home/image-reference'
import { homeFieldLimit, HOME_LIMITS, isChannelField } from '@/lib/home/live-validation'

type EditorState = Awaited<ReturnType<typeof readHomeEditor>>
type EditorObject = { [key: string]: string | Record<string, string>[] }

const fieldLabels: Record<string, string> = {
  heading: 'عنوان القسم', title: 'العنوان', eyebrow: 'مقدمة قصيرة', lead: 'الوصف', body: 'النص', text: 'النص',
  headlineStart: 'السطر الأول · البداية', headlineAccent: 'السطر الأول · التتمة',
  headlineMiddle: 'السطر الثاني · البداية', headlinePath: 'السطر الثاني · التتمة', headlineEnd: 'السطر الثالث · البداية', headlineAwareness: 'الكلمة المميزة في السطر الثالث',
  credentialLabel: 'اسم الاعتماد المختصر', closing: 'عبارة ختامية', items: 'عناصر القسم', reviewItems: 'أسئلة المراجعة',
  label: 'عبارة الرابط', href: 'وجهة الرابط', primaryLabel: 'عبارة الزر الأول', primaryHref: 'وجهة الزر الأول',
  secondaryLabel: 'عبارة الزر الثاني', secondaryHref: 'وجهة الزر الثاني', image: 'الصورة', alt: 'وصف الصورة لقارئة الشاشة',
  focusX: 'موضع القص أفقيًا', focusY: 'موضع القص رأسيًا', facebookHref: 'رابط صفحة فيسبوك',
  instagramHref: 'رابط إنستغرام', youtubeHref: 'رابط قناة يوتيوب', linkedinHref: 'رابط لينكدإن', tiktokHref: 'رابط تيك توك',
  workspace: 'عنوان مساحة التطبيق', idea: 'الفكرة', explanation: 'شرح الفكرة', example: 'مثال تطبيقي', thoughtLabel: 'سؤال التطبيق الأول',
  stepLabel: 'سؤال التطبيق الثاني', reviewHeading: 'عنوان المراجعة', platformHeading: 'عنوان روابط التجارب', platform: 'روابط التجارب',
  aboutHeading: 'عنوان روابط المنصة', about: 'روابط المنصة', legalHeading: 'عنوان روابط الخصوصية', legal: 'روابط الخصوصية',
}
const longFields = new Set(['lead', 'body', 'text', 'explanation', 'example'])
const examples: Record<string, [string, string]> = {
  image: ['اكتبي اسم صورة من صور الموقع أو مسار صورة عامة جاهزة.', 'about أو /images/home/about.webp'],
  alt: ['صِفي ما في الصورة باختصار. اتركيها فارغة إذا كانت للزخرفة فقط.', 'مقعدان متقابلان قرب النافذة'],
  focusX: ['اختاري من صفر (اليسار) إلى ١٠٠ (اليمين).', '50 لمنتصف الصورة'],
  focusY: ['اختاري من صفر (أعلى) إلى ١٠٠ (أسفل).', '35 لإبقاء الجزء العلوي أوضح'],
  instagramHref: ['أضيفي رابط حسابك الرسمي ليظهر في التذييل، أو اتركيه فارغًا.', 'https://www.instagram.com/your.account'],
  youtubeHref: ['أضيفي رابط القناة ليظهر رمز يوتيوب، أو اتركيه فارغًا.', 'https://www.youtube.com/@yourchannel'],
  linkedinHref: ['أضيفي رابط الملف المهني أو صفحة الأكاديمية، أو اتركيه فارغًا.', 'https://www.linkedin.com/in/your-profile'],
  tiktokHref: ['أضيفي رابط الحساب الذي تريدين عرض فيديوهاته، أو اتركيه فارغًا.', 'https://www.tiktok.com/@youraccount'],
  facebookHref: ['اكتبي رابط الصفحة الرسمية على فيسبوك. اتركيه فارغًا لإخفاء الأيقونة.', 'رابط صفحة المنصة الذي يبدأ بـ https://www.facebook.com/'],
}

function Field({ field, path, value, sample, set }: { field: string; path: string; value: string; sample: string; set: (value: string) => void }) {
  const isLink = field === 'href' || field.endsWith('Href')
  const label = fieldLabels[field] ?? field
  const [hint, example] = examples[field] ?? (isLink
    ? ['اكتبي مسار صفحة عامة أو اسم قسم يبدأ بعلامة #.', sample]
    : ['اكتبي الصياغة التي تريدين أن تظهر للزائرات.', sample])
  const props = {
    label, name: path, value, hint, example, maxLength: homeFieldLimit(field, path),
    required: field !== 'alt' && !isChannelField(field),
  }
  return longFields.has(field)
    ? <AdminTextarea {...props} rows={3} onChange={event => set(event.target.value)} />
    : <AdminField {...props} dir={isLink || field === 'image' || field.startsWith('focus') ? 'ltr' : 'auto'} onChange={event => set(event.target.value)} />
}

function replaceAt<T>(items: T[], index: number, value: T): T[] {
  return items.map((entry, i) => i === index ? value : entry)
}

function ordered<T>(values: T[], from: number, to: number): T[] {
  const result = [...values]
  const [entry] = result.splice(from, 1)
  result.splice(to, 0, entry)
  return result
}

function Fields({ path, values, template, set }: { path: string; values: EditorObject; template: EditorObject; set: (value: EditorObject) => void }) {
  const change = (key: string, value: EditorObject[string]) => set({ ...values, [key]: value })
  return <div className="grid gap-4 md:grid-cols-2">
    {Object.entries(template).filter(([key]) => key !== 'credentialLabel').map(([key, sample]) => typeof sample === 'string'
      ? <Field key={key} field={key} path={`${path}.${key}`} value={String(values[key])} sample={sample || 'اكتبي نصًا مختصرًا'} set={value => change(key, value)} />
      : <fieldset key={key} className="space-y-3 rounded-xl border border-line px-4 pb-4 md:col-span-2">
        <legend className="px-2 font-bold text-deep-teal">{fieldLabels[key]}</legend>
        <p className="text-sm text-text-soft">استخدمي الأزرار لتغيير ترتيب العناصر كما تظهر في الصفحة، أو أضيفي عنصرًا جديدًا.</p>
        {(values[key] as Record<string, string>[]).map((row, index, rows) => <div key={index} className="grid gap-3 rounded-xl bg-ivory/50 p-3 md:grid-cols-2">
          {Object.entries(sample[0]).map(([field, example]) => <Field key={field} field={field} path={`${path}.${key}.${index + 1}.${field}`} value={row[field]} sample={example}
            set={value => change(key, replaceAt(rows, index, { ...row, [field]: value }))} />)}
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="button" size="sm" variant="ghost" disabled={!index} onClick={() => change(key, ordered(rows, index, index - 1))}>حرّكي لأعلى</Button>
            <Button type="button" size="sm" variant="ghost" disabled={index === rows.length - 1} onClick={() => change(key, ordered(rows, index, index + 1))}>حرّكي لأسفل</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => change(key, rows.filter((_, i) => i !== index))}>إزالة العنصر</Button>
          </div>
        </div>)}
        <Button type="button" size="sm" variant="secondary" disabled={(values[key] as unknown[]).length >= HOME_LIMITS.rows}
          onClick={() => change(key, [...values[key] as Record<string, string>[], Object.fromEntries(Object.keys(sample[0]).map(field => [field, '']))])}>إضافة عنصر</Button>
      </fieldset>)}
  </div>
}

function changesBetween(draft: LiveHomeContent, live: LiveHomeContent) {
  const different = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)
  const changed: { id: string; label: string; detail: string }[] = draft.order.filter(id => different(draft.sections[id], live.sections[id]) || draft.hidden.includes(id) !== live.hidden.includes(id))
    .map(id => ({ id, label: homeSectionLabels[id], detail: draft.hidden.includes(id) ? 'مخفي في المسودة' : live.hidden.includes(id) ? 'سيظهر بعد النشر' : 'تغيّر المحتوى' }))
  if (different(draft.order, live.order)) changed.push({ id: 'order', label: 'ترتيب الأقسام', detail: 'تغيّر الترتيب' })
  if (different(draft.header, live.header)) changed.push({ id: 'header', label: 'قائمة أعلى الصفحة', detail: 'تغيرت القائمة' })
  if (different(draft.footer, live.footer)) changed.push({ id: 'footer', label: 'أسفل الصفحة', detail: 'تغيرت الروابط أو النصوص' })
  return changed
}

function readableField(path: string) {
  if (path === 'size') return 'حجم محتوى المسودة'
  if (path === 'hidden') return 'أبقي قسمًا واحدًا ظاهرًا على الأقل'
  const parts = path.split('.')
  const field = fieldLabels[parts.at(-1) ?? '']
  const section = parts[0] === 'header' ? 'قائمة أعلى الصفحة' : parts[0] === 'footer' ? 'أسفل الصفحة' : homeSectionLabels[parts[1] as keyof typeof homeSectionLabels]
  return [section, field].filter(Boolean).join(' · ')
}

export function LiveHomeEditor({ initial, canPublish }: { initial: EditorState; canPublish: boolean }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial.draft)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string }>()
  const [pending, setPending] = useState<{ section: HomeSectionId; file: File }>()
  const [confirm, setConfirm] = useState(false)
  const dirty = Boolean(pending) || JSON.stringify(draft) !== JSON.stringify(saved.draft)
  const comparison = changesBetween(saved.draft, saved.published)

  async function run(operation: 'save' | 'publish' | 'restore', revision?: number) {
    if (busy) return
    setBusy(true)
    setFeedback(undefined)
    try {
      let payload: string | number | FormData | undefined = revision
      if (operation === 'save') {
        payload = JSON.stringify(draft)
        if (pending) {
          const upload = new FormData()
          upload.set('draft', payload)
          upload.set('section', pending.section)
          upload.set('image', pending.file)
          payload = upload
        }
      }
      const result = await changeLiveHome(operation, saved.version, payload)
      if (!result.ok) {
        const field = result.field ? readableField(result.field) : ''
        setFeedback({ ok: false, text: field ? `${result.error} ${field}` : result.error })
        return
      }
      setSaved(result.editor)
      setDraft(result.editor.draft)
      setPending(undefined)
      setConfirm(false)
      setFeedback({ ok: true, text: operation === 'publish' ? 'نُشرت الرئيسية للزائرات.' : operation === 'restore' ? 'استُعيدت النسخة إلى المسودة للمراجعة.' : 'حُفظت المسودة.' })
    } catch {
      setFeedback({ ok: false, text: 'تعذّر تأكيد النتيجة. تحققي من الاتصال وراجعي النسخة المحفوظة قبل إعادة المحاولة.' })
    } finally { setBusy(false) }
  }

  return <div className="space-y-5">
    <div className="space-y-4 rounded-2xl border border-line bg-surface-raised p-5">
      <p className="text-sm text-text-soft">{saved.version ? `نسخة العمل ${saved.version}` : 'تبدأ المسودة من محتوى الرئيسية الحالي'} · {saved.publishedVersion ? `المنشور ${saved.publishedVersion}` : 'النسخة الأساسية ظاهرة للزائرات'}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" disabled={busy || (!dirty && saved.version > 0)} onClick={() => run('save')}>حفظ المسودة</Button>
        <a href={`/home-preview?version=${saved.version}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center px-3 font-bold underline">معاينة النسخة المحفوظة <span className="sr-only">تفتح في تبويب جديد</span></a>
        <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center px-3 underline">فتح الرئيسية العامة</Link>
      </div>
      {dirty && <p className="text-sm font-semibold text-burgundy">توجد تعديلات على هذه الشاشة. احفظيها أولًا لرؤيتها في المعاينة.</p>}
      {pending && <p className="text-sm text-text-soft" role="status">صورة {homeSectionLabels[pending.section]} جاهزة للحفظ. <bdi>{pending.file.name}</bdi></p>}
      {feedback && <p role={feedback.ok ? 'status' : 'alert'} className={feedback.ok ? 'font-semibold text-deep-teal' : 'font-semibold text-burgundy'}>{feedback.text}</p>}
      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer font-bold">مقارنة المسودة المحفوظة مع المنشور</summary>
        {comparison.length === 0 ? <p className="mt-2 text-sm">محتوى المسودة المحفوظة مطابق للمحتوى المعروض.</p>
          : <ul className="mt-3 list-disc space-y-1 ps-5 text-sm">{comparison.map(row => <li key={row.id}>{row.label} · {row.detail}</li>)}</ul>}
        {canPublish && <div className="mt-3 flex flex-wrap gap-3">
          {!confirm ? <Button type="button" size="sm" variant="secondary" disabled={busy || dirty || !saved.version || (!comparison.length && saved.publishedVersion > 0)} onClick={() => setConfirm(true)}>مراجعة النشر</Button>
            : <><Button type="button" disabled={busy || dirty} onClick={() => run('publish')}>تأكيد النشر للزائرات</Button><Button type="button" variant="ghost" onClick={() => setConfirm(false)}>إلغاء</Button></>}
        </div>}
      </details>
    </div>

    <fieldset disabled={busy} className="space-y-3">
      <legend className="mb-3 text-xl font-bold text-deep-teal">الأقسام حسب ترتيب ظهورها</legend>
      {draft.order.map((id, index) => <details key={id} className="rounded-2xl border border-line bg-surface-raised p-4">
        <summary className="cursor-pointer font-bold">{homeSectionLabels[id]} <span className="text-sm font-normal text-text-soft">{draft.hidden.includes(id) ? '· مخفي' : ''}</span></summary>
        <div className="mb-4 mt-3 flex flex-wrap gap-2">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={!draft.hidden.includes(id)} onChange={event => setDraft({ ...draft, hidden: event.target.checked ? draft.hidden.filter(entry => entry !== id) : [...draft.hidden, id] })} /> إظهار القسم بعد النشر</label>
          <Button type="button" size="sm" variant="ghost" disabled={!index} onClick={() => setDraft({ ...draft, order: ordered(draft.order, index, index - 1) })}>القسم لأعلى</Button>
          <Button type="button" size="sm" variant="ghost" disabled={index === draft.order.length - 1} onClick={() => setDraft({ ...draft, order: ordered(draft.order, index, index + 1) })}>القسم لأسفل</Button>
        </div>
        {id === 'press' && <p className="mb-3 text-sm text-text-soft">يظهر عند وجود مواد منشورة ومختارة للرئيسية. <Link className="underline" href="/admin/press">إدارة المواد الإعلامية</Link></p>}
        {'image' in draft.sections[id] && <div className="mb-4 space-y-2 rounded-xl border border-line p-4">
          <AdminField label="رفع صورة للقسم" name={`upload-${id}`} type="file" accept="image/jpeg,image/png,image/webp"
            disabled={Boolean(pending && pending.section !== id)} hint="اختاري JPEG أو PNG أو WebP حتى ٥٠٠ كيلوبايت. تُرفع صورة واحدة مع كل حفظ للمسودة."
            example="صورة واضحة بصيغة WebP" onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (!file) return
              if (file.size < 1 || file.size > HOME_IMAGE_LIMIT) {
                setFeedback({ ok: false, text: 'حجم الصورة يجب ألا يتجاوز ٥٠٠ كيلوبايت.' })
                return
              }
              setFeedback(undefined)
              setPending({ section: id, file })
            }} />
          {pending?.section === id && <Button type="button" size="sm" variant="ghost" onClick={() => setPending(undefined)}>إلغاء اختيار الصورة</Button>}
          {homeImageId((draft.sections[id] as { image: string }).image) && <p className="text-sm text-text-soft">في هذا القسم صورة سبق رفعها. افتحي معاينة المسودة لرؤيتها.</p>}
        </div>}
        <Fields path={`sections.${id}`} values={draft.sections[id]} template={defaultLiveHome.sections[id]} set={value => setDraft({ ...draft, sections: { ...draft.sections, [id]: value } })} />
      </details>)}
      {(['header', 'footer'] as const).map(key => <details key={key} className="rounded-2xl border border-line bg-surface-raised p-4">
        <summary className="mb-4 cursor-pointer font-bold">{key === 'header' ? 'قائمة أعلى الصفحة' : 'أسفل الصفحة والقنوات'}</summary>
        <Fields path={key} values={draft[key]} template={defaultLiveHome[key]} set={value => setDraft({ ...draft, [key]: value })} />
      </details>)}
    </fieldset>

    {saved.revisions.length > 0 && <details className="rounded-2xl border border-line bg-surface-raised p-4">
      <summary className="cursor-pointer font-bold">سجل الحفظ والنشر</summary>
      <ul className="mt-3 space-y-2">{saved.revisions.map(record => <li className="flex flex-wrap items-center gap-2 text-sm" key={record.version}>
        <span>النسخة {record.version} · {{ save: 'حفظ مسودة', publish: 'نشر', restore: 'استعادة مسودة' }[record.operation]} · {new Intl.DateTimeFormat('ar-EG', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(new Date(record.created_at))}</span>
        {canPublish && record.version < saved.version && <Button type="button" size="sm" variant="ghost" disabled={busy || dirty} onClick={() => run('restore', record.version)}>استعادة كمسودة</Button>}
      </li>)}</ul>
      {canPublish && <Button type="button" size="sm" variant="ghost" disabled={busy || dirty} onClick={() => run('restore', 0)}>استعادة المحتوى الأساسي كمسودة</Button>}
    </details>}
  </div>
}
