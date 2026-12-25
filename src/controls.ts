import type { Dir, Point, Skill } from './core'
import type { RunInput } from './adventure'

export const defaults = { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', bomb: 'Space' }
export type Action = keyof typeof defaults
export const actions = Object.keys(defaults) as Action[]
export const labels = { up: 'Lên', left: 'Trái', down: 'Xuống', right: 'Phải', bomb: 'Đặt bom' }
export const keyName = (code: string) => code.replace(/^(Key|Digit)/, '')
const arrows: Partial<Record<string, Dir>> = {
  ArrowUp: 'up',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowRight: 'right',
}
const fixed = ['KeyQ', 'KeyE', 'KeyF', 'KeyG', 'KeyR', 'Digit1', 'Digit2']
const allowed = (code: string) =>
  typeof code === 'string' && /^(Key[A-Z]|Digit[0-9]|Space)$/.test(code) && !fixed.includes(code)

function loadPreferences() {
  const prefs = { hero: 0, keys: { ...defaults } }
  try {
    const saved = JSON.parse(localStorage.getItem('vuon-bum:v1') ?? 'null')
    if ([0, 1, 2, 3].includes(saved?.hero)) prefs.hero = saved.hero
    // Keep existing valid bindings. Fill conflicting slots with a free default.
    const taken = new Set<string>()
    const missing: Action[] = []
    for (const a of actions) {
      const code = saved?.keys?.[a]
      if (!allowed(code) || taken.has(code)) missing.push(a)
      else {
        prefs.keys[a] = code
        taken.add(code)
      }
    }
    for (const a of missing) {
      prefs.keys[a] = [defaults[a], ...Object.values(defaults)].find((code) => !taken.has(code))!
      taken.add(prefs.keys[a])
    }
  } catch {
    /* storage unavailable */
  }
  return prefs
}
export const prefs = loadPreferences()
export function save() {
  try {
    localStorage.setItem('vuon-bum:v1', JSON.stringify(prefs))
  } catch {
    /* session only */
  }
}
export function rebind(action: Action, code: string) {
  if (!allowed(code)) return false
  const prev = actions.find((a) => prefs.keys[a] === code)
  if (prev) prefs.keys[prev] = prefs.keys[action]
  prefs.keys[action] = code
  save()
  return true
}

export type Command = RunInput & { bomb?: boolean }
const held = new Map<string, Dir>()
const mouse = new Set<number>()
let queue: Command = {}
let target: Skill | undefined
let hover: Skill | undefined
let aim: Point | undefined
export const currentAim = () => aim
export const preview = () => target ?? hover
export const targeting = () => target
export const setHover = (skill?: Skill) => {
  hover = skill
}
export function cancelAim() {
  target = undefined
  mouse.clear()
}
export function cast(s: Skill, ready = true) {
  if (ready && target !== s && ((s === 'f' && prefs.hero === 0) || (s === 'e' && prefs.hero === 2))) {
    mouse.clear()
    target = s
  } else {
    queue.skill = s
    target = undefined
  }
}
export function press(code: string, repeat: boolean, ready: boolean) {
  const action = arrows[code] ?? actions.find((a) => prefs.keys[a] === code)
  if (!action && !fixed.includes(code)) return false
  if (repeat) return true
  if (action === 'bomb') queue.bomb = true
  else if (action) held.set(code, action)
  else if (code === 'KeyG') queue.interact = true
  else if (code === 'KeyR') queue.reload = true
  else if (code === 'Digit1' || code === 'Digit2') queue.slot = code === 'Digit1' ? 1 : 2
  else cast(code.slice(-1).toLowerCase() as Skill, ready)
  return true
}
export function pointer(board: HTMLElement, e: PointerEvent) {
  const r = board.getBoundingClientRect()
  aim = {
    x: (13 * (e.clientX - r.left)) / r.width - 0.5,
    y: (11 * (e.clientY - r.top)) / r.height - 0.5,
  }
  if (e.type !== 'pointerdown') return
  if (target) {
    if (e.button === 0) queue.skill = target
    cancelAim()
  } else if (e.button === 0 || e.button === 2) {
    mouse.add(e.button)
    if (e.button === 0) queue.primary = true
    else queue.secondary = true
  }
}
export function sample(): Command {
  const cmd: Command = {
    dir: [...held.values()].at(-1),
    aim,
    primary: mouse.has(0),
    secondary: mouse.has(2),
    ...queue,
  }
  queue = {}
  return cmd
}
export function clearInput() {
  held.clear()
  mouse.clear()
  aim = target = hover = undefined
  queue = {}
}
window.addEventListener('keyup', (e) => held.delete(e.code))
window.addEventListener('pointerup', (e) => mouse.delete(e.button))
window.addEventListener('pointercancel', () => mouse.clear())
