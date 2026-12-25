import { expect, test, type Page } from '@playwright/test'
import { fresh, profileKey } from '../src/progress'
import { names } from '../src/collection'
import { maps } from '../src/core/maps'
const act = (page: Page, name: string) => page.locator(`[data-do="${name}"]:visible`).last().click()
const btn = (page: Page, attr: string, id: number) =>
  page.locator(`[data-${attr}="${id}"]:visible`).last().click()
const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(name + '.png') })

test('six arenas with skills, every outfit purchase and local progress reset', async ({
  page,
  context,
}) => {
  test.setTimeout(120000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.locator('#offline')).toContainText('Sẵn sàng')
  // Seed only the wallet for this separate shop test. Campaign earns its own coins in campaign.spec.ts.
  await page.evaluate(
    ([k, v]) => localStorage.setItem(k, v),
    [profileKey, JSON.stringify({ ...fresh(), coins: 1200 })],
  )
  await context.setOffline(true)
  await page.reload()
  await btn(page, 'tab', 0)
  await shot(page, 'shop')
  for (const skin of [1, 2])
    for (const hero of [0, 1, 2, 3]) {
      await btn(page, 'person', hero)
      await btn(page, 'skin', skin)
      await act(page, 'buy')
      await act(page, 'confirm')
      await expect(page.locator('.worn')).toHaveText('Đang mặc')
    }
  await expect(page.locator('.purse b')).toHaveText('0')
  await act(page, 'back')
  await page.reload()
  await btn(page, 'tab', 1)
  for (let i = 0; i < 4; i++) {
    await btn(page, 'person', i)
    await expect(page.locator('.model i')).toHaveCSS(
      'background-image',
      new RegExp('hero' + i + '-2.webp'),
    )
    if (i % 2 === 0) {
      await btn(page, 'skin', 1)
      await act(page, 'wear')
    }
  }
  await act(page, 'back')
  await page.reload()
  for (const [i, m] of maps.entries()) {
    await act(page, 'select')
    const h = i % 4
    await btn(page, 'hero', h)
    await act(page, 'stages')
    await btn(page, 'stage', i)
    await expect(page.locator('.summary b')).toContainText(m.name)
    if (!i) await shot(page, 'maps')
    await act(page, 'start')
    await expect(page.locator('#arena canvas')).toBeVisible()
    await expect(page.locator('.bio strong')).toHaveText(names[h])
    await expect(page.locator('.bio i')).toHaveCSS('background-image', /costumes.webp/)
    await page.keyboard.press('q')
    await expect(page.locator('#skill-q small')).toHaveText(/\d+s/)
    await page.keyboard.press('Space')
    await page.keyboard.down('d')
    await page.waitForTimeout(230)
    await page.keyboard.up('d')
    await shot(page, 'arena' + i)
    await page.keyboard.press('Escape')
    const frozen = await page.locator('#skill-q small').textContent()
    const timer = await page.locator('#time').textContent()
    if (!i) await page.waitForTimeout(1200)
    expect(await page.locator('#skill-q small').textContent()).toBe(frozen)
    expect(await page.locator('#time').textContent()).toBe(timer)
    await act(page, 'home')
  }
  await act(page, 'help')
  await act(page, 'erase')
  await act(page, 'close')
  const profile = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), profileKey)
  expect((await profile()).equipped).toEqual([1, 2, 1, 2])
  await act(page, 'help')
  await act(page, 'erase')
  await act(page, 'clear')
  await page.reload()
  expect(await profile()).toEqual(fresh())
  expect(errors).toEqual([])
})

test('mouse attacks, charge, pause in flight, reload and weapon swap', async ({ page }) => {
  await page.goto('/')
  await act(page, 'adventure')
  await btn(page, 'hero', 1)
  await act(page, 'stages')
  await shot(page, 'levels')
  await act(page, 'start')
  await expect(page.locator('#board canvas')).toBeVisible()
  const r = (await page.locator('#board').boundingBox())!
  await page.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.5)
  await page.mouse.down({ button: 'right' })
  await expect(page.locator('#alt')).toContainText('Tích lực')
  await expect(page.locator('#alt')).toContainText('Đòn phụ · 5s')
  await page.mouse.up({ button: 'right' })
  await page.keyboard.press('g')
  await expect(page.locator('.gun.active strong')).toHaveText('Song Tia')
  await page.mouse.down()
  await expect(page.locator('.gun.active small')).not.toHaveText('36 / 144')
  await page.mouse.up()
  await page.keyboard.press('r')
  await expect(page.locator('.gun.active small')).toContainText('Nạp')
  await page.keyboard.press('Escape')
  const before = await page.locator('#hud').textContent()
  const pixels = await page.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL())
  await page.waitForTimeout(1450)
  expect(await page.locator('#hud').textContent()).toBe(before)
  expect(await page.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL())).toEqual(
    pixels,
  )
  await act(page, 'close')
  await page.keyboard.press('1')
  await expect(page.locator('.gun.active strong')).toHaveText('Súng Sao')
  await page.keyboard.press('2')
  await expect(page.locator('.gun.active small')).not.toContainText('Nạp')
  await page.keyboard.press('q')
  await page.mouse.move(r.x + r.width * 0.77, r.y + r.height * 0.5)
  await page.mouse.down({ button: 'right' })
  await expect(page.locator('#alt')).toContainText('Đòn phụ · 6s')
  await page.mouse.up({ button: 'right' })
  await shot(page, 'combat')
})
