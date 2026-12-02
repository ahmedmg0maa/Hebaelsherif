import { PublicFrame } from '@/components/layout/PublicFrame'
import { getFeatureFlags, getPublicNavigation } from '@/lib/data/cms'
import { readPublicHome } from '@/lib/home/cloudflare'

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [flags,navigation,home] = await Promise.all([getFeatureFlags(),getPublicNavigation(),readPublicHome()])
  return <PublicFrame flags={flags} navigation={navigation} home={home}>{children}</PublicFrame>
}
