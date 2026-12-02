import Link from 'next/link'
import { BrandLogo } from './BrandLogo'
import { defaultLiveHome, type LiveHomeContent } from '@/lib/home/live-content'

type FooterIconName = 'contact' | 'search' | 'account' | 'top' | 'facebook'
const iconPaths: Record<FooterIconName, string> = {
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

  return (
    <footer id="footer" className="public-footer">
      <div className="footer-inner">
        <div className="footer-intro">
          <div>
            <Link prefetch={false} href="/" aria-label="هبة الشريف — الصفحة الرئيسية" className="footer-brand">
              <BrandLogo tone="light" className="size-14 rounded-2xl" />
              <span><strong>هبة الشريف</strong><small dir="ltr">HEBA ELSHERIF</small></span>
            </Link>
            <p>{home.body}</p>
          </div>
          <Link href={primary.primaryHref} prefetch={false} className="footer-action">{primary.primaryLabel} <span aria-hidden>←</span></Link>
        </div>
        <div className="footer-body">
          <nav aria-label="روابط أسفل الموقع" className="footer-columns">
            {columns.map(column => (
              <div key={column.title}>
                <h2>{column.title}</h2>
                <ul>{column.links.map(link => <li key={link.href}><Link prefetch={false} href={link.href}>{link.label}</Link></li>)}</ul>
              </div>
            ))}
          </nav>
          <div className="footer-tools">
            <h2>التواصل والحساب</h2>
            <div className="footer-tool-links">
              {home.facebookHref && <a href={home.facebookHref} aria-label="فيسبوك" title="فيسبوك"><FooterIcon name="facebook" /></a>}
              <Link href="/contact" prefetch={false} aria-label="تواصلي معنا" title="تواصلي معنا"><FooterIcon name="contact" /></Link>
              <Link href="/search" prefetch={false} aria-label="ابحثي في الموقع" title="ابحثي في الموقع"><FooterIcon name="search" /></Link>
              <Link href="/auth/login" prefetch={false} aria-label="دخول الحساب" title="دخول الحساب"><FooterIcon name="account" /></Link>
              <a href="#main-content" aria-label="العودة للأعلى" title="العودة للأعلى"><FooterIcon name="top" /></a>
            </div>
          </div>
        </div>
        <div className="footer-legal">
          <p>© {new Date().getFullYear()} هبة الشريف. جميع الحقوق محفوظة.</p>
          <p>محتوى للتعلّم والتطوير، لا يقدّم تشخيصًا أو بديلًا عن المختصين.</p>
        </div>
      </div>
    </footer>
  )
}
