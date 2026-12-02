'use server'

import { revalidatePath } from 'next/cache'
import { requirePermission, requireFreshAdminAssurance } from '@/lib/auth/permissions'
import { getHomeDatabase } from '@/lib/home/database'
import { readHomeEditor, writeHome } from '@/lib/home/cloudflare'
import { parseLiveHome } from '@/lib/home/live-validation'

type HomeActionResult = { ok: true; editor: Awaited<ReturnType<typeof readHomeEditor>> } | { ok: false; error: string; field?: string }

export async function changeLiveHome(operation: 'save' | 'publish' | 'restore', version: number, value?: string | number): Promise<HomeActionResult> {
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
      const parsed = parseLiveHome(typeof value === 'string' ? value : '')
      if (!parsed.ok) return { ok: false, error: 'راجعي الحقل المشار إليه قبل حفظ المسودة.', field: parsed.field }
      changed = await writeHome(db, { ...base, operation, draft: parsed.content })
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
