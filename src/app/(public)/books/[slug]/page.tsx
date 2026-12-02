import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getBook, formatPrice } from '@/lib/data/catalog'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CTARibbon } from '@/components/catalog/CTARibbon'
import { MobileBuyBar } from '@/components/catalog/MobileBuyBar'
import { getPaymentSettings } from '@/lib/data/checkout'
import { CatalogDetailIntro } from '@/components/catalog/CatalogDetailIntro'
import { PreviewBookReader } from '@/components/experience/PreviewBookReader'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = await getBook((await params).slug)
  return book ? { title: book.title, description: book.description } : { title: 'كتاب غير موجود' }
}

export const dynamic = 'force-dynamic'

export default async function BookDetailPage({ params }: Props) {
  const book = await getBook((await params).slug)
  if (!book) notFound()
  const paymentSettings = await getPaymentSettings()
  const orderingAvailable = !book.isPreviewExperience && (book.price === 0 || Boolean(paymentSettings.instapay || paymentSettings.wallet || paymentSettings.bank))

  const includes = [
    book.pagesCount ? `${book.pagesCount.toLocaleString('ar-EG')} صفحة مصممة بعناية` : 'كتاب رقمي كامل',
    'تظهر طريقة الوصول وشروطها بعد اعتماد الطلب، عندما تكون متاحة لهذا الكتاب.',
  ]

  return (
    <main>
      <section className="catalog-detail-section">
        <div className="catalog-detail-layout">
          <CatalogDetailIntro kind="book" title={book.title} subtitle={book.subtitle} description={book.description} coverUrl={book.coverUrl}>
            {book.isPreviewExperience && <Badge tone="cobalt" className="mt-3">معاينة من الكتاب</Badge>}
          </CatalogDetailIntro>
          <Card className="catalog-order-card">
            <p className="flex items-baseline gap-3">
              {book.isPreviewExperience ? <span className="text-2xl font-bold text-deep-teal">اقرئي الفصول الآن</span> : <>
              <span className="tnum text-3xl font-bold text-burgundy">{book.price === 0 ? 'مجاني' : formatPrice(book.price)}</span>
              {book.compareAtPrice && (
                <span className="tnum text-lg text-taupe line-through">{formatPrice(book.compareAtPrice)}</span>
              )}
              {book.compareAtPrice && <Badge tone="burgundy">سعر مخفّض</Badge>}
              </>}
            </p>
            <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm text-ink">
              {includes.map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-deep-teal" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
            {book.isPreviewExperience ? (
              <Button href="#book-preview" size="lg" className="mt-6 w-full">افتحي قارئة الكتاب</Button>
            ) : orderingAvailable ? (
              <Button href={`/checkout/book/${book.slug}`} size="lg" className="mt-6 w-full">
                {book.price === 0 ? 'أضيفي الدليل المجاني لحسابك' : 'اطلبي النسخة'}
              </Button>
            ) : (
              <p className="mt-6 rounded-xl bg-ivory px-4 py-3 text-center text-sm font-medium text-text-soft" role="status">
                الشراء غير متاح قبل تفعيل وسيلة دفع من الإدارة.
              </p>
            )}
          </Card>
        </div>
      </section>

      {book.isPreviewExperience && book.previewChapters && <PreviewBookReader chapters={book.previewChapters} />}

      <CTARibbon
        title="تحبين المرافقة المعمقة؟"
        lead="تصفحي الدورات المنشورة واقرئي تفاصيل كل مسار قبل الاختيار."
        ctaLabel="تصفّحي الدورات"
        ctaHref="/courses"
      />
      {orderingAvailable && <MobileBuyBar
        price={book.price}
        compareAtPrice={book.compareAtPrice}
        ctaLabel={book.price === 0 ? 'أضيفي الدليل المجاني لحسابك' : 'اطلبي النسخة'}
        ctaHref={`/checkout/book/${book.slug}`}
      />}
    </main>
  )
}
