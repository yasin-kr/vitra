import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { draftId, initialDay } from '../src/weekly/model'

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' })

const art = readFileSync('public/assets/geyik-thumb.webp')
const edition = { monday: '2026-12-21', title: 'Deneme' }
const file = { version: 1 as const, art: 'data:image/webp;base64,' + art.toString('base64') }
const weekly = './?sayfa=haftalik'

// Control the same-origin HTTP Date independently of the player's clock.
async function feed(page: Page, published = true) {
  const id = await draftId({ ...file, ...edition })
  const weeks = published ? [{ id, ...edition }] : []
  const server = { date: 'Wed, 23 Dec 2026 12:00:00 GMT', images: 0 }
  await page.route(/\/weekly\/index\.json(?:\?|$)/, (route) =>
    route.fulfill({ json: weeks, headers: { date: server.date } }),
  )
  await page.route(
    (url) => url.pathname.endsWith('/weekly/' + id + '.webp'),
    (route) => {
      server.images++
      return route.fulfill({ contentType: 'image/webp', body: art })
    },
  )
  return server
}

async function preview(page: Page, monday: string, title: string) {
  await page.goto('./?sayfa=atolye')
  const draft = { ...file, monday, title }
  await page.locator('#week-import').setInputFiles({
    name: 'prova.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(draft)),
  })
  await expect(page.locator('#studio-date')).toHaveAttribute('datetime', monday)
  await expect(page.locator('#studio-title')).toHaveText(title)
  await expect(page.locator('#studio-export')).toBeDisabled()
  await page.locator('#studio-play').click()
  await expect(page.locator('#week-view')).toHaveAttribute('data-preview', 'true')
}

async function checkDays(page: Page, open: number) {
  for (let day = 0; day < 7; day++) {
    const button = page.locator('#week-day-' + day)
    await expect(button).toBeEnabled({ enabled: day < open })
  }
}

async function fit(page: Page, day: number, id: number) {
  const piece = page.locator('.day-piece[data-piece="' + id + '"]')
  const turns = initialDay(day).rotation[id]
  for (let left = -turns; left > 0; left--) await piece.press('Enter')
  await expect(piece).toHaveAttribute('data-turns', '0')
  await page.locator('.day-socket[data-piece="' + id + '"]').press('Enter')
}

test('Atölye gelecekteki haftanın yedi gününü açar, ilk günün çözümü özel kalır', async ({
  page,
}) => {
  await feed(page, false)
  const title = 'Yalnızca Atölye'
  const uploads: string[] = []
  page.on('request', (request) => {
    if (request.postDataBuffer()?.length || request.url().includes(encodeURIComponent(title)))
      uploads.push(request.url())
  })
  await preview(page, '2099-01-05', title)
  await checkDays(page, 7)
  await page.locator('#week-day-0').click()
  await expect(page.locator('#day-board')).toBeVisible()
  await expect(page.locator('.day-socket')).toHaveCount(6)
  for (let id = 0; id < 6; id++) await fit(page, 0, id)
  await page.locator('#day-continue').click()
  await expect(page.locator('#week-view')).toHaveAttribute('data-completed', '1')
  await expect(page.locator('#week-day-0')).toBeDisabled()
  await expect(page.locator('#week-day-0')).toHaveAttribute('data-complete', 'true')
  await expect(page.locator('#week-day-1')).toBeEnabled()
  await page.locator('#week-studio').click()
  await expect(page.locator('#studio-day-0')).toHaveAttribute('data-solved', 'true')
  await expect(page.locator('#studio-approve')).toBeDisabled()
  await expect(page.locator('#studio-export')).toBeDisabled()
  await page.goto(weekly)
  await expect(page.locator('#weekly-empty')).toBeVisible()
  await expect(page.locator('body')).not.toContainText(title)
  await expect(page.locator('#week-view, #studio-play, #week-studio')).toHaveCount(0)
  expect(uploads).toEqual([])
})

test('Çarşamba üç gün oynanır, ipucu ve yerleşim aynı haftanın provasına taşınmaz', async ({
  page,
}) => {
  await feed(page)
  await page.goto('./')
  await page.locator('#weekly-link').click()
  await expect(page.locator('#week-view')).toHaveAttribute('data-preview', 'false')
  await checkDays(page, 3)
  await expect(page.locator('#week-title, #week-studio')).toHaveCount(0)
  await page.locator('#week-play').click()
  await expect(page.locator('#day-board h1')).toHaveText('3. Gün')
  const hint = page.locator('#day-hint')
  await expect(hint).toHaveAttribute('data-count', '3')
  await hint.click()
  await expect(hint).toHaveAttribute('data-count', '2')
  await expect(page.locator('.day-piece.guided')).toHaveAttribute('data-piece', '0')
  await expect(page.locator('.day-socket.guided')).toHaveAttribute('data-piece', '0')
  await fit(page, 2, 0)
  const placed = page.locator('.day-placed[data-piece="0"]')
  await expect(placed).toBeVisible()
  await page.locator('#week-return').click()
  await expect(page.locator('#week-view')).toHaveAttribute('data-completed', '0')
  await preview(page, edition.monday, edition.title)
  await checkDays(page, 7)
  await page.locator('#week-day-2').click()
  await expect(hint).toHaveAttribute('data-count', '3')
  await expect(page.locator('.day-placed')).toHaveCount(0)
  await page.goto(weekly)
  await page.locator('#week-day-2').click()
  await expect(hint).toHaveAttribute('data-count', '2')
  await expect(placed).toBeVisible()
})

test('Cihaz ileri alınsa bile eser İstanbul’da pazartesi başlamadan indirilmez', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'))
  const server = await feed(page)
  server.date = 'Sun, 20 Dec 2026 20:55:00 GMT'
  await page.goto(weekly)
  await expect(page.locator('#weekly-empty')).toBeVisible()
  await expect(page.locator('body')).not.toContainText(edition.title)
  expect(server.images).toBe(0)
  server.date = 'Sun, 20 Dec 2026 21:05:00 GMT'
  await page.reload()
  await expect(page.locator('#week-view')).toHaveAttribute('data-preview', 'false')
  await checkDays(page, 1)
  await page.locator('#week-day-0').click()
  await expect(page.locator('#day-board')).toBeVisible()
  await expect.poll(() => server.images).toBeGreaterThan(0)
})

test('Görsel yüklenmezse boş oyun açılmaz ve tekrar denenebilir', async ({ page }) => {
  await feed(page)
  await page.route(/\/weekly\/.*\.webp$/, (route) => route.abort(), { times: 1 })
  await page.goto(weekly)
  const retry = page.getByRole('button', { name: 'Tekrar dene' })
  await expect(retry).toBeVisible()
  await expect(page.locator('#day-board, #week-view')).toHaveCount(0)
  await retry.click()
  await expect(page.locator('#week-view')).toBeVisible()
  await checkDays(page, 3)
})
