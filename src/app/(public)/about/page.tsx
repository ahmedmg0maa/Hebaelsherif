import Link from 'next/link'
import type { Metadata } from 'next'
import { TrustStrip } from '@/components/home/TrustStrip'
import { HomePhoto } from '@/components/home/HomePhoto'
import { defaultLiveHome } from '@/lib/home/live-content'
import { readPublicHome } from '@/lib/home/cloudflare'
import { Button } from '@/components/ui/Button'
import { CTARibbon } from '@/components/catalog/CTARibbon'
import { getOwnerProfile } from '@/lib/data/cms'
import { PressSpotlight } from '@/components/press/PressSpotlight'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'عن هبة الشريف',
  description: 'تعرّفي على هبة الشريف ورسالتها في مرافقة النساء نحو نموّ هادئ وواعٍ.',
}

export default async function AboutPage() {
  const [profile, home] = await Promise.all([getOwnerProfile(), readPublicHome()])
  return (
    <main className="about-story">
      <section aria-labelledby="about-title" className="story-opening">
        <div className="story-spread">
          <div className="story-intro">
            <p className="story-eyebrow">{profile.eyebrow}</p>
            <h1 id="about-title">{profile.title}</h1>
            <p className="story-lead">{profile.lead}</p>
            <div className="story-actions">
              <Button href="/start-here">ابدئي من هنا <span aria-hidden>←</span></Button>
              <Link href="/booking" prefetch={false}>استكشفي الجلسات <span aria-hidden>←</span></Link>
            </div>
          </div>
          <div className="story-photo">
            <HomePhoto media={home.hidden.includes('about') ? defaultLiveHome.sections.about : home.sections.about} priority className="story-frame" />
          </div>
        </div>
      </section>
      <section className="story-method" aria-labelledby="method-title">
        <div className="story-method-inner">
          <div><h2 id="method-title">طريقتي في العمل</h2><p>{profile.method}</p></div>
          <ul>{profile.values.map(value => <li key={value.title}><h3>{value.title}</h3><p>{value.text}</p></li>)}</ul>
        </div>
      </section>
      <TrustStrip profile={profile} />

      <PressSpotlight surface="about" />
      <CTARibbon />
    </main>
  )
}
