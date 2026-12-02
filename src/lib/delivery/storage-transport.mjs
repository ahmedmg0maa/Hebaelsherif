const noStore = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Robots-Tag': 'noindex, nofollow',
}

export function isStorageRange(range) {
  return range === null || /^bytes=(?:\d{1,16}-\d{0,16}|-\d{1,16})$/.test(range)
}

export function attachmentDisposition(filename) {
  const clean = filename.replace(/[\u0000-\u001f\u007f/\\"]/g, '-').trim().slice(0, 160).toWellFormed() || 'download'
  const ascii = clean.replace(/[^a-z\d._-]/gi, '_')
  const encoded = encodeURIComponent(clean).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase())
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`
}

export async function streamProtectedObject(request, signedUrl, providerUrl, disposition) {
  let target
  try {
    target = new URL(signedUrl)
    if (target.origin !== new URL(providerUrl).origin || target.username || target.password || !target.pathname.startsWith('/storage/v1/object/sign/')) return null
  } catch { return null }

  const range = request.headers.get('range')
  if (!isStorageRange(range)) return new Response(null, { status: 416, headers: noStore })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30_000)
  let upstream
  try {
    upstream = await fetch(target, {
      headers: range ? { Range: range, 'Accept-Encoding': 'identity' } : { 'Accept-Encoding': 'identity' },
      // Workerd supports manual redirects. The status allowlist below rejects every redirect.
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.any([request.signal, controller.signal]),
    })
  } catch { return null } finally { clearTimeout(timer) }
  if (![200, 206, 416].includes(upstream.status)) {
    await upstream.body?.cancel().catch(() => {})
    return null
  }
  const headers = new Headers(noStore)
  const contentRange = upstream.headers.get('content-range')
  if (contentRange && /^bytes (?:\d+-\d+|\*)\/\d+$/.test(contentRange)) headers.set('Content-Range', contentRange)
  if (upstream.status === 416) {
    await upstream.body?.cancel().catch(() => {})
    return new Response(null, { status: 416, headers })
  }
  if (!upstream.body) return null

  const length = upstream.headers.get('content-length')
  if (length && /^\d+$/.test(length) && !upstream.headers.has('content-encoding')) headers.set('Content-Length', length)
  if (upstream.headers.get('accept-ranges') === 'bytes' || upstream.status === 206) headers.set('Accept-Ranges', 'bytes')
  if (disposition.filename) {
    headers.set('Content-Type', 'application/octet-stream')
    headers.set('Content-Disposition', attachmentDisposition(disposition.filename))
  } else {
    const videoMime = disposition.videoMime ?? upstream.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
    const mp4Playback = videoMime === 'video/quicktime' && new URL(request.url).searchParams.get('playback') === 'mp4'
    headers.set('Content-Type', mp4Playback ? 'video/mp4'
      : ['video/mp4', 'video/webm', 'video/quicktime'].includes(videoMime) ? videoMime : 'application/octet-stream')
  }
  return new Response(upstream.body, { status: upstream.status, headers })
}
