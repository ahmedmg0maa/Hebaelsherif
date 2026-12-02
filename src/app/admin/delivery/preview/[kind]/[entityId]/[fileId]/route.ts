import { requirePermission } from '@/lib/auth/permissions'
import { extensionOf } from '@/lib/delivery/file-validation.mjs'
import { isUuid, privateJson } from '@/lib/delivery/security'
import { isStorageRange, streamProtectedObject } from '@/lib/delivery/storage-transport.mjs'
import { getServiceClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const videoTypes: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' }

export async function GET(request: Request, { params }: { params: Promise<{ kind: string; entityId: string; fileId: string }> }) {
  const { kind, entityId, fileId } = await params
  const missing = () => privateJson('هذا الملف غير متاح للمراجعة.', 404)
  if (!['book', 'lesson-resource', 'lesson-video'].includes(kind) || !isUuid(entityId) || !isUuid(fileId)) return missing()
  const admin = await requirePermission('learning.manage')
  if (!admin?.userId) return missing()
  if (!isStorageRange(request.headers.get('range'))) return privateJson('نطاق الملف غير صالح.', 416)

  const service = getServiceClient()
  let file: { bucket: string; path: string; entityType: string; filename?: string; videoMime?: string }
  if (kind === 'book') {
    const { data, error } = await service.from('book_files').select('storage_path,format').eq('id', fileId)
      .eq('book_id', entityId).is('archived_at', null).maybeSingle()
    if (error || typeof data?.storage_path !== 'string' || !['pdf', 'epub'].includes(data.format)) return missing()
    file = { bucket: 'protected-books', path: data.storage_path, filename: `book-review.${data.format}`, entityType: 'book_file' }
  } else if (kind === 'lesson-resource') {
    const { data, error } = await service.from('lesson_resources').select('file_path,kind').eq('id', fileId)
      .eq('lesson_id', entityId).is('archived_at', null).maybeSingle()
    if (error || typeof data?.file_path !== 'string' || data.kind === 'link') return missing()
    const extension = extensionOf(data.file_path)
    file = { bucket: 'course-resources', path: data.file_path, filename: `lesson-resource${extension ? '.' + extension : ''}`, entityType: 'lesson_resource' }
  } else {
    if (fileId !== entityId) return missing()
    const { data, error } = await service.from('course_lessons').select('video_path').eq('id', entityId).maybeSingle()
    if (error || typeof data?.video_path !== 'string' || data.video_path.startsWith('stream:')) return missing()
    file = { bucket: 'course-videos', path: data.video_path, videoMime: videoTypes[extensionOf(data.video_path)] ?? 'video/mp4', entityType: 'course_lesson' }
  }
  if (!/^[^:/\\]+(?:\/[^:/\\]+)*$/u.test(file.path) || file.path.split('/').some(part => part === '.' || part === '..')) return missing()

  const { error: auditError } = await service.from('audit_logs').insert({
    actor_id: admin.userId, action: 'learning.protected_file_reviewed', entity_type: file.entityType, entity_id: fileId, meta: { kind },
  })
  if (auditError) return privateJson('تعذّر تسجيل مراجعة الملف. أعيدي المحاولة.', 500)
  const { data: signed, error } = await service.storage.from(file.bucket).createSignedUrl(file.path, 60)
  if (error || !signed?.signedUrl) return privateJson('تعذّر تجهيز الملف للمراجعة.', 502)
  return await streamProtectedObject(request, signed.signedUrl, process.env.NEXT_PUBLIC_SUPABASE_URL, file)
    ?? privateJson('تعذّر تحميل الملف من التخزين.', 502)
}
