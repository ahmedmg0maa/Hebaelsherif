import { PublicHeader } from '@/components/layout/PublicHeader'
import { getFeatureFlags, getPublicNavigation } from '@/lib/data/cms'
import { readPublicHome } from '@/lib/home/cloudflare'
import { sharedHeaderLinks } from '@/lib/home/public-navigation'

export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const [flags, navigation, home] = await Promise.all([getFeatureFlags(), getPublicNavigation(), readPublicHome()])
  return <>
    <a href="#checkout-main" className="flow-skip">تخطّي إلى الطلب</a>
    <PublicHeader flags={flags} items={sharedHeaderLinks(home, navigation)} primary={home.header} />
    {children}
  </>
}
