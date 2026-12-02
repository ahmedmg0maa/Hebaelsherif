import Link from 'next/link'
import { listPressSpotlight, type PressMention } from '@/lib/data/press'
import { PressCard } from '@/components/press/PressCard'

function uniqueOutlets(mentions: PressMention[]) {
  const outlets = new Map<string, PressMention>()
  for (const mention of mentions) {
    const key = mention.outlet.trim().toLowerCase()
    const existing = outlets.get(key)
    if (!existing || (!existing.logoUrl && mention.logoUrl)) outlets.set(key, mention)
  }
  return [...outlets.values()]
}

export async function PressSpotlight({ surface, copy = { heading: 'حضور إعلامي', primaryLabel: 'كل الظهور الإعلامي', primaryHref: '/press' } }: { surface: 'home' | 'about'; copy?: { heading: string; primaryLabel: string; primaryHref: string } }) {
  const mentions = await listPressSpotlight(surface)
  if (!mentions.length) return null
  const main = mentions[0]
  const ids = 'press-spotlight-' + surface

  return (
    <section id={surface === 'home' ? 'press' : undefined} aria-labelledby={ids} className="border-y border-line bg-surface-raised px-5 py-12 md:px-8 md:py-18">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id={ids} className="text-3xl font-bold text-deep-teal md:text-4xl">{copy.heading}</h2>
          <Link prefetch={false} href={copy.primaryHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-burgundy underline underline-offset-4">
            {copy.primaryLabel} <span aria-hidden="true">←</span>
          </Link>
        </div>
        <ul aria-label="جهات الظهور المنشورة" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {uniqueOutlets(mentions).map(mention => (
            <li key={mention.id} className="min-w-0">
              <a href={mention.originalUrl} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-line bg-ivory p-3 text-center text-sm font-bold leading-normal text-deep-teal decoration-current underline-offset-4 hover:underline [overflow-wrap:anywhere]">
                {mention.logoUrl && <span aria-hidden="true" className="h-8 w-full max-w-28 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(${mention.logoUrl})` }} />}
                {mention.outlet}
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-7"><PressCard mention={main} headingLevel={3} /></div>
      </div>
    </section>
  )
}
