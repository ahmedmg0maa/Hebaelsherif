/**
 * Some browsers decode H.264 MOV bytes but do not accept the QuickTime MIME type.
 * @param {string} url
 * @param {string | undefined} format
 * @param {(mime: string) => string} canPlayType
 */
export function lessonPlaybackUrl(url, format, canPlayType) {
  if (format !== 'mov' || canPlayType('video/quicktime') || !canPlayType('video/mp4')) return url
  return `${url}?playback=mp4`
}
