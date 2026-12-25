import { expect, test, type Page } from '@playwright/test'
import LZString from 'lz-string'

// Made-up data in the shape of HoYoLAB's avatar/info response. Never paste a real one: this repo is public.
const FAKE_IMPORT = JSON.stringify({
  retcode: 0, message: 'OK',
  data: { avatar_list: [[1005, 0], [1310, 2], [1006, 1], [1303, 0], [1208, 0]].map(([id, rank]) => ({ id, rank, equip: {} })) },
})
const TEAM = ['Kafka', 'Firefly', 'Silver Wolf', 'Ruan Mei']

// A friend's plan as a v3 share link: Fu Xuan and Huohuo in team 1, placed on stage 2.
const FRIEND_LINK = '/#plan=' + LZString.compressToEncodedURIComponent(JSON.stringify({
  v: 3, p: 'p1', d: '4', r: ['1208', '1217'], f: null, st: { 2: 0 }, rt: {}, n: { 2: 'hello from a friend' }, o: { 0: '1208.1217' },
}))

let pageErrors: Error[]
test.beforeEach(async ({ page }) => {
  pageErrors = []
  page.on('pageerror', e => pageErrors.push(e))
  // Only the local site: no real spam check or feedback service.
  await page.route(url => url.hostname !== 'localhost', r => r.abort())
})
test.afterEach(() => expect(pageErrors).toEqual([]))

const spot = (page: Page, n: number, name: string) => page.getByRole('button', { name: `Team 1 spot ${n}: ${name}` })
const stage = (page: Page, id: string) => page.getByRole('article', { name: `Stage ${id}`, exact: true })

/** First visit: My characters opens by itself. Paste into the import box the way Safari does. */
async function importCharacters(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Show import steps' }).tap()
  await page.getByLabel('HoYoLAB response or scanner file').evaluate((box, text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
  }, FAKE_IMPORT)
  await expect(page.getByText('+5 added')).toBeVisible()
  await page.getByRole('button', { name: 'Replace', exact: true }).tap()
  await expect(page.getByText('Imported.')).toBeVisible()
  await expect(page.getByText('5 owned')).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).tap()
}

async function buildTeam(page: Page) {
  await page.getByRole('button', { name: 'Select team 1' }).tap()
  for (const [i, name] of TEAM.entries()) {
    await page.locator('.tile-grid').getByRole('button', { name }).tap()
    await expect(spot(page, i + 1, name)).toBeVisible()
  }
}

async function placeOnStage1(page: Page) {
  await page.getByRole('tab', { name: 'Stages' }).tap()
  await page.getByRole('button', { name: 'Select stage 1', exact: true }).tap()
  await expect(page.getByText('Choose a team for Stage 1')).toBeVisible()
  await page.getByRole('region', { name: 'Roster pool' }).getByRole('group', { name: 'Team 1' }).tap()
}

test('import characters, and they are still there after a reload', async ({ page }) => {
  await importCharacters(page)
  await page.reload()
  await expect(page.locator('.tile-grid').getByRole('button', { name: 'Firefly' })).toBeVisible()
  await expect(page.locator('.tile-grid').getByRole('button', { name: 'Fu Xuan' })).toBeVisible()
})

test('My characters starts with the list, and the import steps open on request', async ({ page }) => {
  await page.goto('/')
  const steps = page.getByText('Refresh the page, then click the')
  await expect(page.locator('.char-grid .portrait').first()).toBeInViewport()
  await expect(steps).toBeHidden()
  await page.getByRole('button', { name: 'Show import steps' }).tap()
  await expect(steps).toBeVisible()
  await expect(page.getByLabel('HoYoLAB response or scanner file')).toBeVisible()
  await page.getByRole('button', { name: 'Hide import steps' }).tap()
  await expect(steps).toBeHidden()
})

test('build a team and put it on a stage', async ({ page }) => {
  await importCharacters(page)
  await buildTeam(page)
  await expect(page.getByRole('tab', { name: 'Roster 4/24' })).toBeVisible()
  await placeOnStage1(page)
  for (const [i, name] of TEAM.entries()) await expect(stage(page, '1').getByRole('img', { name: `Stage 1 slot ${i + 1}: ${name}` })).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: 'Stages' }).tap()
  await expect(stage(page, '1').getByRole('img', { name: 'Stage 1 slot 1: Kafka' })).toBeVisible()
})

test('an extra stands in on one stage', async ({ page }) => {
  await importCharacters(page)
  await buildTeam(page)
  await page.getByRole('button', { name: '+ Add extras' }).tap()
  await page.getByRole('button', { name: 'Select extras' }).tap()
  await page.locator('.tile-grid').getByRole('button', { name: 'Fu Xuan' }).tap()
  await expect(page.getByRole('button', { name: 'Extras spot 1: Fu Xuan' })).toBeVisible()
  await placeOnStage1(page)
  await page.getByRole('button', { name: 'Roster ▲' }).tap()
  await page.getByRole('button', { name: 'Use Fu Xuan on a stage' }).tap()
  await stage(page, '1').getByRole('img', { name: 'Stage 1 slot 1: Kafka' }).tap()
  const standIn = stage(page, '1').getByRole('img', { name: 'Stage 1 slot 1: Fu Xuan' })
  await expect(standIn).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: 'Stages' }).tap()
  await expect(standIn).toBeVisible()
})

test("open a friend's share link, then go back to your own plan", async ({ page }) => {
  await importCharacters(page)
  await buildTeam(page)
  await page.goto(FRIEND_LINK) // Same tab, so only the address changes and the app reloads itself.
  await expect(page.getByText('Viewing a shared plan')).toBeVisible()
  await expect(spot(page, 1, 'Fu Xuan')).toBeVisible()
  await page.getByRole('tab', { name: 'Stages' }).tap()
  await expect(stage(page, '2').getByRole('img', { name: 'Stage 2 slot 2: Huohuo' })).toBeVisible()
  await expect(page.getByLabel('Note for stage 2')).toHaveValue('hello from a friend')
  await page.getByRole('button', { name: 'Back to my plan' }).tap()
  await page.getByRole('tab', { name: 'Roster' }).tap()
  await expect(spot(page, 1, 'Kafka')).toBeVisible()
})

test('text boxes are at least 16px, so Safari does not zoom in on them', async ({ page }) => {
  const check = async (where: string) => {
    const boxes = await page.locator('textarea, select, input:not([type=radio], [type=checkbox], [type=file])').evaluateAll(els =>
      els.map(el => ({ box: el.getAttribute('aria-label') ?? el.getAttribute('placeholder') ?? el.id, px: parseFloat(getComputedStyle(el).fontSize) })))
    expect(boxes.length, `text boxes on ${where}`).toBeGreaterThan(0)
    expect(boxes.filter(b => b.px < 16), `too small on ${where}`).toEqual([])
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Show import steps' }).tap()
  await expect(page.getByLabel('HoYoLAB response or scanner file')).toBeVisible()
  await check('My characters')
  await importCharacters(page)
  await buildTeam(page)
  await expect(page.getByLabel('Team 1 note')).toBeVisible()
  await page.getByRole('button', { name: 'Rename team 1' }).tap()
  await expect(page.getByLabel('Team 1 name')).toBeVisible()
  await check('Roster')
  await page.getByRole('button', { name: 'Send feedback' }).tap()
  await expect(page.locator('#fb-message')).toBeVisible()
  await check('Send feedback')
  await page.getByRole('button', { name: 'Close', exact: true }).tap()
  await placeOnStage1(page)
  await expect(page.getByLabel('Note for stage 1', { exact: true })).toBeVisible()
  await check('Stages')
})

test('the Roster drawer does not cover the footer links on Stages', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Done' }).tap()
  await page.getByRole('tab', { name: 'Stages' }).tap()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const drawer = page.getByRole('button', { name: 'Roster ▲' })
  await expect(drawer).toBeInViewport()
  const top = (await drawer.boundingBox())!.y
  for (const link of await page.locator('.foot .links > *').all()) {
    const box = (await link.boundingBox())!
    expect(box.y + box.height, await link.innerText()).toBeLessThanOrEqual(top)
  }
})

// PC sizes: the list is short enough there for a filter to shrink the pop-up.
for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
  test(`fast clicks on a filter in My characters never change who you own (${width}x${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await importCharacters(page)
    await page.getByRole('button', { name: 'My characters' }).click()
    const dialog = page.getByRole('dialog', { name: 'My characters' })
    const star = dialog.getByRole('button', { name: 'Filter 4-star' })
    const owned = () => dialog.locator('.portrait.owned').evaluateAll(els => els.map(el => el.getAttribute('aria-label')))
    const before = await owned()
    expect(before).toHaveLength(5)
    await dialog.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
    const top = (await star.boundingBox())!.y
    for (const scroll of [0, 9999]) {
      await dialog.evaluate((el, y) => { el.scrollTop = y }, scroll)
      await star.scrollIntoViewIfNeeded()
      // Two quick clicks on the same point, then find the button again, the way a person follows it.
      for (let i = 0; i < 4; i++) {
        const box = (await star.boundingBox())!
        if (!scroll) expect.soft(box.y, 'the button stays put').toBeCloseTo(top, 0)
        for (let n = 0; n < 2; n++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      }
      if (await star.getAttribute('aria-pressed') === 'true') await star.click()
      expect.soft(await owned(), `scroll ${scroll}`).toEqual(before)
    }
  })
}
