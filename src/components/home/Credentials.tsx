import type { LiveHomeContent } from '@/lib/home/live-content'

type CredentialContent = LiveHomeContent['sections']['credentials']

export function Credentials({ content }: { content: CredentialContent }) {
  const items = content.items.filter(({ title, text }) => title.trim() && !/^(?:مكان (?:الاعتماد|الشهادة)|حجز مكان)/u.test(title.trim()) && !/اعتماد التالي/u.test(text))
  if (!items.length) return null

  return <section id="credentials" className="credentials-folio" aria-labelledby="credentials-title">
    <div className="credentials-inner">
      <h2 id="credentials-title">{['الاعتماد المهني', 'اعتمادات وشراكات'].includes(content.heading) ? 'المؤهلات المهنية' : content.heading}</h2>
      <ul>{items.map(({ title, text }, index) => {
        const acc = /^ICF\s*[·•–-]\s*ACC$/i.test(title) && /^Associate Certified Coach$/i.test(text)
        return <li key={index} data-home-reveal>
          <div className="credential-lettering" aria-hidden>{acc ? 'ACC' : <span>✦</span>}</div>
          <div className="credential-description">
            <h3 dir="auto">{acc ? 'كوتش معتمدة من الاتحاد الدولي للكوتشينج' : title}</h3>
            {text && <p dir="auto">{text}</p>}
            {acc && <small lang="en" dir="ltr">International Coaching Federation</small>}
          </div>
        </li>
      })}</ul>
    </div>
  </section>
}
