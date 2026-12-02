-- The catalog exposes lesson metadata and intentionally free text only.
-- Keep the base table restricted to staff and current enrollees.
drop policy if exists "lessons: read via module" on public.course_lessons;
drop policy if exists "lessons: public or enrolled course read" on public.course_lessons;
create policy "lessons: staff or enrolled read" on public.course_lessons
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.course_modules module
      where module.id = course_lessons.module_id and public.is_enrolled(module.course_id, (select auth.uid()))
    )
  );

-- This deliberately public projection reads across RLS. No storage paths or non-preview text are projected.
create view public.published_course_lessons with (security_barrier = true) as
select lesson.id, module.course_id, lesson.module_id, lesson.title, lesson.duration_seconds,
       lesson.sort, lesson.is_preview,
       case when lesson.is_preview then lesson.description end as preview_text
from public.course_lessons lesson
join public.course_modules module on module.id = lesson.module_id
join public.courses course on course.id = module.course_id
join public.products product on product.id = course.product_id
where course.is_published and product.is_published and product.archived_at is null and product.type = 'course';

revoke all on public.published_course_lessons from public, anon, authenticated;
grant select on public.published_course_lessons to anon, authenticated, service_role;
notify pgrst, 'reload schema';
