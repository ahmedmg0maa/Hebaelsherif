import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { attachmentDisposition, isStorageRange, streamProtectedObject } from '../src/lib/delivery/storage-transport.mjs'

const pdf = Buffer.from('%PDF-1.4\nlearning-transport-fixture\n%%EOF')
let requests = 0
const upstream = createServer((request, response) => {
  requests += 1
  if (request.headers.cookie || request.headers.authorization) return response.writeHead(403).end()
  if (request.url.includes('/redirect?')) return response.writeHead(302, { Location: '/other' }).end()
  if (request.url.includes('/missing?')) return response.writeHead(404).end()
  if (request.headers.range === 'bytes=1000-') return response.writeHead(416, { 'Content-Range': `bytes */${pdf.length}` }).end('upstream error')
  const range = request.headers.range === 'bytes=0-4'
  const body = range ? pdf.subarray(0, 5) : pdf
  response.writeHead(range ? 206 : 200, {
    'Content-Type': 'text/html', 'Content-Length': body.length, 'Accept-Ranges': 'bytes',
    'Set-Cookie': 'not-for-the-app=1', ...(range ? { 'Content-Range': `bytes 0-4/${pdf.length}` } : {}),
  }).end(body)
})
upstream.listen(0, '127.0.0.1')
await once(upstream, 'listening')
const origin = `http://127.0.0.1:${upstream.address().port}`
const signed = name => `${origin}/storage/v1/object/sign/books/${name}?token=fixture-only`
const request = (range) => new Request('https://example.test/dashboard/books/protected/download', {
  headers: { Cookie: 'session=test-only', ...(range ? { Range: range } : {}) },
})
const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = createRequire(require.resolve('wrangler'))('miniflare')
let workerd
try {
  for (const valid of [null, 'bytes=0-4', 'bytes=0-', 'bytes=-32']) assert.equal(isStorageRange(valid), true)
  for (const invalid of ['bytes=-', 'bytes=0-4,6-8', 'bytes=0.1-2', 'bytes=12345678901234567-']) assert.equal(isStorageRange(invalid), false)
  assert.match(attachmentDisposition('كتاب "المراجعة".pdf'), /filename\*=UTF-8''%D9/)
  assert.doesNotMatch(attachmentDisposition('كتاب\r\nunsafe.pdf'), /[\r\n]/)

  const full = await streamProtectedObject(request(), signed('document'), origin, { filename: 'كتاب.pdf' })
  assert.equal(full.status, 200)
  assert.equal(full.headers.get('content-type'), 'application/octet-stream')
  assert.equal(full.headers.get('set-cookie'), null)
  assert.equal(full.headers.get('location'), null)
  assert.match(full.headers.get('cache-control'), /private, no-store/)
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), pdf)

  const partial = await streamProtectedObject(request('bytes=0-4'), signed('document'), origin, { videoMime: 'video/mp4' })
  assert.equal(partial.status, 206)
  assert.equal(partial.headers.get('content-range'), `bytes 0-4/${pdf.length}`)
  assert.equal(partial.headers.get('content-type'), 'video/mp4')
  assert.deepEqual(Buffer.from(await partial.arrayBuffer()), pdf.subarray(0, 5))
  const unsatisfied = await streamProtectedObject(request('bytes=1000-'), signed('document'), origin, { filename: 'partial.pdf' })
  assert.equal(unsatisfied.status, 416)
  assert.equal(unsatisfied.headers.get('content-range'), `bytes */${pdf.length}`)
  assert.equal(await unsatisfied.text(), '')

  const before = requests
  assert.equal((await streamProtectedObject(request('bytes=-'), signed('document'), origin, { filename: 'document.pdf' })).status, 416)
  assert.equal(await streamProtectedObject(request(), 'https://example.test/storage/v1/object/sign/books/file', origin, {}), null)
  assert.equal(await streamProtectedObject(request(), `${origin}/unexpected`, origin, {}), null)
  assert.equal(requests, before)
  assert.equal(await streamProtectedObject(request(), signed('redirect'), origin, {}), null)
  assert.equal(requests, before + 1)
  assert.equal(await streamProtectedObject(request(), signed('missing'), origin, {}), null)

  const helper = readFileSync(new URL('../src/lib/delivery/storage-transport.mjs', import.meta.url), 'utf8')
  const script = helper + `\nexport default { async fetch(request, env) {
    const source = new URL(request.url).pathname === '/redirect' ? env.REDIRECT : env.FILE;
    return await streamProtectedObject(request, source, env.ORIGIN, {filename:'book.pdf'}) ?? new Response(null, {status:502});
  } };`
  workerd = new Miniflare(convertV4MiniflareOptions({ host: '127.0.0.1', port: 0, workers: [{
    name: 'heba-storage-transport', modules: true, script, compatibilityDate: '2026-08-26',
    compatibilityFlags: ['nodejs_compat'], bindings: { ORIGIN: origin, FILE: signed('document'), REDIRECT: signed('redirect') },
  }] }))
  const base = await workerd.ready
  const streamed = await workerd.dispatchFetch(base)
  assert.equal(streamed.status, 200)
  assert.deepEqual(Buffer.from(await streamed.arrayBuffer()), pdf)
  const beforeRedirect = requests
  const redirect = await workerd.dispatchFetch(new URL('/redirect', base))
  assert.equal(redirect.status, 502)
  assert.equal(redirect.headers.get('location'), null)
  assert.equal(requests, beforeRedirect + 1)
  console.log('PASS Node and Workerd: protected response bytes, headers, ranges and rejection of redirects.')
} finally {
  await workerd?.dispose()
  upstream.close()
  await once(upstream, 'close')
}
