import { HZ, ROUND_TICKS, skills, skillReason, maps, type Skill } from './core'
import { skillReason as adventureReason, weapons, levels, monsters, type Run } from './adventure'
import { circle } from './icons'
import { hud } from './screens'
import { time, names, portrait, sprite } from './collection'
import { preview, targeting, currentAim } from './controls'
import type { Session, Start } from './engine'

const get = (sel: string) => document.querySelector<HTMLElement>(sel)!
const set = (sel: string, value: string | number) => {
  const el = get(sel)
  if (el.textContent !== String(value)) el.textContent = String(value)
}
const slots: Skill[] = ['q', 'e', 'f']
let alert = '',
  until = 0
let lastWeapon = -1
function weaponHud() {
  return `<div class="status life"><span><b id="health"></b> HP</span><div class="meter"><i></i></div><b id="armor"></b></div>
 <div class="loadout">${[1, 2].map((slot) => `<div class="gun" id="g${slot}"></div>`).join('')}</div>${circle('pause', 'pause', 'Tạm dừng')}`
}
function renderGuns(r: Run) {
  const current = r.weapons[r.slot - 1]!
  if (lastWeapon !== (r.weapons[1]?.id ?? -1) || !r.tick) {
    lastWeapon = r.weapons[1]?.id ?? -1
    for (const slot of [1, 2]) {
      const g = r.weapons[slot - 1]
      get('#g' + slot).innerHTML =
        `<kbd>${slot}</kbd>${g ? sprite('weapons', g.id) + `<div><strong>${weapons[g.id].name}</strong><small></small></div>` : '<strong>Ô trống</strong>'}`
    }
  }
  for (const slot of [1, 2]) {
    const gun = r.weapons[slot - 1]
    const selector = '#g' + slot
    get(selector).classList.toggle('active', slot === r.slot)
    if (gun)
      set(
        selector + ' small',
        gun.reloadAt > r.tick
          ? 'Nạp ' + ((gun.reloadAt - r.tick) / HZ).toFixed(1) + 's'
          : gun.ammo < 0
            ? '∞'
            : gun.ammo + (weapons[gun.id].reserve ? ' / ' + gun.reserve : ''),
      )
  }
  const delay = Math.ceil((current.secondaryAt - r.tick) / HZ)
  set(
    '#alt',
    current.charge > 0
      ? 'Tích lực ' + Math.floor(current.charge * 100) + '%'
      : 'Đòn phụ · ' + (delay > 0 ? delay + 's' : 'Sẵn sàng'),
  )
}
export function initHud({ adventure, roster, skin, stage }: Start) {
  const h = roster[0],
    data = skills[h]
  const theme = adventure ? Math.floor(stage / 3) : stage
  const scenery = get('#scenery')
  scenery.hidden = theme === 0
  scenery.style.backgroundPosition = (theme % 3) * 50 + '% ' + (theme >= 3 ? 100 : 0) + '%'
  alert = ''
  until = 0
  lastWeapon = -1
  get('#hud').innerHTML = adventure ? weaponHud() : hud()
  get('#spectate').hidden = true
  get('#skills').innerHTML =
    `<div class="bio">${portrait(h, skin)}<div><strong>${names[h]}</strong><span id="passive">${data.passive.name}</span></div></div>
 <div class="mission"><b>${adventure ? 'Màn ' + (stage + 1) + ' · ' + levels[stage].name : maps[stage].name}</b><span id="goal"></span><span id="boss"></span><span id="alt"></span></div>
 <div class="powers">${slots.map((k, i) => `<button data-skill="${k}" id="skill-${k}">${sprite('talents', 4 * h + i + 1, 4, 4)}<div><b>${data[k].name}</b><small></small></div><kbd>${k.toUpperCase()}</kbd></button>`).join('')}</div>
 <div class="energy"><div></div><b></b></div>`
  get('#arena').classList.toggle('running', adventure)
}
export function updateHud(state: Session, message = '') {
  const t = state.tick
  const r = 'player' in state ? state : null
  const s = 'player' in state ? state.player.skills : state.actors[0].skills
  if ('player' in state) {
    set('#health', Math.ceil(state.player.hp))
    set('#armor', state.player.armor ? '+' + Math.ceil(state.player.armor) : '')
    get('.meter i').style.transform = `scaleX(${state.player.hp / 100})`
    get('.meter i').classList.toggle('urgent', state.player.hp <= 30)
    set('#goal', state.goal)
    const boss = state.enemies.find((e) => e.boss)
    set(
      '#boss',
      boss
        ? monsters[boss.kind].name +
            ' · ' +
            Math.ceil(boss.hp) +
            ' HP' +
            (boss.kind === 7 ? ' · ' + boss.phase + '/3' : '')
        : '',
    )
    renderGuns(state)
  } else {
    const p = state.actors[0]
    set('#goal', 'Sống sót đến cuối trận')
    if (t % HZ === 0 || state.result) {
      set('#time', time(Math.ceil((ROUND_TICKS - t) / HZ)))
      get('.meter i').style.transform = `scaleX(${1 - t / ROUND_TICKS})`
      get('.meter i').classList.toggle('urgent', t > ROUND_TICKS - HZ * 30)
    }
    if (!t || state.events.some((e) => e.type === 'hit' || e.type === 'pickup')) {
      set('#foes', state.actors.slice(1).filter((a) => a.alive).length)
      get('#spectate').hidden = p.alive || !!state.result
      document.querySelectorAll<HTMLElement>('.stats b').forEach((el, i) => {
        const n = String([p.capacity, p.range, p.speed][i])
        if (el.textContent !== n) {
          el.textContent = n
          if (t) el.animate([{ transform: 'scale(1.8)' }, { transform: 'scale(1)' }], 320)
        }
      })
    }
  }
  const aiming = preview()
  let hint = ''
  set(
    '#passive',
    s.hero === 2
      ? 'Mạch Điện ' + '▰'.repeat(s.charges) + '▱'.repeat(3 - s.charges)
      : s.boost
        ? 'Nhịp Sao +6%'
        : skills[s.hero].passive.name,
  )
  get('.bio').classList.toggle('lit', s.boost || s.charges === 3 || t - s.passiveAt < 45)
  for (const k of slots) {
    const ability = skills[s.hero][k]
    const reason =
      'player' in state
        ? adventureReason(state, k)
        : skillReason(state, state.actors[0], k, currentAim())
    const el = get('#skill-' + k)
    const wait = Math.ceil((s.readyAt[k] - t) / HZ)
    el.classList.toggle('waiting', wait > 0 || (k === 'f' && s.energy < 100))
    el.classList.toggle('aiming', aiming === k)
    const range = ability.range
      ? 'Tầm ' + ability.range + ' ô'
      : ability.radius
        ? 'Bán kính ' + ability.radius + ' ô'
        : 'Tại chỗ'
    const target = (k === 'f' && s.hero === 0) || (k === 'e' && s.hero === 2)
    const status =
      wait > 0
        ? wait + 's'
        : k === 'f' && s.energy < 100
          ? 'Cần 100 năng lượng'
          : target && !targeting()
            ? 'Chọn mục tiêu'
            : reason || 'Sẵn sàng'
    const text = el.querySelector('small')!
    if (text.textContent !== status) text.textContent = status
    if (aiming === k)
      hint = `${ability.name} · ${range} · ${reason || (targeting() ? 'Nhấp trái để dùng, phải để hủy' : status)}`
  }
  get('.energy').classList.toggle('full', s.energy === 100)
  get('.energy div').style.transform = `scaleX(${s.energy / 100})`
  set('.energy b', s.energy === 100 ? 'F · Tuyệt kỹ sẵn sàng' : s.energy + ' / 100')
  if (message) {
    alert = message
    until = t + 75
  }
  const notice =
    hint ||
    (t < until ? alert : '') ||
    (r?.swap ? r.prompt : '') ||
    (r && t < r.messageUntil ? r.message : '') ||
    r?.prompt ||
    ''
  get('#notice').hidden = !notice
  set('#notice', notice)
}
