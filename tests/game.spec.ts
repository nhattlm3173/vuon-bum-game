import { expect, test, type Page } from '@playwright/test'

const action = (page: Page, name: string) => page.locator(`[data-do="${name}"]:visible`).last().click()
const shot = (page: Page, name: string) =>
  page.screenshot({ path: test.info().outputPath(name + '.png') })

// Drive a production build via the keyboard. Control only elapsed wall time
// and initial randomness in the isolated test page. No access to game state.
async function seedReplay(page: Page, seed: number) {
  await page.evaluate((seed) => {
    const rand = Math.random
    let calls = 0
    Math.random = () => {
      if (++calls === 3) {
        Math.random = rand
        return seed / 2 ** 32
      }
      return rand()
    }
    let now = performance.now()
    performance.now = () => now
    Object.assign(window, {
      advanceClock: (ms: number) => {
        now += ms
      },
    })
    document.querySelector<HTMLButtonElement>('#overlay [data-do=start]')!.click()
  }, seed)
}
async function advance(page: Page, ms: number) {
  await page.evaluate(async (ms) => {
    const clock = window as Window & typeof globalThis & { advanceClock: (ms: number) => void }
    while (ms > 0) {
      const delta = Math.min(ms, 125)
      clock.advanceClock(delta)
      await new Promise(requestAnimationFrame)
      ms -= delta
    }
    await new Promise(requestAnimationFrame)
  }, ms)
}

test('offline cold start, keyboard win, replay and elimination', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (req) => {
    // Phaser decodes the five local textures via same-origin blob URLs.
    if (new URL(req.url()).origin !== test.info().project.use.baseURL) errors.push(req.url())
  })
  await page.goto('/')
  await expect(page.locator('#offline')).toContainText('Sẵn sàng')
  await shot(page, 'menu')
  await context.setOffline(true)
  await page.reload()
  await action(page, 'select')
  await shot(page, 'selection')
  await action(page, 'stages')
  await action(page, 'start')
  await expect(page.locator('#arena canvas')).toBeVisible()
  await page.keyboard.down('ArrowRight')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.locator('.pause')).toBeVisible()
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(page.locator('.pause')).toBeHidden()
  await action(page, 'pause')

  await seedReplay(page, 186)
  const kb = page.keyboard
  await kb.down('d')
  await advance(page, 1000)
  await kb.up('d')
  await kb.down('a')
  await kb.press('Space')
  await advance(page, 1000)
  await kb.up('a')
  await advance(page, 500)
  await shot(page, 'danger')
  await advance(page, 1000)
  await kb.down('d')
  await advance(page, 1000)
  await kb.up('d')
  await expect(page.locator('.stats b').first()).toHaveText('2')
  await kb.down('a')
  await kb.press('Space')
  await advance(page, 500)
  await kb.press('Space')
  await advance(page, 750)
  await kb.up('a')
  await kb.down('s')
  await advance(page, 500)
  await kb.up('s')
  await advance(page, 375)
  await shot(page, 'chain')
  await advance(page, 375)
  await kb.down('w')
  await advance(page, 1000)
  await kb.up('w')
  await kb.down('d')
  await advance(page, 2500)
  await kb.up('d')
  await expect(page.locator('.stats b').last()).toHaveText('2')
  await kb.press('Space')
  await advance(page, 1500)
  await expect(page.locator('.result')).toContainText('Chiến thắng!')
  await page.waitForTimeout(750)
  await shot(page, 'win')
  await seedReplay(page, 15)
  await expect(page.locator('#time')).toHaveText('03:00')
  await expect(page.locator('.stats b').first()).toHaveText('1')
  await kb.press('Space')
  await advance(page, 2600)
  await expect(page.locator('#spectate')).toBeVisible()
  for (let i = 0; i < 36 && !(await page.locator('.result').isVisible()); ++i) await advance(page, 5100)
  await expect(page.locator('.result')).toContainText('Bạn đã thua')
  await action(page, 'home')
  await expect(page.locator('#menu')).toBeVisible()
  expect(errors).toEqual([])
})

test('all characters, small viewports and remapped controls persist', async ({ page }) => {
  await page.goto('/')
  await page.setViewportSize({ width: 640, height: 360 })
  await action(page, 'help')
  await expect(page.locator('.help .circle')).toBeInViewport({ ratio: 0.99 })
  await action(page, 'keys')
  await page.locator('[data-key=bomb]').click()
  await page.keyboard.press('b')
  await action(page, 'close')
  await expect(page.locator('.help kbd').nth(4)).toHaveText('B')
  await action(page, 'close')
  for (const [i, [width, height]] of [
    [1024, 600],
    [390, 844],
    [844, 390],
    [1280, 720],
  ].entries()) {
    await page.setViewportSize({ width, height })
    await action(page, 'select')
    await page.locator(`[data-hero="${i}"]`).click()
    await shot(page, 'cards' + width)
    await action(page, 'stages')
    await action(page, 'start')
    await expect(page.locator('#arena canvas')).toBeInViewport({ ratio: 0.99 })
    await shot(page, 'play' + width)
    await page.keyboard.press('Escape')
    await action(page, 'home')
  }
  await page.reload()
  await action(page, 'keys')
  await expect(page.locator('[data-key=bomb]')).toHaveText('B')
  await action(page, 'close')
  await action(page, 'select')
  await expect(page.locator('[data-hero="3"]')).toHaveAttribute('aria-pressed', 'true')
  await action(page, 'stages')
  await action(page, 'start')
  await expect(page.locator('#arena canvas')).toBeVisible()
  await page.keyboard.press('b')
  await expect(page.locator('#spectate')).toBeVisible()
})

test('corrupt preferences and a failed image download recover after reload', async ({
  page,
  context,
}) => {
  const path = '**/art/hero3.webp'
  await context.route(path, (route) => route.fulfill({ status: 503, body: 'Unavailable' }))
  await page.addInitScript(() => {
    localStorage.setItem(
      'vuon-bum:v1',
      JSON.stringify({
        hero: 1,
        keys: { up: ['KeyW'], left: 'KeyA', down: 'KeyS', right: 'KeyD', bomb: 'Space' },
      }),
    )
  })
  await page.goto('/')
  await expect(page.locator('#offline')).toContainText('Chưa lưu')
  await action(page, 'help')
  await expect(page.locator('.help kbd').first()).toHaveText('W')
  await action(page, 'close')
  await action(page, 'select')
  await action(page, 'stages')
  await action(page, 'start')
  await expect(page.locator('.error')).toBeVisible()
  await context.unroute(path)
  await page.keyboard.press('Escape')
  await expect(page.locator('.error')).toBeVisible()
  await action(page, 'reload')
  await expect(page.locator('#offline')).toContainText('Sẵn sàng')
  await action(page, 'select')
  await action(page, 'stages')
  await action(page, 'start')
  await expect(page.locator('#arena canvas')).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(1)
})
