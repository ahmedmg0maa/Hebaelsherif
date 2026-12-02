import Image from 'next/image'
import Link from 'next/link'
import { Fragment } from 'react'
import { preload } from 'react-dom'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { PublicFooter } from '@/components/layout/PublicFooter'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { Button } from '@/components/ui/Button'
import { LearningTour } from '@/components/home/LearningTour'
import { HomepageMotion } from '@/components/home/HomepageMotion'
import { BackToTop } from '@/components/motion/BackToTop'
import { PressSpotlight } from '@/components/press/PressSpotlight'
import { defaultLiveHome, homePhotos, type HomeImage, type HomeSectionId, type LiveHomeContent } from '@/lib/home/live-content'
import { homeImageId } from '@/lib/home/image-reference'
import '@/app/homepage.css'

function HomePhoto({ media, hero = false, className = '', previewVersion }: { media: HomeImage; hero?: boolean; className?: string; previewVersion?: number }) {
  const bundled = Object.hasOwn(homePhotos, media.image)
  const [width, height] = bundled ? homePhotos[media.image as keyof typeof homePhotos] : [1600, 900]
  const file = bundled ? '/images/home/' + media.image : media.image
  const previewFile = previewVersion !== undefined && homeImageId(file) ? file + '?draft=' + previewVersion : file
  const customFocus = media.focusX !== '50' || media.focusY !== '50'
  return (
    <picture className={`home-photo ${className}`}>
      {hero && media.image === 'hero' && <source type="image/webp" media="(max-width: 479px)" srcSet={`${file}-mobile.webp`} />}
      {bundled && <source type="image/webp" media="(max-width: 767px)" srcSet={`${file}-small.webp`} />}
      {bundled && <source type="image/webp" srcSet={`${file}.webp`} />}
      <Image src={bundled ? `${file}.jpg` : previewFile} width={width} height={height} alt={media.alt} unoptimized
        style={customFocus ? { objectPosition: `${media.focusX}% ${media.focusY}%` } : undefined}
        loading={hero ? 'eager' : 'lazy'} fetchPriority={hero ? 'high' : 'low'} />
    </picture>
  )
}

function Arrow() {
  return <span className="home-arrow" aria-hidden>←</span>
}

function Heading({ children, id }: { children: React.ReactNode; id: string }) {
  return <h2 id={id} className="home-title home-mask"><span>{children}</span></h2>
}

function HomeHeader({ content, visible }: { content: LiveHomeContent['header']; visible: (href: string) => boolean }) {
  const navigation = content.items.filter(({ href }) => visible(href))
  return (
    <header className="home-header">
      <div className="home-progress" aria-hidden><span /></div>
      <div className="home-wrap home-header-inner">
        <div className="home-brand">
          <BrandLogo className="!size-11 !rounded-xl sm:!size-13" />
          <span>هبة الشريف</span>
        </div>
        <nav className="home-desktop-nav" aria-label="أقسام الرئيسية">
          {navigation.map(({ href, label }) => <Link prefetch={false} key={href} href={href}>{label}</Link>)}
        </nav>
        <div className="home-header-actions">
          <Link href="/search" className="home-search" prefetch={false}>البحث</Link>
          <ThemeToggle compact />
          <Button href={content.primaryHref} size="sm" className="home-header-booking" documentNavigation>{content.primaryLabel}</Button>
          <details className="home-menu">
            <summary>القائمة</summary>
            <nav aria-label="أقسام الرئيسية على الهاتف">
              {navigation.map(({ href, label }) => <Link prefetch={false} key={href} href={href}>{label}</Link>)}
              <Link href="/search" prefetch={false}>البحث في الموقع</Link>
              <Link href="/auth/login" prefetch={false}>دخول الحساب</Link>
              <a href={content.primaryHref}>{content.primaryLabel} <Arrow /></a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}

export function ManagedHomepage({ content = defaultLiveHome, previewVersion }: { content?: LiveHomeContent; previewVersion?: number }) {
  preload('/fonts/amiri-arabic-700.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  preload('/fonts/ibm-plex-sans-arabic-400.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  const { hero, credentials, pain, audience, tracks, steps, about, press, courses, practice, books, sessions, cta } = content.sections
  const visible = (id: HomeSectionId) => !content.hidden.includes(id)
  const visibleLink = (href: string) => !href.startsWith('#') || visible(href.slice(1) as HomeSectionId)
  const parts = {
    hero: (<section id="hero" className="home-hero home-dark home-cover" aria-labelledby="hero-title">
          <HomePhoto previewVersion={previewVersion} media={hero} hero className="home-backdrop home-hero-photo" />
          <div className="home-wrap home-hero-inner">
            <div className="home-hero-copy">
              <p className="home-kicker">{hero.eyebrow}</p>
              <h1 id="hero-title" className="home-mask">
                <span className="home-hero-line"><span>{hero.headlineStart} {hero.headlineAccent}</span></span>{' '}
                <span className="home-hero-line"><span>{hero.headlineMiddle} {hero.headlinePath}</span></span>{' '}
                <span className="home-hero-line"><span>{hero.headlineEnd} <em>{hero.headlineAwareness}</em></span></span>
              </h1>
              <p className="home-lead">{hero.lead}</p>
              <div className="home-actions">
                <Button href={hero.primaryHref} className="home-primary" documentNavigation>{hero.primaryLabel} <Arrow /></Button>
                {visibleLink(hero.secondaryHref) && <Button href={hero.secondaryHref} variant="inverse">{hero.secondaryLabel} <Arrow /></Button>}
              </div>
              {visible("credentials") && <a href="#credentials" className="home-hero-credential" dir="auto">{hero.credentialLabel}</a>}
            </div>
            {visible("credentials") && <a href="#credentials" className="home-scroll-cue" aria-label="انتقلي إلى الاعتمادات"><span aria-hidden>↓</span></a>}
          </div>
        </section>),
    credentials: (<section id="credentials" className="home-credentials" aria-labelledby="credentials-title">
          <div className="home-wrap">
            <Heading id="credentials-title">{credentials.heading}</Heading>
            <div className="flex flex-wrap gap-3">{credentials.items.map(({ title, text }, index) => <div key={index} data-home-reveal className="home-credential-card"><strong dir="auto">{title}</strong><small dir="auto">{text}</small></div>)}</div>
          </div>
        </section>),
    pain: (<section id="pain" className="home-cover home-dark home-section home-pain" aria-labelledby="pain-title">
          <HomePhoto previewVersion={previewVersion} media={pain} className="home-backdrop" />
          <div className="home-wrap home-centered">
            <div data-home-reveal><Heading id="pain-title">{pain.heading}</Heading></div>
            <ul className="home-pain-cards" data-reveal-group>
              {pain.items.map(({ text }, index) => <li className="home-glass" key={index} data-home-reveal>{text}</li>)}
            </ul>
            <p className="home-closing" data-home-reveal>{pain.closing}</p>
          </div>
        </section>),
    audience: (<section id="audience" className="home-section home-wrap home-split home-audience" aria-labelledby="audience-title">
          <HomePhoto previewVersion={previewVersion} media={audience} className="home-arch" />
          <div data-home-reveal>
            <Heading id="audience-title">{audience.heading}</Heading>
            <p className="home-lead">{audience.lead}</p>
            <ul className="home-chips">{audience.items.map(({ text }, index) => <li key={index}>{text}</li>)}</ul>
          </div>
        </section>),
    tracks: (<section id="tracks" className="home-section home-tracks" aria-labelledby="tracks-title">
          <div className="home-wrap">
            <div className="home-centered" data-home-reveal>
              <Heading id="tracks-title">{tracks.heading}</Heading>
              <p className="home-lead">{tracks.lead}</p>
            </div>
            <div className="home-track-panels">
              <HomePhoto previewVersion={previewVersion} media={tracks} className="home-backdrop" />
              {tracks.items.map((track, index) => (
                <article className="home-track home-dark" key={index}>
                  <h3>{track.title}</h3>
                  <p className="home-track-description">{track.text}</p>
                  {visibleLink(track.href) && <Button href={track.href} variant="inverse">{track.label}<Arrow /></Button>}
                </article>
              ))}
            </div>
            {visibleLink(tracks.primaryHref) && <Link href={tracks.primaryHref} className="home-text-link">{tracks.primaryLabel} <Arrow /></Link>}
          </div>
        </section>),
    steps: (<section id="steps" className="home-section home-wrap home-steps" aria-labelledby="steps-title">
          <HomePhoto previewVersion={previewVersion} media={steps} className="home-sticky-photo" />
          <div>
            <div data-home-reveal><Heading id="steps-title">{steps.heading}</Heading></div>
            <ol className="home-timeline">
              {steps.items.map(({ title, text }, index) => (
                <li key={index} data-home-step>
                  <h3>{title}</h3><p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>),
    about: (<section id="about" className="home-section home-about" aria-labelledby="about-title">
          <div className="home-wrap home-split">
            <HomePhoto previewVersion={previewVersion} media={about} className="home-outlined-photo" />
            <div data-home-reveal>
              <p className="home-kicker">{about.eyebrow}</p>
              <Heading id="about-title">{about.heading}</Heading>
              <p className="home-lead">{about.lead}</p>
              <ul className="home-chips">{about.items.map(({ text }, index) => <li key={index}><bdi>{text}</bdi></li>)}</ul>
              <div className="home-actions">
                <Button href={about.primaryHref} variant="secondary">{about.primaryLabel} <Arrow /></Button>
              </div>
            </div>
          </div>
        </section>),
    press: (<PressSpotlight surface="home" copy={press} />),
    courses: (<section id="courses" className="home-section home-cover home-dark home-courses" aria-labelledby="courses-title">
          <HomePhoto previewVersion={previewVersion} media={courses} className="home-backdrop" />
          <div className="home-wrap">
            <div data-home-reveal><Heading id="courses-title">{courses.heading}</Heading></div>
            <div className="home-course-grid" data-reveal-group>
              {courses.items.map((course, index) => (
                <div key={index} data-home-reveal>
                  <article className="home-course-card" data-home-tilt>
                    <h3>{course.title}</h3>
                    <p>{course.text}</p>
                    {visibleLink(course.href) && <Link href={course.href} prefetch={false}>{course.label}<Arrow /></Link>}
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>),
    practice: (<section id="practice" className="home-wrap home-practice" aria-label="التجربة العملية">
          <LearningTour content={practice} practice={practice} />
        </section>),
    books: (<section id="books" className="home-section home-wrap home-split home-books" aria-labelledby="books-title">
          <HomePhoto previewVersion={previewVersion} media={books} className="home-book-photo" />
          <div data-home-reveal>
            <p className="home-kicker">{books.eyebrow}</p>
            <Heading id="books-title">{books.heading}</Heading>
            <p className="home-lead">{books.lead}</p>
            <Link className="home-text-link" href={books.secondaryHref} prefetch={false}>{books.secondaryLabel} <Arrow /></Link>
            <div className="home-actions"><Button href={books.primaryHref}>{books.primaryLabel} <Arrow /></Button></div>
          </div>
        </section>),
    sessions: (<section id="sessions" className="home-section home-cover home-dark home-sessions" aria-labelledby="sessions-title">
          <HomePhoto previewVersion={previewVersion} media={sessions} className="home-backdrop" />
          <div className="home-wrap">
            <div className="home-session-panel home-glass" data-home-reveal>
              <p className="home-kicker">{sessions.eyebrow}</p>
              <Heading id="sessions-title">{sessions.heading}</Heading>
              <p>{sessions.lead}</p>
              <ul>
                {sessions.items.map(({ text }, index) => <li key={index}>{text}</li>)}
              </ul>
              <div className="home-actions"><Button href={sessions.primaryHref} className="home-primary" documentNavigation>{sessions.primaryLabel} <Arrow /></Button><Link href={sessions.secondaryHref} className="home-text-link">{sessions.secondaryLabel}</Link></div>
            </div>
          </div>
        </section>),
    cta: (<section id="cta" className="home-section home-cover home-dark home-final" aria-labelledby="cta-title">
          <HomePhoto previewVersion={previewVersion} media={cta} className="home-backdrop" />
          <div className="home-wrap home-centered" data-home-reveal>
            <Heading id="cta-title">{cta.heading}</Heading>
            <p className="home-lead">{cta.lead}</p>
            <div className="home-actions"><Button href={cta.primaryHref} className="home-primary" documentNavigation>{cta.primaryLabel} <Arrow /></Button></div>
          </div>
        </section>),
  } satisfies Record<HomeSectionId, React.ReactNode>

  return (
    <div className="site-home bg-ivory text-ink">
      <HomepageMotion />
      {previewVersion !== undefined && <p role="status" className="relative z-40 bg-deep-teal px-4 py-2 text-center text-on-dark">معاينة خاصة لمسودة الرئيسية</p>}
      <a href="#main-content" className="home-skip">تخطّي إلى المحتوى</a>
      <HomeHeader content={content.header} visible={visibleLink} />
      <main id="main-content" tabIndex={-1}>
        {!visible('hero') && <h1 className="sr-only">هبة الشريف</h1>}
        {content.order.filter(visible).map(id => <Fragment key={id}>{parts[id]}</Fragment>)}
      </main>
      <BackToTop />
      <PublicFooter home={content.footer} facebookUrl={content.footer.facebookHref} />
    </div>
  )
}
