import Image from 'next/image'
import { homePhotos, type HomeImage } from '@/lib/home/live-content'
import { homeImageId } from '@/lib/home/image-reference'

export function HomePhoto({ media, hero = false, priority = false, className = '', previewVersion }: { media: HomeImage; hero?: boolean; priority?: boolean; className?: string; previewVersion?: number }) {
  const bundled = Object.hasOwn(homePhotos, media.image)
  const [width, height] = bundled ? homePhotos[media.image as keyof typeof homePhotos] : [1600, 900]
  const file = bundled ? '/images/home/' + media.image : media.image
  const previewFile = previewVersion !== undefined && homeImageId(file) ? file + '?draft=' + previewVersion : file
  const customFocus = media.focusX !== '50' || media.focusY !== '50'
  return (
    <picture className={`home-photo ${className}`}>
      {hero && media.image === 'hero' && <source type="image/webp" media="(max-width: 479px)" srcSet={`${file}-mobile.webp`} />}
      {bundled && <source type="image/webp" media="(max-width: 767px)" srcSet={`${file}-small.webp`} />}
      {bundled && <source type="image/webp" srcSet={`${file}.webp`} />}
      <Image src={bundled ? `${file}.jpg` : previewFile} width={width} height={height} alt={media.alt} unoptimized
        style={customFocus ? { objectPosition: `${media.focusX}% ${media.focusY}%` } : undefined}
        loading={hero || priority ? 'eager' : 'lazy'} fetchPriority={hero || priority ? 'high' : 'low'} />
    </picture>
  )
}
