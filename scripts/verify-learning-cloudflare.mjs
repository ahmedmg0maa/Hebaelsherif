import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, devices, expect, webkit } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { unstable_getMiniflareWorkerOptions } from 'wrangler'

const stack = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const api = new URL(stack.API_URL)
assert.equal(api.origin, 'http://127.0.0.1:54321', 'Only the disposable runner stack is allowed')
const publicKey = stack.ANON_KEY || stack.PUBLISHABLE_KEY
const serviceKey = stack.SERVICE_ROLE_KEY || stack.SECRET_KEY
assert.ok(publicKey && serviceKey)
const root = fileURLToPath(new URL('..', import.meta.url))
const options = { auth: { persistSession: false, autoRefreshToken: false } }
const service = createClient(api.href, serviceKey, options)
const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = createRequire(require.resolve('wrangler'))('miniflare')

const password = `L!${crypto.randomUUID()}Q9`
const httpCredentials = { username: 'learning-local', password: crypto.randomUUID() }
const stageAuthorization = 'Basic ' + Buffer.from(`${httpCredentials.username}:${httpCredentials.password}`).toString('base64')
const courseTitle = 'دورة اختبار مسار النشر'
const bookTitle = 'كتاب اختبار مسار النشر'
const publicLesson = 'الدرس التعريفي المرئي للعامة'
const memberLesson = 'درس التطبيق للمشتركات'
const additionalVideos = [
  { format: 'mp4', mimeType: 'video/mp4', title: 'درس الفيديو MP4' },
  { format: 'mov', mimeType: 'video/quicktime', title: 'درس الفيديو MOV' },
]
const memberText = 'هذا نص خاص بالمشتركات لفحص أثر منح الوصول وسحبه في بيئة الاختبار.'
const freeText = 'هذه مقدمة تجريبية طويلة بما يكفي وتظهر للزائرات بعد النشر.'
const courseSlug = 'learning-acceptance-course'
const bookSlug = 'learning-acceptance-book'
const mobileScope = process.env.HEBA_MOBILE_ACCEPTANCE === '1'

function pdfFixture() {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>', '<< /Length 4 >>\nstream\nq\nQ\nendstream']
  let document = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = document.length
    document += `${index + 1} 0 obj\n${object}\nendobj\n`
    return String(offset).padStart(10, '0') + ' 00000 n \n'
  })
  const xref = document.length
  return Buffer.from(`${document}xref\n0 5\n0000000000 65535 f \n${offsets.join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
}
const pdf = pdfFixture()
const upload = { name: 'learning-acceptance.pdf', mimeType: 'application/pdf', buffer: pdf }
const epubUpload = { name: 'heba-acceptance.epub', mimeType: 'application/epub+zip', buffer: readFileSync(process.argv[3]) }

async function ok(query, label) {
  const result = await query
  if (result.error) {
    const { code, message } = result.error
    const permission = typeof message === 'string' ? message.match(/^permission denied for (?:table|relation|function|schema) [\w.]+/i)?.[0] : ''
    throw new Error(`${label}: ${code || 'provider error'}${permission ? ' ' + permission : ''}`)
  }
  return result.data
}
async function account(role) {
  const email = `learning-${role}@example.test`
  const data = await ok(service.auth.admin.createUser({ email, password, email_confirm: true }), 'Create fixture account')
  return { email, id: data.user.id }
}
function fixtureSql(label, sql) {
  const result = spawnSync('docker', ['exec', '-i', 'supabase_db_heba-learning', 'psql', '-U', 'postgres', '-d', 'postgres',
    '-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`${label}: ${(result.stderr ?? '').split('\n').slice(0, 3).join(' ')}`)
  return result.stdout.trim()
}
function fixtureId(value) {
  assert.match(value, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  return `'${value}'`
}

function restoreExistingLearningGrants() {
  // The existing Heba project gives service_role table privileges; fresh Supabase projects no longer do this by default.
  // Reproduce the privileges for the tables this test uses. Existing row policies and RPC checks remain active.
  const shared = ['profiles', 'admin_roles', 'products', 'courses', 'course_modules', 'course_lessons', 'lesson_resources',
    'course_enrollments', 'books', 'book_access', 'book_files', 'media_assets', 'media_usages']
    .map(table => `public.${table}`).join(', ')
  const portal = ['payments', 'orders', 'bookings', 'reviews', 'contact_messages', 'course_progress', 'lesson_progress',
    'course_notes', 'certificates', 'notifications', 'site_settings', 'offers', 'feature_flags', 'order_items', 'product_variants', 'offer_targets',
    'workshop_registrations', 'workshops', 'services', 'availability_rules', 'availability_exceptions', 'subscriptions', 'subscription_credit_ledger', 'booking_events', 'booking_reschedule_requests', 'pages']
    .map(table => `public.${table}`).join(', ')
  fixtureSql('Load existing project ACLs into the disposable database', `
    grant select on ${shared}, ${portal} to anon, authenticated;
    grant select on ${portal} to service_role;
    grant select, insert, update, delete on ${shared}, public.admin_sessions, public.admin_security_events, public.audit_logs to service_role;
    grant execute on function public.is_admin(uuid), public.has_permission(text,uuid), public.has_role(text,uuid) to anon;
  `)
}
async function loginCustomer(browser, base, account, device) {
  const context = await appContext(browser, base, device)
  const page = await context.newPage()
  await page.goto(new URL('/auth/login', base).href)
  await page.locator('[name=email]').fill(account.email)
  await page.locator('[name=password]').fill(password)
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click()
  await page.waitForURL(current => current.pathname.startsWith('/dashboard'), { timeout: 30_000 })
  return { page, context }
}

async function appContext(browser, base, device) {
  const context = await browser.newContext({ ...device, ignoreHTTPSErrors: true,
    httpCredentials: { ...httpCredentials, send: 'always', origin: base.origin } })
  // Basic Auth guards the loopback test host only. The application still issues real session cookies.
  await context.route(`${base.origin}/**`, route => route.continue({
    headers: { ...route.request().headers(), authorization: stageAuthorization },
  }))
  return context
}
async function checkCustomerJourney(browser, base, course) {
  const serviceId = fixtureId(crypto.randomUUID())
  const productId = fixtureId(crypto.randomUUID())
  fixtureSql('Configure isolated booking and payment', `
    insert into public.site_settings(key,value,is_public)
      values ('payment_instapay','{"handle":"isolated-test","name":"Isolated fixture"}',true)
      on conflict (key) do update set value=excluded.value,is_public=true;
    insert into public.products(id,type,slug,title,price,currency,is_published)
      values (${productId},'session','isolated-session','جلسة اختبار الرحلة',1200,'EGP',true);
    insert into public.services(id,product_id,slug,title,duration_minutes,price,is_active,request_enabled,booking_payment_mode,minimum_notice_minutes,booking_window_days,buffer_before_minutes,buffer_after_minutes)
      values (${serviceId},${productId},'isolated-session','جلسة اختبار الرحلة',60,1200,true,true,'payment_required',0,30,0,0);
    insert into public.availability_rules(service_id,weekday,start_time,end_time)
      select ${serviceId},weekday,'10:00','20:00' from generate_series(0,4) weekday;`)
  for (const [index, profile] of ['Pixel 7', 'Galaxy Tab S9', 'Desktop Chrome'].entries()) {
    const customer = await account(`journey-${index}`)
    const context = await appContext(browser, base, devices[profile])
    try {
      const page = await context.newPage()
      await page.goto(base.href)
      await page.locator('#hero a[href="/booking"]').click()
      await page.getByRole('button', { name: 'متابعة', exact: true }).click()
      await page.getByRole('heading', { name: 'اختاري تاريخ الجلسة' }).locator('..').locator('button:enabled').nth(index).click()
      await page.getByRole('button', { name: 'متابعة', exact: true }).click()
      await page.getByRole('heading', { name: 'اختاري وقت الجلسة' }).locator('..').locator('button').first().click()
      await page.getByRole('button', { name: 'متابعة', exact: true }).click()
      await page.getByLabel('الاسم الكامل').fill('عميلة اختبار')
      await page.getByLabel('رقم الهاتف').fill('01000000000')
      await page.getByRole('button', { name: 'لديّ حساب' }).click()
      await page.locator('[name=email]').fill(customer.email)
      await page.locator('[name=password]').fill(password)
      await page.getByRole('button', { name: 'دخول ومتابعة الحجز' }).click()
      await page.getByRole('button', { name: 'متابعة', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'راجعي الحجز قبل تثبيته' })).toBeInViewport()
      await page.getByRole('button', { name: 'إرسال طلب الموعد' }).click()
      await page.getByRole('link', { name: 'متابعة حجوزاتي' }).click()
      await expect(page).toHaveURL(/\/dashboard\/bookings$/)
      await page.reload()
      await expect(page.getByText('جلسة اختبار الرحلة', { exact: true }).first()).toBeVisible()
      assert.equal(fixtureSql('Read saved booking', `select status from public.bookings where user_id=${fixtureId(customer.id)};`), 'pending')
      console.log(`PASS booking request and account reload: ${profile}.`)
      await expect(page).toHaveURL(/\/dashboard\/bookings$/)
      await page.getByRole('link', { name: 'الموقع الرئيسي', exact: true }).click()
      await expect(page).toHaveURL(base.href)
      await page.locator('.home-course-grid').getByRole('link', { name: /تصفّحي الدورات/ }).click()
      await page.locator(`main a[href="/courses/${courseSlug}"]`).first().click()
      await page.getByRole('link', { name: 'اطلبي الالتحاق', exact: true }).first().click()
      await expect(page.locator('.public-header')).toBeVisible()
      await expect(page.getByRole('heading', { name: courseTitle })).toBeVisible()
      await page.getByRole('button', { name: 'متابعة لتعليمات الدفع' }).click()
      await expect(page.locator('input[name=proof]')).toBeAttached()
      console.log(`PASS checkout quote and payment instructions: ${profile}.`)
      const image = readFileSync(join(root, 'public', 'images', 'home', 'hero-mobile.webp'))
      await page.locator('input[name=proof]').setInputFiles({ name: 'isolated-receipt.webp', mimeType: 'image/webp', buffer: image })
      await page.getByRole('button', { name: 'أرسلي الإيصال للمراجعة' }).click()
      await expect(page.getByRole('heading', { name: 'استلمنا إيصالك' })).toBeVisible()
      await page.getByRole('link', { name: 'تابعي حالة الدفع' }).click()
      await expect(page).toHaveURL(/\/dashboard\/payments$/)
      await page.reload()
      assert.equal(fixtureSql('Read saved checkout', `select status from public.orders where user_id=${fixtureId(customer.id)};`), 'awaiting_review')
      fixtureSql('Grant isolated classroom access', `insert into public.course_enrollments(user_id,course_id) values (${fixtureId(customer.id)},${fixtureId(course.id)});`)
      await page.getByRole('link', { name: /حسابي.*مدفوعاتي/ }).click()
      await page.getByRole('link', { name: 'متابعة الدرس التالي' }).click()
      await expect(page.locator('#course-curriculum')).toBeVisible()
      await page.locator('#course-curriculum').getByRole('button', { name: new RegExp(publicLesson) }).click()
      await expect(page.getByRole('heading', { name: publicLesson })).toBeInViewport()
      await page.getByRole('button', { name: 'وضع علامة مكتمل' }).click()
      await expect(page.getByRole('button', { name: /مكتمل — تراجع/ })).toBeVisible()
      await page.reload()
      assert.equal(fixtureSql('Read saved lesson completion', `
        select count(*) from public.lesson_progress lp
        join public.course_lessons l on l.id=lp.lesson_id
        where lp.user_id=${fixtureId(customer.id)} and l.title='الدرس التعريفي المرئي للعامة' and lp.completed_at is not null;`), '1')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      console.log(`PASS customer journey: ${profile}, persisted booking, receipt and lesson progress.`)
    } finally {
      await context.close()
    }
  }
}

async function openEditor(page, base, name, title, slug) {
  const response = await page.goto(new URL(`/admin/${name}`, base).href)
  assert.equal(response.status(), 200, `Admin ${name} page did not load`)
  const label = name === 'courses' ? 'إضافة دورة جديدة' : 'إضافة كتاب جديد'
  const details = page.locator('details').filter({ has: page.getByText(label, { exact: true }) }).first()
  await details.locator('summary').first().click()
  await details.locator('[name=title]').fill(title)
  await details.locator('[name=slug]').fill(slug)
  await details.locator('[name=subtitle]').fill('عنوان فرعي للاختبار')
  await details.locator('[name=description]').fill('وصف تجريبي مقصود لفحص مسار الإدارة والنشر وحفظ البيانات بعد التحديث.')
  await details.locator('[name=price]').fill('25')
  await details.locator(name === 'courses' ? '[name=duration_minutes]' : '[name=pages_count]').fill('25')
  await details.getByRole('button', { name: label, exact: true }).click()
  await expect(details.getByText('تم حفظ التغييرات.', { exact: true })).toBeVisible({ timeout: 30_000 })
  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: slug })).toBeVisible()
}

function setupCover(id, productId, kind, assetId) {
  // A preapproved cover fixture is a publication prerequisite. All protected files use the Admin upload UI.
  assert.ok(['course', 'book'].includes(kind))
  fixtureSql('Associate fixture cover and rights', `begin;
    update public.products set cover_url='/brand/main-logo.png' where id=${fixtureId(productId)};
    update public.${kind === 'course' ? 'courses' : 'books'} set cover_url='/brand/main-logo.png' where id=${fixtureId(id)};
    insert into public.media_usages(asset_id,entity_type,entity_id,field) values (${fixtureId(assetId)},'${kind}',${fixtureId(id)},'cover_url');
    commit;`)
}

async function installLesson(page, title, text, preview) {
  const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'إضافة الدرس', exact: true }) })
  await form.locator('[name=title]').fill(title)
  if (preview) await form.locator('[name=is_preview]').check()
  await form.getByRole('button', { name: 'إضافة الدرس', exact: true }).click()
  await expect.poll(async () => Boolean(await ok(service.from('course_lessons').select('id').eq('title', title).maybeSingle(), 'Read the new lesson')), { timeout: 12_000 }).toBe(true)
  await page.reload()
  const row = page.locator('li').filter({ hasText: title }).filter({ has: page.getByText('نص الدرس ومعاينته', { exact: true }) }).first()
  await row.getByText('نص الدرس ومعاينته', { exact: true }).click()
  await row.locator('[name=description]').fill(text)
  await row.getByRole('button', { name: 'حفظ نص الدرس' }).click()
  await expect.poll(async () => (await ok(service.from('course_lessons').select('description').eq('title', title).single(), 'Read saved lesson text')).description,
    { timeout: 12_000 }).toBe(text)
  await page.reload()
  await row.getByText('نص الدرس ومعاينته', { exact: true }).click()
  await expect(row.locator('[name=description]')).toHaveValue(text)
  return row
}

async function uploadFile(form, title, file = upload) {
  await form.locator('[name=title]').fill(title)
  await form.locator('[name=file]').setInputFiles(file)
  await form.getByRole('button', { name: 'رفع آمن مباشر', exact: true }).click()
  await expect(form.getByText('تم الرفع والفحص والربط بالمحتوى.', { exact: true })).toBeVisible({ timeout: 45_000 })
}

async function checkFile(context, base, path, expected = pdf) {
  const response = await context.request.get(new URL(path, base).href, { maxRedirects: 0 })
  assert.equal(response.status(), 200, path)
  assert.match(response.headers()['content-disposition'], /^attachment/)
  assert.match(response.headers()['cache-control'], /no-store/)
  assert.equal(response.headers().location, undefined)
  assert.deepEqual(await response.body(), expected)
}

async function createTestVideo(context) {
  const page = await context.newPage()
  try {
    return Buffer.from(await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 90
      const drawing = canvas.getContext('2d')
      const stream = canvas.captureStream(15)
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
      const chunks = []
      recorder.ondataavailable = ({ data }) => chunks.push(data)
      const finished = new Promise(resolve => { recorder.onstop = resolve })
      recorder.start()
      for (let frame = 0; frame < 24; frame += 1) {
        drawing.fillStyle = frame % 2 ? '#0e3440' : '#ede1cb'
        drawing.fillRect(0, 0, canvas.width, canvas.height)
        await new Promise(resolve => setTimeout(resolve, 67))
      }
      recorder.stop()
      await finished
      for (const track of stream.getTracks()) track.stop()
      return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))
    }))
  } finally { await page.close() }
}

async function playVideo(video, base, expectedPath, format) {
  await expect(video).toBeVisible()
  const fallback = format === 'mov' && await video.evaluate(element =>
    !element.canPlayType('video/quicktime') && Boolean(element.canPlayType('video/mp4')))
  const expected = new URL(fallback ? `${expectedPath}?playback=mp4` : expectedPath, base)
  await expect(video).toHaveAttribute('src', expected.pathname + expected.search)
  await video.evaluate(element => { element.muted = true; return element.play() })
  await expect.poll(() => video.evaluate(element => !element.error && element.currentTime > 0.2), { timeout: 12_000 }).toBe(true)
  await video.evaluate(element => element.pause())
  return expected.href
}

async function seekVideo(player) {
  const target = await player.evaluate(async video => {
    const targetTime = video.duration * 0.68
    if (!Number.isFinite(targetTime) || targetTime <= 0.5) throw new Error('Video duration could not be read')
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out waiting for seeked')), 8_000)
      video.addEventListener('seeked', () => { clearTimeout(timer); resolve() }, { once: true })
      video.currentTime = targetTime
    })
    if (Math.abs(video.currentTime - targetTime) > 0.08) throw new Error('Video did not reach the requested time')
    await video.play()
    return targetTime
  })
  await expect.poll(() => player.evaluate(video => !video.error && video.currentTime), { timeout: 8_000 }).toBeGreaterThan(target + 0.12)
  await player.evaluate(video => video.pause())
}

async function checkMobileVideo(browser, base, course, video, profile, nonmember) {
  const device = devices[profile]
  assert.ok(device, profile)
  const customer = await account(`seek-${profile.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${video.format}`)
  fixtureSql('Grant isolated mobile playback', `insert into public.course_enrollments(user_id,course_id) values (${fixtureId(customer.id)},${fixtureId(course.id)});`)
  const member = await loginCustomer(browser, base, customer, device)
  const visitor = await appContext(browser, base, device)
  try {
    await member.page.goto(new URL(`/dashboard/courses/${courseSlug}/learn`, base).href)
    const lesson = member.page.getByRole('button', { name: new RegExp(video.title) })
    const bottomNav = member.page.getByRole('navigation', { name: 'التنقل السريع' })
    if (video.format === 'mov' && await bottomNav.isVisible()) {
      await member.page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
      await expect.poll(async () => {
        const [buttonBox, navBox] = await Promise.all([lesson.boundingBox(), bottomNav.boundingBox()])
        return Boolean(buttonBox && navBox && buttonBox.y + buttonBox.height <= navBox.y)
      }).toBe(true)
    }
    await lesson.tap()
    const player = member.page.locator('video')
    await player.scrollIntoViewIfNeeded()
    await expect(player).toHaveAttribute('playsinline', '')
    const url = await playVideo(player, base, video.path, video.format)
    await seekVideo(player)

    for (const [start, end] of [[0, 1], [4096, 4127]]) {
      const response = await member.context.request.get(url, { headers: { Range: `bytes=${start}-${end}` }, maxRedirects: 0 })
      assert.equal(response.status(), 206)
      assert.equal(response.headers()['content-type'], new URL(url).searchParams.has('playback') ? 'video/mp4' : video.mimeType)
      assert.equal(response.headers()['content-range'], `bytes ${start}-${end}/${video.bytes.length}`)
      assert.deepEqual(await response.body(), video.bytes.subarray(start, end + 1))
    }
    const seekOptions = { headers: { Range: 'bytes=4096-4127' }, maxRedirects: 0 }
    for (const context of [visitor, nonmember]) {
      assert.ok([302, 307, 401, 403].includes((await context.request.get(url, seekOptions)).status()))
    }
    fixtureSql('Revoke access during the mobile admission',
      `delete from public.course_enrollments where user_id=${fixtureId(customer.id)} and course_id=${fixtureId(course.id)};`)
    assert.equal((await member.context.request.get(url, seekOptions)).status(), 403)
    console.log(`PASS mobile: ${profile} ${video.format}, inline playback, seek, protected range and revocation.`)
  } finally {
    await member.context.close()
    await visitor.close()
  }
}

let phase = 'fixture accounts'
let server
let browser
let safariEngine
let admin
const diagnostics = []
const temp = mkdtempDisposableSync(join(tmpdir(), 'heba-learning-worker-'))
try {
  restoreExistingLearningGrants()
  const owner = await account('owner')
  const learner = await account('member')
  const outsider = await account('visitor')
  const assetId = fixtureSql('Create the preapproved disposable cover', `
    insert into public.media_assets(bucket,path,kind,visibility,title,rights_status,rights_reference,processing_status)
      values ('public-media','acceptance/cover.png','image','public','غلاف الاختبار','owned','fixture asset','original') returning id;`)

  phase = 'provider readiness and permissions'
  const probeKey = 'a8'.repeat(32)
  assert.equal(await ok(service.rpc('consume_admin_account_attempt', { p_key: probeKey }), 'Direct service PostgREST account guard'), true)
  const probe = await ok(service.rpc('consume_admin_login_throttle', { p_key: probeKey, p_outcome: 'attempt' }), 'Direct service PostgREST request guard')
  assert.equal(probe?.[0]?.allowed, true)
  assert.equal(await ok(service.rpc('enroll_password_owner', { p_user: owner.id }), 'Enroll the isolated owner through the project RPC'), true)
  const directAuth = createClient(api.href, publicKey, options)
  const directSession = await ok(directAuth.auth.signInWithPassword({ email: owner.email, password }), 'Direct password provider authentication')
  assert.equal(directSession.user.id, owner.id)
  assert.equal(await ok(directAuth.rpc('owner_password_assured', { uid: owner.id }), 'Direct owner assurance guard before the application session'), false)
  await ok(directAuth.auth.signOut(), 'End readiness Auth session')

  phase = 'start Cloudflare Workerd'
  const build = join(root, 'dist', 'server')
  const source = JSON.parse(readFileSync(join(build, 'wrangler.json'), 'utf8'))
  const configPath = join(temp.path, 'wrangler.json')
  const config = { name: 'heba-learning-acceptance', main: join(build, source.main), rules: source.rules,
    compatibility_date: source.compatibility_date, compatibility_flags: source.compatibility_flags,
    assets: { ...source.assets, directory: join(build, source.assets.directory) } }
  writeFileSync(configPath, JSON.stringify(config))
  const { workerOptions } = unstable_getMiniflareWorkerOptions(configPath, undefined, { envFiles: [] })
  delete workerOptions.modulesRules
  const modules = [config.main, ...readdirSync(build, { recursive: true }).filter(name => /\.[cm]?js$/.test(name) && join(build, name) !== config.main).map(name => join(build, name))]
    .map(path => ({ type: 'ESModule', path }))
  server = new Miniflare(convertV4MiniflareOptions({
    workers: [{ ...workerOptions, name: config.name, modules, modulesRoot: build, bindings: {
      NEXT_PUBLIC_SUPABASE_URL: api.origin, NEXT_PUBLIC_SUPABASE_ANON_KEY: publicKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey,
      NEXT_PUBLIC_SITE_URL: 'https://127.0.0.1:3170', OWNER_ADMIN_EMAIL: owner.email, HEBA_DEPLOYMENT_ENV: 'staging', HEBA_COST_MODE: 'free',
      STAGING_ACCESS_USER: httpCredentials.username, STAGING_ACCESS_PASSWORD: httpCredentials.password,
    } }], rootPath: build, host: '127.0.0.1', port: 3170, https: true,
  }))
  const base = await server.ready
  assert.equal((await server.dispatchFetch(new URL('/', base))).status, 401)
  browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-certificate-errors'] })
  if (process.env.HEBA_CUSTOMER_JOURNEY === '1') {
    phase = 'customer booking, checkout and lesson'
    const courseId = crypto.randomUUID()
    fixtureSql('Seed a published course in the disposable catalog', `
      with product as (
        insert into public.products(type,slug,title,price,currency,is_published)
          values ('course','${courseSlug}','${courseTitle}',25,'EGP',true) returning id
      ), course as (
        insert into public.courses(id,product_id,slug,title,is_published)
          select ${fixtureId(courseId)},id,'${courseSlug}','${courseTitle}',true from product returning id
      ), module as (
        insert into public.course_modules(course_id,title) select id,'وحدة الاختبار' from course returning id
      )
      insert into public.course_lessons(module_id,title,description)
        select id,'${publicLesson}','${freeText}' from module;`)
    await checkCustomerJourney(browser, base, { id: courseId })
  } else {
  const ownerContext = await appContext(browser, base)
  admin = await ownerContext.newPage()
  admin.on('response', response => {
    if (response.request().method() !== 'GET' || response.status() >= 400) {
      const url = new URL(response.url())
      diagnostics.push(`${response.request().method()} ${url.origin === base.origin ? url.pathname : url.origin} ${response.status()}`)
    }
  })
  admin.on('requestfailed', request => diagnostics.push(`${request.method()} ${new URL(request.url()).origin} ${request.failure()?.errorText}`))
  admin.on('pageerror', error => diagnostics.push(`${error.name}: ${error.message}`))
  admin.on('console', entry => {
    if (entry.type() === 'error' && !entry.text().startsWith('Failed to load resource')) diagnostics.push(`Console: ${entry.text().slice(0, 350)}`)
  })
  phase = 'owner browser sign-in and course creation'
  await admin.goto(new URL('/auth/admin?redirect=%2Fadmin%2Fcourses', base).href)
  await admin.locator('[name=password]').fill(password)
  await admin.getByRole('button', { name: 'دخول لوحة الإدارة' }).click()
  await admin.waitForURL(current => current.pathname === '/admin/courses', { timeout: 30_000 })
  assert.equal(fixtureSql('Read the bound owner application session', `select count(*) from public.admin_sessions
    where user_id=${fixtureId(owner.id)} and password_verified_at is not null and auth_session_id is not null and revoked_at is null;`), '1')
  console.log('PASS owner: browser sign-in created a verified, bound Admin session.')
  phase = 'course creation in the owner browser'
  await openEditor(admin, base, 'courses', courseTitle, courseSlug)
  const course = await ok(service.from('courses').select('id,product_id').eq('slug', courseSlug).single(), 'Read stored course')
  setupCover(course.id, course.product_id, 'course', assetId)

  phase = 'course curriculum, private file upload and review'
  await admin.goto(new URL(`/admin/courses/${course.id}/curriculum`, base).href)
  await admin.getByRole('textbox', { name: /وحدة جديدة/ }).fill('المحور التجريبي')
  await admin.getByRole('button', { name: 'إضافة وحدة', exact: true }).click()
  await expect(admin.getByText('أُضيفت الوحدة.', { exact: true })).toBeVisible({ timeout: 30_000 })
  await admin.reload()
  await installLesson(admin, publicLesson, freeText, true)
  let lessonRow, lesson, resourceReview, resourcePath
  if (!mobileScope) {
    lessonRow = await installLesson(admin, memberLesson, memberText, false)
    await uploadFile(lessonRow.locator('form').filter({ has: admin.getByText('إضافة مورد للدرس', { exact: true }) }), 'ملف الدرس التجريبي')
    lesson = await ok(service.from('course_lessons').select('id,lesson_resources(id,title,kind,archived_at)').eq('title', memberLesson).single(), 'Read persisted lesson and resource relationship after upload')
    assert.equal(lesson.lesson_resources.length, 1)
    const resource = lesson.lesson_resources[0]
    assert.equal(resource.title, 'ملف الدرس التجريبي')
    console.log('PASS course: draft, lesson edits and the Storage upload persist in PostgREST.')
    phase = 'refresh the curriculum and preview the uploaded PDF'
    await admin.goto(new URL(`/admin/courses/${course.id}/curriculum?review=1`, base).href)
    await expect(admin.getByRole('heading', { name: `منهج: ${courseTitle}` })).toBeVisible({ timeout: 10_000 })
    const resourceRow = admin.getByRole('region', { name: 'موارد الدرس الحالية' }).filter({ hasText: 'ملف الدرس التجريبي' })
    resourceReview = await resourceRow.getByRole('link', { name: 'تنزيل للمراجعة' }).getAttribute('href')
    await checkFile(ownerContext, base, resourceReview)
    resourcePath = `/dashboard/courses/resources/${resource.id}/download`
  }

  const videos = []
  const formats = mobileScope ? additionalVideos : [{ format: 'webm', mimeType: 'video/webm', title: memberLesson }, ...additionalVideos]
  for (const { format, mimeType, title } of formats) {
    phase = `upload and play the saved ${format} in owner preview`
    const bytes = format === 'webm' ? await createTestVideo(ownerContext)
      : readFileSync(new URL(`../tests/fixtures/learning/lesson-h264.${format}`, import.meta.url))
    const row = format === 'webm' ? lessonRow : await installLesson(admin, title, memberText, false)
    await admin.goto(new URL(`/admin/courses/${course.id}/curriculum?upload=${format}`, base).href)
    await uploadFile(row.locator('form').filter({ has: admin.getByText('فيديو الدرس حتى 50MB', { exact: true }) }),
      title, { name: `lesson-acceptance.${format}`, mimeType, buffer: bytes })
    const stored = await ok(service.from('course_lessons').select('id,video_path').eq('title', title).single(), 'Read bound video')
    assert.ok(stored.video_path.endsWith(`.${format}`))
    await admin.goto(new URL(`/admin/courses/${course.id}/curriculum?review=${format}`, base).href)
    await row.getByText('نص الدرس ومعاينته', { exact: true }).click()
    await row.getByRole('button', { name: 'معاينة الفيديو المحفوظ' }).click()
    const review = `/admin/delivery/preview/lesson-video/${stored.id}/${stored.id}`
    const path = `/dashboard/courses/lessons/${stored.id}/video`
    await playVideo(row.locator('video'), base, review, format)
    videos.push({ format, title, mimeType, bytes, path, review, storagePath: stored.video_path })
    console.log(`PASS owner: saved ${format} decodes and plays in private preview.`)
  }

  if (mobileScope) {
    phase = 'owner publication for mobile playback'
    await admin.goto(new URL('/admin/courses', base).href)
    const row = admin.getByRole('row').filter({ hasText: courseSlug })
    await row.getByRole('button', { name: 'نشر', exact: true }).click()
    await expect(row.getByRole('button', { name: 'إخفاء', exact: true })).toBeVisible({ timeout: 30_000 })
    const guest = await appContext(browser, base)
    const published = await guest.newPage()
    await published.goto(new URL(`/courses/${courseSlug}`, base).href)
    await expect(published.getByRole('heading', { name: courseTitle })).toBeVisible()
    assert.ok(!(await published.content()).includes(memberText))
    await guest.close()

    const { context: nonmember } = await loginCustomer(browser, base, outsider)
    const profiles = [['Pixel 7', browser], ['Galaxy Tab S9', browser]]
    if (process.env.HEBA_WEBKIT_ACCEPTANCE === '1') {
      safariEngine = await webkit.launch()
      profiles.push(['iPhone 15', safariEngine], ['iPad (gen 11)', safariEngine])
    }
    for (const [profile, engine] of profiles) {
      for (const video of videos.filter(item => item.format !== 'webm')) {
        phase = `mobile playback and seeking on ${profile}, ${video.format}`
        await checkMobileVideo(engine, base, course, video, profile, nonmember)
      }
    }
    await nonmember.close()
  } else {
  phase = 'book creation, protected upload and private review'
  await openEditor(admin, base, 'books', bookTitle, bookSlug)
  const book = await ok(service.from('books').select('id,product_id').eq('slug', bookSlug).single(), 'Read stored book')
  setupCover(book.id, book.product_id, 'book', assetId)
  const bookRow = admin.getByRole('row').filter({ hasText: bookSlug })
  await bookRow.getByRole('button', { name: 'الملفات والتسليم' }).click()
  const bookDialog = admin.getByRole('dialog', { name: /ملفات وتسليم/ })
  await uploadFile(bookDialog.locator('form'), 'إصدار الكتاب التجريبي')
  await admin.reload()
  await bookRow.getByRole('button', { name: 'الملفات والتسليم' }).click()
  const bookReview = await bookDialog.locator('li').filter({ hasText: 'إصدار PDF' }).getByRole('link', { name: 'تنزيل للمراجعة' }).getAttribute('href')
  await checkFile(ownerContext, base, bookReview)
  await bookDialog.locator('[name=version]').fill('1.1')
  await uploadFile(bookDialog.locator('form'), 'إصدار EPUB التجريبي', epubUpload)
  const storedEpub = await ok(service.from('book_files').select('storage_path').eq('book_id', book.id).eq('format', 'epub').is('archived_at', null).single(), 'Read bound EPUB')
  assert.match(storedEpub.storage_path, /\.epub$/)
  await admin.goto(new URL('/admin/books?review=epub', base).href)
  await bookRow.getByRole('button', { name: 'الملفات والتسليم' }).click()
  const epubReview = await bookDialog.locator('li').filter({ hasText: 'إصدار EPUB' }).getByRole('link', { name: 'تنزيل للمراجعة' }).getAttribute('href')
  await checkFile(ownerContext, base, epubReview, epubUpload.buffer)
  const bookPath = `/dashboard/books/${bookSlug}/download?format=pdf`
  const epubPath = `/dashboard/books/${bookSlug}/download?format=epub`
  console.log('PASS owner: EPUB persisted and private review returned the original EPUB bytes.')

  phase = 'private draft and owner publication'
  const publicContext = await appContext(browser, base)
  const visitorPage = await publicContext.newPage()
  for (const [path, title] of [[`/courses/${courseSlug}`, courseTitle], [`/books/${bookSlug}`, bookTitle]]) {
    const response = await publicContext.request.get(new URL(path, base).href)
    const html = await response.text()
    // The course route streams its shell before notFound. Verify the draft really is absent from the response.
    assert.ok(response.status() === 404 || (response.status() === 200 && html.includes('NEXT_HTTP_ERROR_FALLBACK;404')), path)
    assert.ok(!html.includes(title), 'Draft title must never appear in the guest response')
    assert.ok(!html.includes(freeText) && !html.includes(memberText), 'Draft lesson text must never appear in the guest response')
  }
  for (const [category, slug] of [['courses', courseSlug], ['books', bookSlug]]) {
    await admin.goto(new URL(`/admin/${category}`, base).href)
    const row = admin.getByRole('row').filter({ hasText: slug })
    await row.getByRole('button', { name: 'تعديل وإدارة' }).click()
    await admin.getByText('معاينة البيانات المحفوظة', { exact: true }).click()
    await expect(admin.getByRole('dialog').getByText(/عنوان فرعي للاختبار/).first()).toBeVisible()
    await admin.reload()
    await row.getByRole('button', { name: 'نشر', exact: true }).click()
    await expect(row.getByRole('button', { name: 'إخفاء', exact: true })).toBeVisible({ timeout: 30_000 })
  }
  const guestApi = createClient(api.href, publicKey, options)
  for (const [table, slug] of [['courses', courseSlug], ['books', bookSlug]]) {
    const published = await ok(guestApi.from(table).select('is_published, products!inner(is_published,archived_at)')
      .eq('slug', slug).eq('is_published', true).eq('products.is_published', true).is('products.archived_at', null)
      .single(), `Guest PostgREST publication for ${table}`)
    assert.equal(published.is_published, true)
  }
  console.log('PASS owner publication: both saved titles are visible in ordinary guest PostgREST.')
  phase = 'publish to the ordinary guest browser'
  await visitorPage.goto(new URL(`/courses/${courseSlug}`, base).href)
  await expect(visitorPage.getByRole('heading', { name: courseTitle })).toBeVisible()
  await expect(visitorPage.getByText(freeText, { exact: true })).toBeVisible()
  await expect(visitorPage.getByText(memberLesson, { exact: true })).toBeVisible()
  assert.ok(!(await visitorPage.content()).includes(memberText))
  await visitorPage.goto(new URL(`/books/${bookSlug}`, base).href)
  await expect(visitorPage.getByRole('heading', { name: bookTitle })).toBeVisible()

  phase = 'real member and non-entitled user browser sign-ins and checks'
  fixtureSql('Grant isolated access', `begin;
    insert into public.course_enrollments(user_id,course_id) values (${fixtureId(learner.id)},${fixtureId(course.id)});
    insert into public.book_access(user_id,book_id) values (${fixtureId(learner.id)},${fixtureId(book.id)});
    commit;`)
  const member = await loginCustomer(browser, base, learner)
  const stranger = await loginCustomer(browser, base, outsider)
  await member.page.goto(new URL('/dashboard/books', base).href)
  await expect(member.page.getByRole('link', { name: 'تحميل PDF' })).toHaveAttribute('href', bookPath)
  const epubLink = member.page.getByRole('link', { name: 'تحميل EPUB' })
  await expect(epubLink).toHaveAttribute('href', epubPath)
  const [download] = await Promise.all([member.page.waitForEvent('download'), epubLink.click()])
  assert.match(download.suggestedFilename(), /\.epub$/)
  assert.deepEqual(readFileSync(await download.path()), epubUpload.buffer)
  await member.page.goto(new URL(`/dashboard/courses/${courseSlug}/learn`, base).href)
  for (const video of videos) {
    phase = `entitled playback and guest denial for ${video.format}`
    await member.page.getByRole('button', { name: new RegExp(video.title) }).click()
    await expect(member.page.getByText(memberText, { exact: true })).toBeVisible()
    await playVideo(member.page.locator('video'), base, video.path, video.format)
    const url = new URL(video.path, base).href
    const partial = await member.context.request.get(url, { headers: { Range: 'bytes=0-31' }, maxRedirects: 0 })
    assert.equal(partial.status(), 206)
    assert.equal(partial.headers()['content-type'], video.mimeType)
    assert.equal(partial.headers()['content-range'], `bytes 0-31/${video.bytes.length}`)
    assert.match(partial.headers()['cache-control'], /no-store/)
    assert.equal(partial.headers().location, undefined)
    assert.deepEqual(await partial.body(), video.bytes.subarray(0, 32))
    if (video.format === 'mov') {
      const alternate = await member.context.request.get(`${url}?playback=mp4`, { headers: { Range: 'bytes=0-1' }, maxRedirects: 0 })
      assert.equal(alternate.status(), 206)
      assert.equal(alternate.headers()['content-type'], 'video/mp4')
      assert.deepEqual(await alternate.body(), video.bytes.subarray(0, 2))
    }
    for (const deniedContext of [stranger.context, publicContext]) {
      const denied = await deniedContext.request.get(url, { headers: { Range: 'bytes=0-31' }, maxRedirects: 0 })
      assert.ok([302, 307, 401, 403].includes(denied.status()))
    }
    fixtureSql('Revoke the grant while the real admission remains active',
      `delete from public.course_enrollments where user_id=${fixtureId(learner.id)} and course_id=${fixtureId(course.id)};`)
    assert.equal((await member.context.request.get(url, { headers: { Range: 'bytes=0-31' } })).status(), 403)
    fixtureSql('Restore isolated access for the remaining cases',
      `insert into public.course_enrollments(user_id,course_id) values (${fixtureId(learner.id)},${fixtureId(course.id)});`)
    console.log(`PASS member: ${video.format} plays and streams private byte ranges, with guest, nonmember and revoked-access denial.`)
  }
  await member.page.getByRole('button', { name: new RegExp(memberLesson) }).click()
  await member.page.getByRole('tab', { name: /الملفات/ }).click()
  await expect(member.page.getByText('ملف الدرس التجريبي', { exact: true })).toBeVisible()
  for (const [path, bytes] of [[bookPath, pdf], [epubPath, epubUpload.buffer], [resourcePath, pdf]]) {
    await checkFile(member.context, base, path, bytes)
    assert.equal((await stranger.context.request.get(new URL(path, base).href, { maxRedirects: 0 })).status(), 403)
    const guest = await publicContext.request.get(new URL(path, base).href, { maxRedirects: 0 })
    assert.ok([302, 307, 401].includes(guest.status()))
  }
  for (const path of [bookReview, epubReview, resourceReview, ...videos.map(video => video.review)]) {
    assert.notEqual((await member.context.request.get(new URL(path, base).href, { maxRedirects: 0 })).status(), 200)
  }

  const strangerApi = createClient(api.href, publicKey, options)
  await ok(strangerApi.auth.signInWithPassword({ email: outsider.email, password }), 'Authenticate outsider to Data API')
  for (const [bucket, path] of [['protected-books', storedEpub.storage_path], ...videos.map(video => ['course-videos', video.storagePath])]) {
    assert.ok((await strangerApi.storage.from(bucket).download(path)).error, 'Private object must not be readable from Storage')
  }
  const rawLessons = await ok(strangerApi.from('course_lessons').select('description,video_path').eq('id', lesson.id), 'Check private lesson RLS')
  assert.deepEqual(rawLessons, [])
  const outline = await ok(strangerApi.from('published_course_lessons').select('title,preview_text').eq('id', lesson.id).single(), 'Check public outline projection')
  assert.equal(outline.preview_text, null)

  phase = 'unlisting continuity and entitlement revocation'
  await admin.goto(new URL('/admin/courses', base).href)
  await admin.getByRole('row').filter({ hasText: courseSlug }).getByRole('button', { name: 'إخفاء', exact: true }).click()
  await expect(admin.getByRole('row').filter({ hasText: courseSlug }).getByRole('button', { name: 'نشر', exact: true })).toBeVisible({ timeout: 30_000 })
  await member.page.reload()
  await expect(member.page.getByText(memberLesson, { exact: true }).first()).toBeVisible()
  await checkFile(member.context, base, resourcePath)
  fixtureSql('Revoke isolated access', `begin;
    delete from public.course_enrollments where user_id=${fixtureId(learner.id)} and course_id=${fixtureId(course.id)};
    delete from public.book_access where user_id=${fixtureId(learner.id)} and book_id=${fixtureId(book.id)};
    commit;`)
  for (const path of [resourcePath, bookPath, epubPath]) assert.equal((await member.context.request.get(new URL(path, base).href)).status(), 403)
  console.log('PASS Workerd: EPUB download, WebM/MP4/MOV playback, protected ranges, direct Storage denial and revocation.')
  }
  }
} catch (error) {
  let message = String(error.message)
  if (admin) {
    const notices = await admin.locator('[role=alert],form p.font-medium').allTextContents().catch(() => [])
    message += '\nNotices: ' + notices.filter(Boolean).slice(-5).join(' | ')
    message += '\nBrowser: ' + diagnostics.slice(-16).join(' | ')
    message += '\nAdmin decision: ' + fixtureSql('Read temporary security event reason', `select concat_ws(':',event,outcome,meta->>'reason') from public.admin_security_events order by created_at desc limit 4;
      select 'request guard rows=' || count(*) from public.admin_login_throttles;
      select 'account guard rows=' || count(*) from public.admin_account_attempts;`)
  }
  for (const secret of [password, httpCredentials.password, stageAuthorization, publicKey, serviceKey]) message = message.replaceAll(secret, '[masked]')
  console.error(`FAILED during ${phase}: ${message}`)
  process.exitCode = 1
} finally {
  await safariEngine?.close()
  await browser?.close()
  await server?.dispose()
  temp.remove()
}
