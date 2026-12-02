import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempDisposableSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'
import { defaultLiveHome } from '../src/lib/home/live-content.ts'
import { parseLiveHome } from '../src/lib/home/live-validation.ts'
import { readHomeEditor, writeHome } from '../src/lib/home/cloudflare.ts'
import { attachHomeImage, homeImageResponse, prepareHomeImage } from '../src/lib/home/images.ts'

const ownerMode = process.argv.includes('--owner')
const root = fileURLToPath(new URL('..', import.meta.url))
const build = join(root, 'dist', 'server')
const worker = JSON.parse(readFileSync(join(build, 'wrangler.json'), 'utf8'))
const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = createRequire(require.resolve('wrangler'))('miniflare')
const marker = 'معاينة معزولة لمحرر الرئيسية'
const pressTitle = 'مادة تجريبية لحضور إعلامي معزول'
const homeAlt = 'صورة اختبار مرفوعة لقسم عن هبة'
const raster = readFileSync(join(root, 'public', 'images', 'home', 'hero-mobile.webp'))
const imageFixture = { name: 'acceptance.webp', mimeType: 'image/webp', buffer: raster }

const authKeys = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'OWNER_ADMIN_EMAIL']
const authBindings = ownerMode ? Object.fromEntries(authKeys.filter(key => process.env[key]).map(key => [key, process.env[key]])) : {}
if (ownerMode) {
  assert.ok(authBindings.NEXT_PUBLIC_SUPABASE_URL && authBindings.OWNER_ADMIN_EMAIL)
  assert.ok(authBindings.NEXT_PUBLIC_SUPABASE_ANON_KEY || authBindings.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  assert.ok(authBindings.SUPABASE_SERVICE_ROLE_KEY || authBindings.SUPABASE_SECRET_KEY)
}

const temp = mkdtempDisposableSync(join(tmpdir(), 'heba-home-acceptance-'))
const configPath = join(temp.path, 'wrangler.json')
const state = join(temp.path, 'state')
const config = {
  name: 'heba-home-acceptance', compatibility_date: worker.compatibility_date,
  compatibility_flags: worker.compatibility_flags, rules: worker.rules,
  main: join(build, worker.main), assets: { ...worker.assets, directory: join(build, worker.assets.directory) },
  d1_databases: [
    { binding: 'HOME_DB', database_name: 'heba-home-acceptance', database_id: crypto.randomUUID(), migrations_dir: join(root, 'cloudflare', 'home-migrations') },
    { binding: 'PRESS_DB', database_name: 'heba-press-acceptance', database_id: crypto.randomUUID(), migrations_dir: join(root, 'cloudflare', 'press-migrations') },
  ],
}

async function acceptData(db, publicHome, guestPreview) {
  const content = structuredClone(defaultLiveHome)
  assert.deepEqual(parseLiveHome(JSON.stringify(content)), { ok: true, content })
  const legacy = structuredClone(content)
  for (const field of ['instagramHref', 'youtubeHref', 'linkedinHref', 'tiktokHref']) delete legacy.footer[field]
  legacy.order = Object.keys(legacy.sections)
  assert.deepEqual(parseLiveHome(JSON.stringify(legacy)), { ok: true, content })
  legacy.order.reverse()
  assert.deepEqual(parseLiveHome(JSON.stringify(legacy)).content.order, legacy.order)
  content.footer.instagramHref = 'https://www.youtube.com/@isolated'
  assert.equal(parseLiveHome(JSON.stringify(content)).ok, false)
  content.footer.instagramHref = 'https://www.instagram.com/isolated_test'
  assert.deepEqual(parseLiveHome(JSON.stringify(content)), { ok: true, content })
  content.sections.hero.primaryHref = '/auth/admin'
  assert.equal(parseLiveHome(JSON.stringify(content)).ok, false)
  content.sections.hero.primaryHref = '/booking'
  content.sections.about.heading = marker
  content.hidden.push('courses')
  content.order = ['about', ...content.order.filter(id => id !== 'about')]

  const attempt = { operation: 'save', version: 0, actor: 'isolated-fixture', draft: content }
  const concurrent = await Promise.all([writeHome(db, attempt), writeHome(db, attempt)])
  assert.equal(concurrent.filter(Boolean).length, 1)
  assert.equal((await readHomeEditor(db)).draft.sections.about.heading, marker)
  assert.ok(!(await publicHome()).includes(marker))
  assert.ok(!(await publicHome()).includes('href="https://www.instagram.com/isolated_test"'))
  const preview = await guestPreview(1)
  assert.equal(preview.status, 404)
  assert.match(preview.headers.get('cache-control') ?? '', /no-store/)
  assert.ok(!(await preview.text()).includes(marker))
  assert.deepEqual(await writeHome(db, { operation: 'publish', version: 1, actor: 'isolated-fixture' }), { version: 2 })
  const publicHtml = await publicHome()
  assert.ok(publicHtml.includes(marker))
  assert.ok(publicHtml.includes('href="https://www.instagram.com/isolated_test"'))
  assert.equal((await readHomeEditor(db)).published.footer.instagramHref, content.footer.instagramHref)
  assert.ok(!publicHtml.includes('id="courses-title"'))
  assert.ok(publicHtml.indexOf('id="about-title"') < publicHtml.indexOf('id="hero-title"'))
  assert.equal(await writeHome(db, { operation: 'restore', version: 1, revision: 0, actor: 'isolated-fixture' }), null)
  await db.prepare(`CREATE TRIGGER fail_home_audit BEFORE INSERT ON home_revisions
    WHEN new.actor = 'audit-rollback' BEGIN SELECT RAISE(ABORT,'isolated audit rejection'); END`).run()
  await assert.rejects(writeHome(db, { operation: 'restore', version: 2, revision: 0, actor: 'audit-rollback' }))
  const rasterFile = new File([raster], 'acceptance.webp', { type: 'image/webp' })
  const { image } = await prepareHomeImage(rasterFile)
  assert.ok(image)
  assert.ok('error' in await prepareHomeImage(new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'untrusted.png', { type: 'image/png' })))
  assert.ok('error' in await prepareHomeImage(new File([Buffer.alloc(500_001)], 'large.webp', { type: 'image/webp' })))
  const imageDraft = structuredClone(content)
  assert.ok(attachHomeImage(imageDraft, 'about', image))
  const upload = { operation: 'save', draft: imageDraft, image }
  await assert.rejects(writeHome(db, { ...upload, version: 2, actor: 'audit-rollback' }))
  assert.equal(await writeHome(db, { ...upload, version: 1, actor: 'isolated-fixture' }), null)
  assert.equal((await db.prepare('SELECT count(*) AS total FROM home_images').first()).total, 0)
  assert.equal((await readHomeEditor(db)).version, 2)
  assert.deepEqual(await writeHome(db, { operation: 'restore', version: 2, revision: 0, actor: 'isolated-fixture' }), { version: 3 })
  assert.ok((await publicHome()).includes(marker))
  assert.deepEqual(await writeHome(db, { operation: 'publish', version: 3, actor: 'isolated-fixture' }), { version: 4 })
  assert.ok(!(await publicHome()).includes(marker))
  const { revisions } = await readHomeEditor(db)
  assert.deepEqual(revisions.map(({ operation }) => operation), ['publish', 'restore', 'publish', 'save'])
  assert.deepEqual(await writeHome(db, { ...upload, version: 4, actor: 'isolated-fixture' }), { version: 5 })
  assert.equal((await homeImageResponse(db, image.id)).status, 404)
  assert.equal((await homeImageResponse(db, image.id, 5)).status, 200)
  await writeHome(db, { operation: 'publish', version: 5, actor: 'isolated-fixture' })
  assert.deepEqual(Buffer.from(await (await homeImageResponse(db, image.id)).arrayBuffer()), raster)
  assert.equal((await homeImageResponse(db, image.id, 5)).status, 404)
  imageDraft.hidden.push('about')
  await writeHome(db, { operation: 'save', draft: imageDraft, version: 6, actor: 'isolated-fixture' })
  await writeHome(db, { operation: 'publish', version: 7, actor: 'isolated-fixture' })
  assert.equal((await homeImageResponse(db, image.id)).status, 404)
  console.log('PASS: D1 migration, validation, optimistic concurrency, draft isolation, publication, section order/visibility, and atomic audit rollback.')
}

async function acceptPress(page, visitor, owner, guest, base) {
  await page.goto(new URL('/admin/press', base).href)
  await expect(page.getByRole('heading', { name: 'حضور إعلامي', exact: true })).toBeVisible()
  const create = page.getByRole('button', { name: 'حفظ الظهور', exact: true })
  const form = page.locator('form').filter({ has: create })
  await form.locator('[name="outlet"]').fill('جهة اختبار معزولة')
  await form.locator('[name="title"]').fill(pressTitle)
  await form.locator('[name="kind"]').selectOption('interview')
  await form.locator('[name="original_url"]').fill('https://example.com/isolated-acceptance')
  await form.locator('[name="published_on"]').fill('2026-01-15')
  await form.locator('[name="show_home"]').check()
  await form.locator('[name="show_about"]').check()
  await form.locator('[name="is_featured"]').check()
  await form.locator('[name="cover_upload"]').setInputFiles(imageFixture)
  await form.locator('[name="cover_rights"]').fill('صورة من ملفات المشروع لفحص محلي')
  await form.locator('[name="cover_alt"]').fill('غلاف تجريبي للقاء')
  await form.locator('[name="logo_upload"]').setInputFiles(imageFixture)
  await form.locator('[name="logo_rights"]').fill('صورة من ملفات المشروع لفحص محلي')
  await create.click()
  await expect(page.getByText('حُفظ السجل وسجل التدقيق.', { exact: true })).toBeVisible({ timeout: 25_000 })
  await page.reload()
  const row = page.locator('details').filter({ has: page.getByRole('heading', { name: pressTitle, exact: true }) }).first()
  await row.locator(':scope > summary').click()
  await expect(row.locator('[name="show_home"]')).toBeChecked()
  await expect(row.locator('[name="show_about"]')).toBeChecked()
  await row.getByText('معاينة البطاقة بعد الحفظ', { exact: true }).click()
  const logo = row.getByRole('img', { name: 'شعار جهة اختبار معزولة' })
  await expect.poll(() => logo.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
  const privateLogo = new URL(await logo.getAttribute('src'), base).href
  assert.notEqual((await guest.request.get(privateLogo, { maxRedirects: 0 })).status(), 200)
  const publicLogo = privateLogo.replace('/admin/press/media/', '/press/media/')
  const publicCover = publicLogo.replace(/\/logo$/, '/cover')
  assert.equal((await guest.request.get(publicCover)).status(), 404)
  assert.deepEqual(await (await owner.request.get(privateLogo.replace(/\/logo$/, '/cover'))).body(), raster)
  for (const path of ['/', '/about', '/press']) {
    await visitor.goto(new URL(path, base).href)
    await expect(visitor.getByRole('heading', { name: pressTitle, exact: true })).toHaveCount(0)
  }
  await row.locator('[name="status"]').selectOption('published')
  await row.getByRole('button', { name: 'حفظ التعديلات' }).click()
  await expect(row.getByText('حُفظ السجل وسجل التدقيق.', { exact: true })).toBeVisible({ timeout: 25_000 })
  for (const path of ['/', '/about', '/press']) {
    await visitor.goto(new URL(path, base).href)
    await expect(visitor.getByRole('heading', { name: pressTitle, exact: true })).toBeVisible()
    await expect(visitor.getByRole('link', { name: /المصدر الأصلي/ })).toHaveAttribute('href', 'https://example.com/isolated-acceptance')
  }
  for (const url of [publicLogo, publicCover]) assert.deepEqual(await (await guest.request.get(url)).body(), raster)
  await page.reload()
  await row.locator(':scope > summary').click()
  await expect(row.locator('[name="status"]')).toHaveValue('published')
  await row.locator('[name="status"]').selectOption('archived')
  await row.getByRole('button', { name: 'حفظ التعديلات' }).click()
  await expect(row.getByText('حُفظ السجل وسجل التدقيق.', { exact: true })).toBeVisible({ timeout: 25_000 })
  for (const url of [publicLogo, publicCover]) assert.equal((await guest.request.get(url)).status(), 404)
  await visitor.goto(base.href)
  await expect(visitor.getByRole('heading', { name: pressTitle, exact: true })).toHaveCount(0)
}

async function acceptOwner(db, browser, base) {
  const session = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 850 } })
  const page = await session.newPage()
  const edit = new URL('/admin/pages/homepage', base).href
  await page.goto(edit)
  const login = page.getByRole('button', { name: 'دخول لوحة الإدارة' })
  await expect(login).toBeEnabled()
  console.log('OWNER_LOGIN_READY', new URL('/auth/admin', base).href)
  await page.waitForURL(current => current.pathname.startsWith('/admin/'), { timeout: 12 * 60_000 })
  await page.goto(edit, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'إدارة الرئيسية' })).toBeVisible()
  const guest = await browser.newContext({ ignoreHTTPSErrors: true })
  const visitor = await guest.newPage()
  await visitor.goto(base.href)
  await expect(visitor.getByRole('heading', { name: marker })).toHaveCount(0)

  await page.locator('summary').filter({ hasText: /^عن هبة/ }).click()
  await page.locator('[name="upload-about"]').setInputFiles({ ...imageFixture, buffer: Buffer.alloc(500_001) })
  await expect(page.getByText('حجم الصورة يجب ألا يتجاوز ٥٠٠ كيلوبايت.', { exact: true })).toBeVisible()
  await page.locator('[name="upload-about"]').setInputFiles(imageFixture)
  await page.locator('[name="sections.about.heading"]').fill(marker)
  await page.locator('[name="sections.about.alt"]').fill(homeAlt)
  await page.getByRole('button', { name: 'حفظ المسودة', exact: true }).click()
  await expect(page.getByText('حُفظت المسودة.', { exact: true })).toBeVisible({ timeout: 20_000 })
  await page.reload()
  await page.locator('summary').filter({ hasText: /^عن هبة/ }).click()
  await expect(page.locator('[name="sections.about.heading"]')).toHaveValue(marker)
  await visitor.reload()
  await expect(visitor.getByRole('heading', { name: marker })).toHaveCount(0)

  const previewLink = page.getByRole('link', { name: /معاينة النسخة المحفوظة/ })
  const preview = await session.newPage()
  const previewUrl = new URL(await previewLink.getAttribute('href'), base).href
  await preview.goto(previewUrl)
  await expect(preview.getByRole('heading', { name: marker })).toBeVisible()
  const previewImage = preview.getByRole('img', { name: homeAlt })
  await previewImage.scrollIntoViewIfNeeded()
  await expect.poll(() => previewImage.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
  const draftImageUrl = new URL(await previewImage.getAttribute('src'), base)
  assert.ok(draftImageUrl.searchParams.has('draft'))
  const publicImageUrl = new URL(draftImageUrl.pathname, base).href
  assert.equal((await guest.request.get(draftImageUrl.href)).status(), 404)
  assert.equal((await guest.request.get(publicImageUrl)).status(), 404)
  const anonymous = await guest.request.get(previewUrl)
  assert.equal(anonymous.status(), 404)
  assert.ok(!(await anonymous.text()).includes(marker))

  await page.getByText('مقارنة المسودة المحفوظة مع المنشور', { exact: true }).click()
  await expect(page.getByText('عن هبة · تغيّر المحتوى', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'مراجعة النشر' }).click()
  await page.getByRole('button', { name: 'تأكيد النشر للزائرات' }).click()
  await expect(page.getByText('نُشرت الرئيسية للزائرات.', { exact: true })).toBeVisible({ timeout: 20_000 })
  await visitor.reload()
  await expect(visitor.getByRole('heading', { name: marker })).toBeVisible()
  const publicImage = visitor.getByRole('img', { name: homeAlt })
  await publicImage.scrollIntoViewIfNeeded()
  await expect.poll(() => publicImage.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
  assert.deepEqual(await (await guest.request.get(publicImageUrl)).body(), raster)
  const { revisions, published } = await readHomeEditor(db)
  assert.equal(published.sections.about.heading, marker)
  assert.deepEqual(revisions.map(({ operation }) => operation), ['publish', 'save'])
  assert.equal((await session.request.get(previewUrl)).status(), 404)
  assert.equal((await session.request.get(draftImageUrl.href)).status(), 404)
  console.log('PASS: owner upload, draft reload, private image preview, public image publication and stale-preview rejection.')
  await acceptPress(page, visitor, session, guest, base)
  await session.close()
  await guest.close()
  console.log('PASS: owner press draft, previewed cover/logo, publication on home/about/archive, authentic source link and archive revocation.')
}

let server
let browser
try {
  writeFileSync(configPath, JSON.stringify(config))
  const migrationEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/^(?:(?:NEXT_PUBLIC_)?SUPABASE_|OWNER_ADMIN_|RESEND_|HEBA_PREVIEW_ADMIN_)/.test(key)))
  for (const { binding } of config.d1_databases) {
    const migration = spawnSync(process.execPath, [join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
      'd1', 'migrations', 'apply', binding, '--local', '--config', configPath, '--persist-to', state], {
      cwd: temp.path, encoding: 'utf8', env: { ...migrationEnv, WRANGLER_SEND_METRICS: 'false' },
    })
    assert.equal(migration.status, 0, migration.stderr || migration.stdout)
  }
  const { workerOptions } = unstable_getMiniflareWorkerOptions(configPath, undefined, { envFiles: [] })
  delete workerOptions.modulesRules
  const modules = [config.main, ...readdirSync(build, { recursive: true })
    .filter(name => /\.[cm]?js$/.test(name) && join(build, name) !== config.main).map(name => join(build, name))]
    .map(path => ({ type: 'ESModule', path }))
  server = new Miniflare(convertV4MiniflareOptions({
    workers: [{ ...workerOptions, name: config.name, modules, modulesRoot: build, bindings: authBindings }],
    rootPath: build, host: '127.0.0.1', port: 0, https: true, resourcePersistencePath: join(state, 'v3'),
  }))
  const base = await server.ready
  const db = await server.getD1Database('HOME_DB')
  if (ownerMode) {
    browser = await chromium.launch({ channel: 'chrome', headless: false })
    await acceptOwner(db, browser, base)
  } else {
    await acceptData(db, async () => {
      const response = await server.dispatchFetch(base)
      assert.equal(response.status, 200)
      return response.text()
    }, version => server.dispatchFetch(new URL(`/home-preview?version=${version}`, base)))
  }
} finally {
  await browser?.close()
  await server?.dispose()
  temp.remove()
}
