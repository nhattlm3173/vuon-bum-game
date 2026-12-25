import '@fontsource/baloo-2/800.css'
import '@fontsource-variable/nunito'
import './style.css'

import './expansion.css'
import {
  prefs,
  save,
  press,
  defaults,
  rebind,
  clearInput,
  pointer,
  setHover,
  cancelAim,
  cast,
  targeting,
  type Action,
} from './controls'
import { type Skill, unavailable } from './core/skills'
import { levels } from './adventure/levels'
import {
  readProfile,
  persist,
  unlocked,
  fresh,
  award,
  dress,
  prices,
  outfits,
  profileKey,
} from './progress'
import { balance, library, stages, names } from './collection'
import { button } from './icons'
import type { Session, Start, createEngine } from './engine'
import { initHud, updateHud } from './hud'
import * as ui from './screens'

const get = (s: string) => document.querySelector<HTMLElement>(s)!
const menu = get('#menu'),
  select = get('#select'),
  arena = get('#arena'),
  browse = get('#browse'),
  board = get('#board')
const overlay = get('#overlay')
type Panel = 'pause' | 'result' | 'help' | 'keys' | 'loading' | 'error' | 'buy' | 'erase'
let panel: Panel | null = null
let screen: HTMLElement
let listening: Action | undefined
let returningToHelp = false
let engine: Awaited<ReturnType<typeof createEngine>>
let game: Session
let options: Start
let profile = readProfile()
let adventure = false
let stage = 0
let tab = -1,
  skin = 0,
  gun = 0
let fromSelect = false
let saved = true
let previous: HTMLElement | null = null
menu.innerHTML = ui.menu()
get('#spectate').innerHTML = ui.spectate
function saveProgress() {
  saved = persist(profile)
  get('#pocket').innerHTML = balance(profile)
}
window.addEventListener('storage', (e) => {
  if (e.key !== profileKey && e.key !== null) return
  profile = readProfile()
  get('#pocket').innerHTML = balance(profile)
  if (screen === select) select.innerHTML = ui.selection(adventure, profile)
  if (screen === browse) {
    if (panel === 'buy') close()
    if (adventure) stage = Math.min(stage, unlocked(profile))
    redraw()
  }
})
function show(next: HTMLElement) {
  clearInput()
  if (screen === arena) engine.freeze(true)
  screen = next
  for (const el of [menu, select, browse, arena]) {
    el.hidden = el !== screen
    el.inert = false
  }
  panel = null
  overlay.hidden = true
  overlay.innerHTML = ''
  previous = null
  get('#pocket').innerHTML = balance(profile)
  if (next === select) select.innerHTML = ui.selection(adventure, profile)
  if (next === browse) browse.scrollTop = 0
}
function open(kind: Panel, content: string) {
  if (!panel) previous = document.activeElement as HTMLElement
  clearInput()
  panel = kind
  screen.inert = true
  overlay.hidden = false
  overlay.innerHTML = `<div role="dialog" aria-modal="true" class="panel ${kind}">${content}${saved ? '' : '<p>Trình duyệt không cho lưu tiến trình. Dữ liệu chỉ còn trong phiên này.</p>'}</div>`
  overlay.scrollTop = 0
  overlay
    .querySelector<HTMLElement>('button[aria-pressed="true"],.primary')
    ?.focus({ preventScroll: true })
}
function close() {
  if (panel === 'keys' && returningToHelp) {
    listening = undefined
    return open('help', ui.help())
  }
  if (panel === 'pause') engine.freeze(false)
  if (panel === 'result' || panel === 'loading' || panel === 'error') return
  listening = undefined
  panel = null
  screen.inert = false
  overlay.hidden = true
  if (screen !== arena) previous?.focus({ preventScroll: true })
}
function pause() {
  if (screen === arena && !panel) {
    engine.freeze(true)
    open('pause', ui.pause().replace('Đổi bản đồ', adventure ? 'Chọn màn' : 'Đổi bản đồ'))
  }
}
function choose(hero: number) {
  prefs.hero = hero
  save()
  select
    .querySelectorAll('button[data-hero]')
    .forEach((el, i) => el.setAttribute('aria-pressed', String(i === hero)))
}
function redraw() {
  browse.innerHTML =
    tab < 0 ? stages(adventure, stage, profile) : library(tab, prefs.hero, skin, gun, profile)
}
function enterBook(index: number) {
  if (screen !== browse) {
    fromSelect = screen === select
    skin = profile.equipped[prefs.hero]
    show(browse)
  }
  tab = index
  redraw()
}
function enterStages() {
  tab = -1
  show(browse)
  redraw()
}
function selectMode(mode: boolean) {
  adventure = mode
  stage = mode ? unlocked(profile) : 0
  show(select)
}
function back() {
  if (screen === browse && (tab === -1 || fromSelect)) show(select)
  else show(menu)
}
async function start() {
  if (adventure && stage > unlocked(profile)) return
  if (!engine) {
    open('loading', '<h2>Đang vào vườn…</h2>')
    try {
      const { createEngine } = await import('./engine')
      engine = await createEngine(report)
    } catch (e) {
      console.error(e)
      return open(
        'error',
        '<h2>Chưa tải đủ hình ảnh</h2><p>Hãy kết nối mạng và tải lại trang.</p><button class="btn" data-do="reload">Tải lại</button>',
      )
    }
  }
  const rivals = [0, 1, 2, 3].filter((i) => i !== prefs.hero)
  const pick = () => rivals.splice(Math.floor(Math.random() * rivals.length), 1)[0]
  const roster = adventure ? [prefs.hero] : [prefs.hero, pick(), pick()]
  options = { adventure, stage, roster, skin: profile.equipped[prefs.hero] }
  show(arena)
  initHud(options)
  engine.start(options)
  if (document.hidden) pause()
}
function report(state: Session, message?: string) {
  game = state
  updateHud(state, message)
  if (!state.result) return
  get('#spectate').hidden = true
  get('#notice').hidden = true
  if ('player' in state) {
    const reward =
      state.result === 'win' ? award(profile, state.level, state.tick, levels[state.level]) : 0
    if (reward) saveProgress()
    open('result', ui.runResult(state, reward, profile))
  } else {
    if (state.result.winner === 0) {
      profile.wins[state.map]++
      saveProgress()
    }
    open('result', ui.result(state, options.roster, options.skin))
  }
}
function ready(k: Skill) {
  return !unavailable('player' in game ? game.player.skills : game.actors[0].skills, k, game.tick)
}
function equip(buy: boolean) {
  if (dress(profile, prefs.hero, skin, buy)) saveProgress()
  close()
  redraw()
}
const commands: Record<string, () => void> = {
  select: () => selectMode(false),
  adventure: () => selectMode(true),
  home: () => show(menu),
  back,
  stages: enterStages,
  next: () => {
    stage++
    start()
  },
  help: () => open('help', ui.help()),
  pause,
  start,
  close,
  guide: () => enterBook(2),
  closet: () => enterBook(1),
  shop: () => enterBook(0),
  wear: () => equip(false),
  buy: () =>
    open(
      'buy',
      `<h2>Mua trang phục?</h2><p>${names[prefs.hero]} · ${outfits[skin]}<br>Giá ${prices[skin]} xu · Bạn có ${profile.coins} xu</p>${button('confirm', 'coin', 'Mua và mặc', 'primary')}${button('close', 'back', 'Hủy')}`,
    ),
  confirm: () => equip(true),
  erase: () =>
    open(
      'erase',
      `<h2>Xóa tiến trình?</h2><p>Toàn bộ xu, màn đã mở, kỷ lục và trang phục đã mua sẽ bị xóa trên trình duyệt này. Không thể hoàn tác.</p>${button('close', 'back', 'Giữ lại', 'primary')}${button('clear', 'close', 'Xóa tiến trình')}`,
    ),
  clear: () => {
    profile = fresh()
    saveProgress()
    show(menu)
  },
  keys() {
    returningToHelp = panel === 'help'
    open('keys', ui.bindings())
  },
  reset() {
    prefs.keys = { ...defaults }
    save()
    listening = undefined
    open('keys', ui.bindings())
  },
  async full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      get('#full').hidden = true
    }
  },
  reload: () => location.reload(),
}
document.addEventListener('fullscreenchange', () => (get('#full').innerHTML = ui.fullscreen()))

document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest('button')
  if (!el || el.disabled) return
  const d = el.dataset
  if (d.hero !== undefined) choose(+d.hero)
  if (d.key) {
    listening = d.key as Action
    open('keys', ui.bindings(listening))
  }
  if (d.tab !== undefined) enterBook(+d.tab)
  if (d.skin !== undefined) {
    skin = +d.skin
    redraw()
  }
  if (d.gun !== undefined) {
    gun = +d.gun
    redraw()
  }
  if (d.person !== undefined) {
    choose(+d.person)
    skin = profile.equipped[prefs.hero]
    redraw()
  }
  if (d.stage !== undefined) {
    stage = +d.stage
    redraw()
  }
  if (d.skill && screen === arena && !panel) cast(d.skill as Skill, ready(d.skill as Skill))
  if (d.do) commands[d.do]()
})
get('#skills').addEventListener('pointerover', (e) =>
  setHover((e.target as Element).closest('button')?.dataset.skill as Skill),
)
get('#skills').addEventListener('pointerleave', () => setHover())
board.addEventListener('contextmenu', (e) => e.preventDefault())
function point(e: PointerEvent) {
  if (screen === arena && !panel) {
    if (e.type === 'pointerdown') e.preventDefault()
    pointer(board, e)
  }
}
board.addEventListener('pointermove', point)
board.addEventListener('pointerdown', point)
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const code = e.code
  if (listening) {
    e.preventDefault()
    if (e.repeat) return
    if (code === 'Escape' || rebind(listening, code)) {
      listening = undefined
      open('keys', ui.bindings())
    } else get('#hint').textContent = 'Chọn phím khác. Q, E, F, G, R, 1, 2 dành cho chiến đấu.'
    return
  }
  if (code === 'Escape') {
    if (!e.repeat) {
      if (panel) close()
      else if (screen !== arena) back()
      else if (targeting()) cancelAim()
      else pause()
    }
    return
  }
  if (panel) return
  if (screen === arena) {
    const s = code.slice(-1).toLowerCase() as Skill
    if (press(code, e.repeat, !['q', 'e', 'f'].includes(s) || ready(s))) e.preventDefault()
    return
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
    const step = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1
    if (screen === select) {
      e.preventDefault()
      choose((prefs.hero + step + 4) % 4)
      get('[data-hero][aria-pressed=true]').focus()
    } else if (screen === browse && tab < 0) {
      e.preventDefault()
      const n = adventure ? unlocked(profile) + 1 : 6
      const stride = (code === 'ArrowUp' || code === 'ArrowDown') !== adventure ? 3 : 1
      stage = (stage + step * stride + 6 * n) % n
      redraw()
      get('[data-stage][aria-pressed=true]').focus()
    }
  }
  if (code === 'Enter' && !e.repeat) {
    const focused = document.activeElement
    if (
      focused instanceof HTMLButtonElement &&
      !focused.matches('[data-hero][aria-pressed=true],[data-stage][aria-pressed=true]')
    )
      return
    if (screen === browse && tab >= 0) return
    e.preventDefault()
    if (screen === menu) selectMode(false)
    else if (screen === select) enterStages()
    else start()
  }
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
show(menu)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const status = (message: string) => {
    get('#offline span').textContent = message
    get('#offline').hidden = false
  }
  const failed = () => status('Chưa lưu được bản offline')
  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => {
      const worker = registration.installing
      if (!registration.active && worker) {
        const check = () => {
          if (worker.state === 'redundant') failed()
        }
        worker.addEventListener('statechange', check)
        check()
      }
      return navigator.serviceWorker.ready
    })
    .then(() => status('Sẵn sàng chơi offline'))
    .catch(failed)
}
