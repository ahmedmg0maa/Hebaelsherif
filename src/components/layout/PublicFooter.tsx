import Link from 'next/link'
import { BrandLogo } from './BrandLogo'
import { defaultLiveHome, type LiveHomeContent } from '@/lib/home/live-content'

type FooterIconName = 'contact' | 'search' | 'account' | 'top' | 'facebook' | 'instagram' | 'youtube' | 'linkedin' | 'tiktok' | 'book' | 'learn' | 'calendar' | 'compass'
const iconPaths: Record<FooterIconName, string> = {
  instagram: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm1-5h.01',
  youtube: 'M5 5.5h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3Zm5 3.5 5 3-5 3Z',
  linkedin: 'M3 3h18v18H3z M7 10v7 M7 7h.01 M11 17v-7m0 3a3 3 0 0 1 6 0v4',
  tiktok: 'M14 3h3a5 5 0 0 0 4 4v3a8 8 0 0 1-4-1v7a6 6 0 1 1-6-6v3a3 3 0 1 0 3 3Z',
  book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14',
  learn: 'm2 9 10-5 10 5-10 5-10-5Zm4 3v5c4 3 8 3 12 0v-5m4-3v6',
  calendar: 'M4 6h16v15H4z M4 11h16M8 3v5m8-5v5m-8 7h2m3 0h2',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-6-4-3 5-5 3 3-5Z',
  contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  search: 'M15.5 15.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
  account: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21c1-4 3.7-6 8-6s7 2 8 6',
  top: 'M12 20V4m-6 6 6-6 6 6',
  facebook: 'M14 22v-9h3l.5-3.5H14V7.25c0-1.1.25-1.75 1.8-1.75H18V2.2a25 25 0 0 0-2.85-.2C12.2 2 10 3.8 10 7v2.5H7V13h3v9h4Z',
}

function FooterIcon({ name }: { name: FooterIconName }) {
  return <svg aria-hidden viewBox="0 0 24 24" className="size-[19px]" fill={name === 'facebook' ? 'currentColor' : 'none'} stroke={name === 'facebook' ? 'none' : 'currentColor'} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>
}

export function PublicFooter({ home = defaultLiveHome.footer, primary = defaultLiveHome.header }: {
  home?: LiveHomeContent['footer']; primary?: Pick<LiveHomeContent['header'], 'primaryLabel' | 'primaryHref'>
}) {
  const columns = [
    { title: home.platformHeading, links: home.platform },
    { title: home.aboutHeading, links: home.about },
    { title: home.legalHeading, links: home.legal },
  ]

  const channels = [
    { name: 'facebook', label: 'فيسبوك', href: home.facebookHref },
    { name: 'instagram', label: 'إنستغرام', href: home.instagramHref },
    { name: 'youtube', label: 'يوتيوب', href: home.youtubeHref },
    { name: 'linkedin', label: 'لينكدإن', href: home.linkedinHref },
    { name: 'tiktok', label: 'تيك توك', href: home.tiktokHref },
  ] as const
  const routeIcons: Record<string, FooterIconName> = {
    '/books': 'book', '/courses': 'learn', '/workshops': 'learn', '/booking': 'calendar',
    '/start-here': 'compass', '/programs': 'compass',
  }

  return (
    <footer id="footer" className="public-footer">
      <div className="footer-inner">
        <div className="footer-intro">
          <div>
            <Link prefetch={false} href="/" aria-label="هبة الشريف — الصفحة الرئيسية" className="footer-brand">
              <BrandLogo href={null} tone="light" className="size-14 rounded-2xl" />
              <span><strong>هبة الشريف</strong><small dir="ltr">HEBA ELSHERIF</small></span>
            </Link>
            <p>{home.body}</p>
            <div className="footer-channels">
              {channels.filter(channel => channel.href).map(channel => <a key={channel.name} href={channel.href}><FooterIcon name={channel.name} />{channel.label}</a>)}
              <Link href="/contact" prefetch={false}><FooterIcon name="contact" />تواصلي معنا</Link>
            </div>
          </div>
          <Link href={primary.primaryHref} prefetch={false} className="footer-action">{primary.primaryLabel} <span aria-hidden>←</span></Link>
        </div>
        <div className="footer-body">
          <nav aria-label="روابط أسفل الموقع" className="footer-columns">
            {columns.map(column => (
              <div key={column.title}>
                <h2>{column.title}</h2>
                <ul>{column.links.map(link => <li key={link.href}><Link prefetch={false} href={link.href}>{routeIcons[link.href] && <FooterIcon name={routeIcons[link.href]} />}{link.label}</Link></li>)}</ul>
              </div>
            ))}
            <div className="footer-tools">
              <h2>روابط سريعة</h2>
              <div className="footer-tool-links">
                <Link href="/search" prefetch={false} aria-label="ابحثي في الموقع" title="ابحثي في الموقع"><FooterIcon name="search" />البحث</Link>
                <Link href="/auth/login" prefetch={false} aria-label="دخول الحساب" title="دخول الحساب"><FooterIcon name="account" />حسابي</Link>
                <a href="#main-content" aria-label="العودة للأعلى" title="العودة للأعلى"><FooterIcon name="top" />العودة للأعلى</a>
              </div>
            </div>
          </nav>
        </div>
        <div className="footer-legal">
          <p>© {new Date().getFullYear()} هبة الشريف. جميع الحقوق محفوظة.</p>
          <p>محتوى للتعلّم والتطوير، لا يقدّم تشخيصًا أو بديلًا عن المختصين.</p>
        </div>
      </div>
    </footer>
  )
}
