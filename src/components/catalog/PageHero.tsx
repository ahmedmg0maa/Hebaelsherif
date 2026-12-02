import Image from 'next/image'

const heroVisuals = [
  '/brand/catalog-still-life.webp',
  '/images/learning/learning-desk.webp',
  '/images/learning/learning-desk.webp',
  '/brand/catalog-still-life.webp',
  '/brand/catalog-still-life.webp',
]

function selectVisual(eyebrow: string, title: string) {
  const copy = `${eyebrow} ${title}`
  if (/كتب|كتاب|قراءة/.test(copy)) return '/brand/books-reading-v2.webp'
  if (/دورات|تعلم|كورس|ورش/.test(copy)) return heroVisuals[2]
  if (/مقال|موارد|بحث|مصادر/.test(copy)) return heroVisuals[4]
  if (/حجز|جلسة|تواصل/.test(copy)) return heroVisuals[0]
  return heroVisuals[1]
}

export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  compact = false,
}: {
  eyebrow: string
  title: string
  lead: string
  children?: React.ReactNode
  compact?: boolean
}) {
  const visual = selectVisual(eyebrow, title)
  return (
    <section className={`public-page-hero ${compact ? 'public-page-hero-compact' : ''}`}>
      <div className="public-page-hero-image" aria-hidden>
        <Image src={visual} alt="" fill unoptimized sizes="(min-width: 1000px) 62vw, 100vw" className="object-cover" />
      </div>
      <div className="public-page-hero-inner">
        <div className="public-page-hero-copy">
          {eyebrow && <p className="public-page-kicker">{eyebrow}</p>}
          <h1>{title}</h1>
          <p className="public-page-lead">{lead}</p>
          {children}
        </div>
      </div>
    </section>
  )
}
