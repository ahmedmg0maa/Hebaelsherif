'use server'

import { revalidatePath } from 'next/cache'
import { requirePermission, requireFreshAdminAssurance } from '@/lib/auth/permissions'
import { getHomeDatabase } from '@/lib/home/database'
import { readHomeEditor, writeHome } from '@/lib/home/cloudflare'
import { parseLiveHome } from '@/lib/home/live-validation'
import { attachHomeImage, homeImagesExist, prepareHomeImage, type PreparedHomeImage } from '@/lib/home/images'

type HomeActionResult = { ok: true; editor: Awaited<ReturnType<typeof readHomeEditor>> } | { ok: false; error: string; field?: string }

export async function changeLiveHome(operation: 'save' | 'publish' | 'restore', version: number, value?: string | number | FormData): Promise<HomeActionResult> {
  if (!['save', 'publish', 'restore'].includes(operation) || !Number.isSafeInteger(version) || version < 0) {
    return { ok: false, error: 'أعيدي فتح المحرر ثم حاولي مجددًا.' }
  }
  const admin = operation === 'restore'
    ? await requireFreshAdminAssurance('content.publish')
    : await requirePermission(operation === 'save' ? 'content.manage' : 'content.publish')
  if (!admin?.userId) return { ok: false, error: operation === 'restore' ? 'يلزم إذن النشر وتأكيد الدخول حديثًا لاستعادة نسخة.' : 'حسابك لا يملك إذن تنفيذ هذا الإجراء.' }
  const db = getHomeDatabase()
  if (!db) return { ok: false, error: 'قاعدة الرئيسية غير مربوطة ببيئة التشغيل الحالية.' }
  const base = { version, actor: admin.userId }
  try {
    let changed
    if (operation === 'save') {
      const payload = value instanceof FormData ? value : null
      const raw = payload ? payload.get('draft') : value
      const parsed = parseLiveHome(typeof raw === 'string' ? raw : '')
      if (!parsed.ok) return { ok: false, error: 'راجعي الحقل المشار إليه قبل حفظ المسودة.', field: parsed.field }
      let image: PreparedHomeImage | undefined
      if (payload) {
        const file = payload.get('image')
        const section = payload.get('section')
        if (!(file instanceof File) || typeof section !== 'string') return { ok: false, error: 'اختاري ملفًا وقسمًا لرفع الصورة.' }
        const prepared = await prepareHomeImage(file)
        if ('error' in prepared) return { ok: false, error: prepared.error }
        if (!attachHomeImage(parsed.content, section, prepared.image)) return { ok: false, error: 'هذا القسم لا يحتوي على صورة قابلة للاستبدال.' }
        image = prepared.image
      }
      if (!await homeImagesExist(db, parsed.content, image)) return { ok: false, error: 'إحدى الصور المحفوظة غير متاحة. اختاري صورة بديلة وأعيدي الحفظ.' }
      changed = await writeHome(db, { ...base, operation, draft: parsed.content, image })
    } else if (operation === 'restore') {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value >= version) return { ok: false, error: 'اختاري نسخة سابقة من سجل التعديلات.' }
      changed = await writeHome(db, { ...base, operation, revision: value })
    } else {
      changed = await writeHome(db, { ...base, operation })
    }
    if (!changed) return { ok: false, error: 'تغيّرت النسخة أو سبق نشرها. انسخي تعديلاتك إن لزم ثم حدّثي الصفحة قبل المحاولة.' }
    revalidatePath('/admin/pages/homepage')
    if (operation === 'publish') revalidatePath('/')
    return { ok: true, editor: await readHomeEditor(db) }
  } catch {
    console.error('Homepage editor operation or reload failed')
    return { ok: false, error: 'تعذّر تأكيد النتيجة. حدّثي المحرر وراجعي النسخة المحفوظة قبل إعادة المحاولة.' }
  }
}
