'use client'

import Link from 'next/link'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { usePathname } from 'next/navigation'

const pageNames: Record<string, string> = {
  '/dashboard': 'ملخّص رحلتك',
  '/dashboard/courses': 'دوراتي',
  '/dashboard/books': 'مكتبتي',
  '/dashboard/workshops': 'ورش العمل',
  '/dashboard/subscriptions': 'اشتراكاتي',
  '/dashboard/bookings': 'جلساتي وحجوزاتي',
  '/dashboard/orders': 'طلباتي',
  '/dashboard/payments': 'مدفوعاتي',
  '/dashboard/notifications': 'الإشعارات',
  '/dashboard/profile': 'ملفي الشخصي',
  '/dashboard/settings': 'إعدادات الحساب',
}

export function DashboardTopbar() {
  const pathname = usePathname()
  const current = Object.keys(pageNames)
    .sort((a, b) => b.length - a.length)
    .find((path) => pathname === path || (path !== '/dashboard' && pathname.startsWith(`${path}/`)))

  return (
    <header className="journey-banner mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
      <Link href="/dashboard" className="flex min-h-12 items-center gap-3">
        <BrandLogo href={null} className="size-10 rounded-lg" />
        <span><span className="block text-xs text-antique-gold">حسابي</span><span className="font-heading text-lg font-bold">{pathname.endsWith('/learn') ? 'صفحة الدرس' : pageNames[current ?? '/dashboard']}</span></span>
      </Link>
      <Link href="/" className="journey-light-link inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold sm:px-4">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M4 11 12 4l8 7v9H4z" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 20v-6h6v6" /></svg>
        الموقع الرئيسي
      </Link>
    </header>
  )
}
