import { expect, test, type Page } from '@playwright/test'
import { createRun, levels, stepRun, weapons, type RunInput } from '../src/adventure'
import { HZ } from '../src/core'
import { drive } from './adventure-driver'

// Compute a playable route in the test process. Only plain commands cross
// the browser boundary. The page runs its own unmodified production bundle.
function route(level: number, hero: number) {
  const run = createRun(level, hero)
  const frames: (RunInput & {
    ticks: number
    tick: number
    energy: number
    hp: number
    goal: string
  })[] = []
  const fired = new Set<number>()
  while (!run.result && run.tick < 180 * HZ) {
    const input = drive(run)
    stepRun(run, input)
    // A held direction and pointer can drive several fixed steps in a
    // single frame. Never combine distinct presses or cursor positions.
    const prev = frames.at(-1)
    const status = {
      tick: run.tick,
      energy: run.player.skills.energy,
      hp: Math.ceil(run.player.hp),
      goal: run.goal,
    }
    if (
      prev &&
      prev.ticks < 12 &&
      !input.skill &&
      !input.interact &&
      !input.reload &&
      input.primary === prev.primary &&
      input.secondary === prev.secondary &&
      input.dir === prev.dir &&
      input.slot === prev.slot &&
      input.aim?.x === prev.aim?.x &&
      input.aim?.y === prev.aim?.y
    ) {
      Object.assign(prev, status)
      prev.ticks++
    } else frames.push({ ...input, ticks: 1, ...status })
    if (run.player.fireAt === run.tick) fired.add(run.weapons[run.slot - 1]!.id)
  }
  expect(run.result, levels[level].name).toBe('win')
  expect(fired).toContain(levels[level].weapon)
  return { frames, fired }
}

type Clock = { hold(): void; capture(): Promise<void>; step(ticks?: number): void; resume(): void }
type TestWindow = Window & { campaignClock: Clock }

function installClock() {
  const native = window.requestAnimationFrame.bind(window)
  const realNow = performance.now.bind(performance)
  let now = 0
  let manual = false
  const pending: FrameRequestCallback[] = []
  window.requestAnimationFrame = (callback) => {
    if (manual) return -pending.push(callback)
    return native((time) => {
      if (manual) pending.push(callback)
      else callback(time)
    })
  }
  const clock: Clock = {
    // Keep native frames running while Phaser decodes local artwork. Hold
    // simulation time from the instant the player clicks Start.
    hold() {
      now = realNow()
      performance.now = () => now
    },
    async capture() {
      manual = true
      await new Promise(native)
    },
    step(ticks = 1) {
      now += (ticks * 1000) / 60 + 0.00001
      for (const cb of pending.splice(0)) cb(now)
    },
    resume() {
      manual = false
      performance.now = realNow
      for (const cb of pending.splice(0)) native(cb)
    },
  }
  Object.assign(window, { campaignClock: clock })
}

async function play(page: Page, hero: number, frames: ReturnType<typeof route>['frames']) {
  await page.locator('.summary [data-do=start]').evaluate((button) => {
    ;(window as unknown as TestWindow).campaignClock.hold()
    ;(button as HTMLButtonElement).click()
  })
  await expect(page.locator('#board canvas')).toBeVisible()
  await expect(page.locator('#health')).toHaveText('100')
  return page.evaluate(
    async ({ frames, hero }) => {
      const clock = (window as unknown as TestWindow).campaignClock
      const board = document.querySelector<HTMLElement>('#board')!
      const canvas = board.querySelector('canvas')!
      const rect = board.getBoundingClientRect()
      const key = (code: string, type: 'keydown' | 'keyup') =>
        window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }))
      function tap(code: string) {
        key(code, 'keydown')
        key(code, 'keyup')
      }
      let held = ''
      let clientX = rect.left
      let clientY = rect.top
      const mouse = (type: string, button = 0) =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            clientX,
            clientY,
            button,
            pointerType: 'mouse',
            bubbles: true,
            cancelable: true,
          }),
        )
      const codes = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }
      const active = new Set<string>()
      await clock.capture()
      try {
        for (const input of frames) {
          const next = input.dir ? codes[input.dir] : ''
          if (held && held !== next) key(held, 'keyup')
          if (next && next !== held) key(next, 'keydown')
          held = next
          if (input.aim) {
            clientX = rect.left + ((input.aim.x + 0.5) * rect.width) / 13
            clientY = rect.top + ((input.aim.y + 0.5) * rect.height) / 11
            mouse('pointermove')
          }
          if (input.interact) tap('KeyG')
          if (input.reload) tap('KeyR')
          if (input.slot) tap('Digit' + input.slot)
          if (input.skill) {
            const code = 'Key' + input.skill.toUpperCase()
            tap(code)
            // First press opens aim, second confirms the cursor position.
            if ((hero === 0 && input.skill === 'f') || (hero === 2 && input.skill === 'e')) tap(code)
          }
          mouse(input.primary ? 'pointerdown' : 'pointerup', 0)
          mouse(input.secondary ? 'pointerdown' : 'pointerup', 2)
          clock.step(input.ticks)
          const goal = document.querySelector('#goal')?.textContent
          const energy = document.querySelector('.energy b')?.textContent
          const hp = document.querySelector('#health')?.textContent
          const ammo = document.querySelector('#g2 small')?.textContent
          if (
            goal !== input.goal ||
            hp !== String(input.hp) ||
            (input.energy < 100 && parseInt(energy ?? '') !== input.energy)
          ) {
            throw new Error('Replay diverged: ' + JSON.stringify({ input, goal, hp, energy, ammo }))
          }
          if (input.primary) {
            const equipped = document.querySelector('.gun.active strong')?.textContent
            if (equipped) active.add(equipped)
          }
        }
        clock.step() // publish the final frame and result dialog
      } finally {
        if (held) key(held, 'keyup')
        mouse('pointerup', 0)
        mouse('pointerup', 2)
        clock.resume()
      }
      return [...active]
    },
    { frames, hero },
  )
}

test('offline campaign clears nine stages, earns coins and persists unlocks', async ({
  page,
  context,
}) => {
  test.setTimeout(300_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(installClock)
  await page.goto('/')
  await expect(page.locator('#offline')).toContainText('Sẵn sàng')
  await context.setOffline(true)
  await page.reload()
  const seen = new Set<string>()
  let earned = 0
  const stage = (id: number) => page.locator('[data-stage="' + id + '"]')
  const selectHero = async (hero: number) => {
    await page.locator('#menu [data-do=adventure]').click()
    await page.locator('[data-hero="' + hero + '"]').click()
    await page.locator('#select [data-do=stages]').click()
  }
  expect(levels).toHaveLength(9)
  for (const [i, level] of levels.entries()) {
    await test.step(level.name, async () => {
      const hero = i % 4
      const { frames, fired } = route(i, hero)
      await selectHero(hero)
      await expect(stage(i)).toBeEnabled()
      if (i < 8) await expect(stage(i + 1)).toBeDisabled()
      await stage(i).click()
      await expect(page.locator('.summary')).toContainText(weapons[level.weapon].name)
      const active = await play(page, hero, frames)
      for (const id of fired) {
        expect(active).toContain(weapons[id].name)
        seen.add(weapons[id].name)
      }
      const result = page.locator('.result')
      await expect(result.locator('h2')).toHaveText(i === 8 ? 'Phá đảo!' : 'Qua màn!')
      await expect(result).toContainText(level.name)
      await expect(result).toContainText('+' + level.reward + ' xu')
      earned += level.reward
      await result.locator('[data-do=home]').click()
      if (i % 3 === 2) await page.reload()
      await expect(page.locator('#pocket b')).toHaveText(String(earned))
      expect(errors).toEqual([])
    })
  }
  expect(seen.size).toBe(8)
  await selectHero(0)
  await expect(page.locator('.campaign [data-stage]:enabled')).toHaveCount(9)
  await stage(8).click()
  await expect(page.locator('.summary')).toContainText('Kỷ lục')
  await expect(page.locator('.summary')).toContainText('+' + levels[8].replay + ' xu')
})
