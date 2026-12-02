import Image from 'next/image'

export function PageHero({
  eyebrow,
  title,
  lead,
  scene,
  children,
  compact = false,
}: {
  eyebrow: string
  title: string
  lead: string
  scene: 'courses' | 'books' | 'sessions' | 'tracks' | 'steps' | 'audience' | 'about'
  children?: React.ReactNode
  compact?: boolean
}) {
  return (
    <section className={`public-page-hero ${compact ? 'public-page-hero-compact' : ''}`}>
      <div className="public-page-hero-image" aria-hidden>
        <picture>
          <source media="(max-width: 767px)" srcSet={`/images/home/${scene}-small.webp`} />
          <Image src={`/images/home/${scene}.webp`} alt="" fill unoptimized loading="eager" className="object-cover" />
        </picture>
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
