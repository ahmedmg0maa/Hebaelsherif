import Link from 'next/link'
import { CatalogCoverImage } from './CatalogCoverImage'

type Props = {
  kind: 'book' | 'course'
  title: string
  subtitle?: string | null
  description?: string | null
  coverUrl: string | null
  children?: React.ReactNode
}

export function CatalogDetailIntro({ kind, title, subtitle, description, coverUrl, children }: Props) {
  const book = kind === 'book'
  return <header className="catalog-detail-intro">
    <div className="catalog-detail-copy">
      <nav aria-label="مسار الصفحة"><Link href="/">الرئيسية</Link><span aria-hidden> / </span><Link href={book ? '/books' : '/courses'}>{book ? 'الكتب' : 'الدورات'}</Link></nav>
      <h1>{title}</h1>
      {subtitle && <p className="catalog-subtitle">{subtitle}</p>}
      {description && <p className="catalog-description">{description}</p>}
      {children}
    </div>
    {coverUrl && <div className={book ? 'catalog-book-art' : 'catalog-course-art'}><CatalogCoverImage url={coverUrl} title={title} fit={book ? 'contain' : 'cover'} className={book ? 'aspect-3/4 w-full' : 'aspect-[8/5] w-full'} /></div>}
  </header>
}
