import { ManagedHomepage } from '@/components/home/ManagedHomepage'
import { readPublicHome } from '@/lib/home/cloudflare'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  return <ManagedHomepage content={await readPublicHome()} />
}
