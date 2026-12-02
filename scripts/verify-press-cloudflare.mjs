import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32 } from 'node:zlib'
import { chromium } from '@playwright/test'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'
import { PRESS_IMAGE_LIMIT, listCloudflarePress, listCloudflarePressAdmin, saveCloudflarePress } from '../src/lib/press/cloudflare.ts'

const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = createRequire(require.resolve('wrangler'))('miniflare')
const root = fileURLToPath(new URL('..', import.meta.url))
const build = join(root, 'dist', 'server')
const worker = JSON.parse(readFileSync(join(build, 'wrangler.json'), 'utf8'))
const temp = mkdtempDisposableSync(join(tmpdir(), 'heba-press-acceptance-'))
const binding = {
  binding: 'PRESS_DB', database_name: 'heba-press-acceptance', database_id: crypto.randomUUID(),
  migrations_dir: join(root, 'cloudflare', 'press-migrations'),
}
const configPath = join(temp.path, 'wrangler.json')
const state = join(temp.path, 'state')
const config = {
  name: 'heba-press-acceptance', compatibility_date: worker.compatibility_date,
  compatibility_flags: worker.compatibility_flags, rules: worker.rules,
  main: join(build, worker.main), assets: { ...worker.assets, directory: join(build, worker.assets.directory) },
  d1_databases: [binding],
}
const title = 'حوار تجريبي لاختبار إدارة الظهور'
const source = 'https://example.com/press-acceptance'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL9sAAAAASUVORK5CYII=', 'base64')
const pngFile = new File([png], 'test.png', { type: 'image/png' })

function pngAtSize(size) {
  const data = Buffer.alloc(size - png.length - 12, 65)
  data.write('fixture\0', 'ascii')
  const chunk = Buffer.alloc(data.length + 12)
  chunk.writeUInt32BE(data.length)
  chunk.write('tEXt', 4, 'ascii')
  data.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4)
  return new File([png.subarray(0, -12), chunk, png.subarray(-12)], 'test-limit.png', { type: 'image/png' })
}

function form(fields = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({
    outlet: 'جهة اختبار%', title, kind: 'interview', source_classification: 'independent_editorial',
    original_url: source, published_on: '2020-02-10', excerpt: 'مادة مصطنعة معزولة لاختبار النشر والإخفاء.',
    status: 'draft', show_home: 'on', show_about: 'on', is_featured: 'on', ...fields,
  })) data.set(key, value)
  return data
}

let server
let browser
try {
  writeFileSync(configPath, JSON.stringify(config))
  const migration = spawnSync(process.execPath, [join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
    'd1', 'migrations', 'apply', 'PRESS_DB', '--local', '--config', configPath, '--persist-to', state], {
    cwd: temp.path, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  })
  assert.equal(migration.status, 0, migration.stderr || migration.stdout)
  const { workerOptions } = unstable_getMiniflareWorkerOptions(configPath, undefined, { envFiles: [] })
  delete workerOptions.modulesRules
  const modules = [config.main, ...readdirSync(build, { recursive: true })
    .filter(name => /\.[cm]?js$/.test(name) && join(build, name) !== config.main)
    .map(name => join(build, name))].map(path => ({ type: 'ESModule', path }))
  server = new Miniflare(convertV4MiniflareOptions({
    workers: [{ ...workerOptions, name: config.name, modules, modulesRoot: build }],
    rootPath: build, host: '127.0.0.1', port: 0, https: true, resourcePersistencePath: join(state, 'v3'),
  }))
  const base = await server.ready
  const db = await server.getD1Database('PRESS_DB')
  const fetchPage = path => server.dispatchFetch(new URL(path, base), { redirect: 'manual' })
  const visibility = async (path, visible) => {
    const response = await fetchPage(path)
    assert.equal(response.status, 200, path)
    assert.equal((await response.text()).includes(title), visible, path)
  }
  const surfaces = ['/', '/about', '/press']

  const invalid = await saveCloudflarePress(db, 'acceptance-actor', form({
    cover_upload: new File(['<svg></svg>'], 'wrong.png', { type: 'image/png' }), cover_rights: 'test only', cover_alt: 'اختبار',
  }))
  assert.equal(invalid.ok, false)
  const oversized = await saveCloudflarePress(db, 'acceptance-actor', form({
    cover_upload: pngAtSize(PRESS_IMAGE_LIMIT + 1), cover_rights: 'test only', cover_alt: 'اختبار',
  }))
  assert.equal(oversized.ok, false)
  assert.match(oversized.error, /٢٠٠/)
  assert.equal((await listCloudflarePressAdmin(db)).total, 0)

  const draft = await saveCloudflarePress(db, 'acceptance-actor', form({
    cover_upload: pngFile, cover_rights: 'مادة اختبار مصطنعة', cover_alt: 'صورة اختبار لأثر الرفع',
    logo_upload: pngAtSize(PRESS_IMAGE_LIMIT), logo_rights: 'مادة اختبار مصطنعة',
  }))
  assert.equal(draft.ok, true, JSON.stringify(draft))
  const id = draft.id
  const cover = `/press/media/${id}/cover`
  for (const page of surfaces) await visibility(page, false)
  assert.equal((await fetchPage(cover)).status, 404)
  const privateResponse = await fetchPage(`/admin/press/media/${id}/cover`)
  assert.ok([302, 303, 307, 308, 401, 403, 404].includes(privateResponse.status), 'guest cannot retrieve a private image')
  const anonymous = await fetchPage('/admin/press')
  assert.match(anonymous.headers.get('location') ?? '', /\/auth\/admin/)

  const input = { id, version: '1', status: 'published' }
  const simultaneous = await Promise.all([
    saveCloudflarePress(db, 'acceptance-actor', form(input)),
    saveCloudflarePress(db, 'acceptance-concurrent', form(input)),
  ])
  assert.equal(simultaneous.filter(result => result.ok).length, 1, JSON.stringify(simultaneous))
  assert.match(simultaneous.find(result => !result.ok).error, /تغيّر السجل/)
  for (const page of surfaces) await visibility(page, true)
  await visibility('/press?kind=video', false)
  await visibility('/press?kind=interview', true)
  const publicResponse = await fetchPage(cover)
  assert.equal(publicResponse.status, 200)
  assert.equal(publicResponse.headers.get('content-type'), 'image/png')
  assert.equal(publicResponse.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await publicResponse.arrayBuffer()), png)
  const logoResponse = await fetchPage(`/press/media/${id}/logo`)
  assert.equal(logoResponse.status, 200)
  assert.equal((await logoResponse.arrayBuffer()).byteLength, PRESS_IMAGE_LIMIT)
  assert.equal((await listCloudflarePressAdmin(db, { term: '%' })).total, 1)
  assert.equal((await listCloudflarePressAdmin(db, { term: '%' })).rows[0].version, 2)
  assert.equal((await listCloudflarePressAdmin(db, { term: 'حوار', offset: 25 })).rows.length, 0)

  browser = await chromium.launch(process.env.HEBA_TEST_CHROMIUM ? { executablePath: process.env.HEBA_TEST_CHROMIUM } : {})
  const screenshots = join(root, 'test-results', 'press-d1-local')
  mkdirSync(screenshots, { recursive: true })
  for (const width of [390, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, ignoreHTTPSErrors: true, reducedMotion: 'reduce' })
    await page.goto(base.href, { waitUntil: 'domcontentloaded' })
    const spotlight = page.getByRole('region', { name: 'حضور إعلامي' })
    await spotlight.getByRole('heading', { name: title }).waitFor()
    const archive = spotlight.getByRole('link', { name: /كل الظهور الإعلامي/ })
    const original = spotlight.getByRole('link', { name: 'جهة اختبار%' })
    assert.equal(await original.getAttribute('href'), source)
    await archive.focus()
    assert.equal(await archive.evaluate(link => link === document.activeElement), true)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `overflow at ${width}`)
    await spotlight.screenshot({ path: join(screenshots, `home-press-${width}.png`), timeout: 15_000 })
    await page.keyboard.press('Enter')
    await page.waitForURL('**/press')
    await page.getByRole('heading', { name: title }).waitFor()
    await page.close()
  }

  const hideHome = await saveCloudflarePress(db, 'acceptance-actor', form({ id, version: '2', status: 'published', show_home: '' }))
  assert.equal(hideHome.ok, true)
  await visibility('/', false)
  await visibility('/about', true)
  await visibility('/press', true)
  const archived = await saveCloudflarePress(db, 'acceptance-actor', form({ id, version: '3', status: 'archived' }))
  assert.equal(archived.ok, true)
  for (const page of surfaces) await visibility(page, false)
  assert.equal((await fetchPage(cover)).status, 404)

  const audit = await db.prepare('SELECT previous_status, new_status, version FROM press_audit WHERE item_id = ? ORDER BY version').bind(id).all()
  assert.deepEqual(audit.results.map(record => Object.values(record)), [
    [null, 'draft', 1], ['draft', 'published', 2], ['published', 'published', 3], ['published', 'archived', 4],
  ])
  const scheduled = await saveCloudflarePress(db, 'acceptance-actor', form({
    id, version: '4', status: 'scheduled', publish_at: '2030-01-02T14:00',
  }), new Date('2030-01-01T00:00:00Z'))
  assert.equal(scheduled.ok, true)
  assert.equal((await listCloudflarePress(db, { limit: 6 }, new Date('2030-01-02T11:59:59Z'))).length, 0)
  assert.equal((await listCloudflarePress(db, { limit: 6 }, new Date('2030-01-02T12:00:00Z'))).length, 1)
  console.log('PASS: local D1 migration, upload, audit, concurrent save, scheduling, public placement, filters, guest protection and browser checks at 390/768/1440.')
} finally {
  await browser?.close()
  await server?.dispose()
  temp.remove()
}
