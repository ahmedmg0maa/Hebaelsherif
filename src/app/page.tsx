import { ManagedHomepage } from '@/components/home/ManagedHomepage'
import { readPublicHome } from '@/lib/home/cloudflare'
import { getFeatureFlags, getPublicNavigation } from '@/lib/data/cms'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [content, flags, navigation] = await Promise.all([readPublicHome(), getFeatureFlags(), getPublicNavigation()])
  return <ManagedHomepage content={content} flags={flags} navigation={navigation} />
}
