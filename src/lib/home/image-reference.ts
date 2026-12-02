export const HOME_IMAGE_LIMIT = 500_000
export const HOME_IMAGE_ID = /^[0-9a-f]{64}$/
export const HOME_MEDIA_PREFIX = '/home-media/'

export function homeImageId(reference: string) {
  const id = reference.slice(HOME_MEDIA_PREFIX.length)
  return reference.startsWith(HOME_MEDIA_PREFIX) && HOME_IMAGE_ID.test(id) ? id : null
}
