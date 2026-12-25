import { createSkills } from '../core/skills'
import { combat, weapons } from './catalog'
import { levels, spawnEnemies } from './levels'
import type { Item, Run, RunInput } from './model'
import { distance, message, visible, walk, zone } from './world'
import { cast, dash, applyZones } from './skills'
import { cancel, equip, moveShots, operate } from './weapons'
import { moveBlocks, updateEnemies } from './enemies'

export * from './model'
export { combat, monsters, weapons } from './catalog'
export { levels } from './levels'
export { skillReason } from './skills'

export function createRun(level: number, hero: number): Run {
  const stage = levels[level]
  const r: Run = {
    level,
    hero,
    tick: 0,
    slot: 1,
    weapons: [equip(0), null],
    player: {
      ...stage.start,
      hp: combat.maxHp,
      armor: 0,
      skills: createSkills(hero),
      dir: 'right',
      moving: false,
      hitAt: -100,
      fireAt: -100,
      damage: 0,
      dash: null,
    },
    aim: { x: stage.start.x + 1, y: stage.start.y },
    enemies: spawnEnemies(level),
    tiles: stage.tiles.map((row) => row.slice()),
    switches: stage.switches.slice(),
    doors: stage.doors.slice(),
    blocks: stage.blocks.map((b) => ({ ...b })),
    walls: [],
    items: stage.items.map((item) => ({ ...item })),
    shots: [],
    zones: [],
    goal: '',
    prompt: '',
    message: '',
    messageUntil: 0,
    exit: { ...stage.exit },
    open: false,
    result: null,
    swap: null,
  }
  interact(r, false)
  return r
}

function take(r: Run, item: Item) {
  const p = r.player
  if (item.kind === 'weapon') {
    const old = r.weapons[1]
    if (old && r.swap !== item) {
      r.swap = item
      return
    }
    cancel(r.weapons[r.slot - 1]!)
    r.weapons[1] = item.stored ?? equip(item.weapon)
    r.slot = 2
    r.swap = null
    message(r, 'Đã trang bị ' + weapons[item.weapon].name)
    if (old) {
      item.weapon = old.id
      item.stored = old
      return
    }
  } else if (item.kind === 'chest') {
    item.kind = 'weapon'
    message(r, 'Trong rương có ' + weapons[item.weapon].name)
    return
  } else if (item.kind === 'health') {
    p.hp = Math.min(combat.maxHp, p.hp + combat.potion * (r.hero === 1 ? 1 + combat.potionBonus : 1))
    if (r.hero === 1) p.skills.passiveAt = r.tick
    zone(r, 'heal', p, 0.8, 0.45)
  } else {
    const staff = r.weapons[1]!
    staff.ammo = Math.min(weapons[6].ammo, staff.ammo + combat.core)
  }
  r.items.splice(r.items.indexOf(item), 1)
}

function interact(r: Run, pressed: boolean) {
  const near = (p: { x: number; y: number }) => distance(r.player, p) <= 1.12 && visible(r, r.player, p)
  const pad = r.switches.find(near)
  const item = r.items.filter(near).sort((a, b) => distance(r.player, a) - distance(r.player, b))[0]
  if (item !== r.swap) r.swap = null
  r.open = !r.enemies.length && !r.switches.length
  const targets = [
    r.switches.length && 'Công tắc ×' + r.switches.length,
    r.enemies.length && 'Quái ×' + r.enemies.length,
  ]
  r.goal = r.open ? 'Đến cửa ra và nhấn G' : targets.filter(Boolean).join(' • ')
  if (r.open && near(r.exit)) {
    r.prompt = 'G • Qua cửa'
    if (pressed) r.result = 'win'
  } else if (pad) {
    r.prompt = 'G • Bật công tắc'
    if (pressed) {
      r.switches.splice(r.switches.indexOf(pad), 1)
      if (!r.switches.length) r.doors = []
      message(r, r.switches.length ? 'Đã bật công tắc' : 'Cửa khóa đã mở!')
    }
  } else if (item) {
    const labels = {
      health: 'Uống bình máu',
      core: 'Nạp lõi',
      chest: 'Mở rương',
      weapon: 'Nhặt ' + weapons[item.weapon]?.name,
    }
    if (item.kind === 'health' && r.player.hp >= combat.maxHp) {
      r.prompt = 'Máu đã đầy'
      return
    }
    if (item.kind === 'core' && r.weapons[1]?.id !== 6) {
      r.prompt = 'Lõi dùng cho Trượng Sương'
      return
    }
    if (item.kind === 'core' && r.weapons[1]?.ammo === weapons[6].ammo) {
      r.prompt = 'Năng lượng đã đầy'
      return
    }
    r.prompt = 'G • ' + labels[item.kind]
    if (pressed) take(r, item)
    if (r.swap)
      r.prompt =
        'G • Đổi ' + weapons[r.weapons[1]!.id].name + ' lấy ' + weapons[r.swap.weapon].name + '?'
  } else r.prompt = near(r.exit) ? 'Cửa chưa mở' : ''
}

export function stepRun(r: Run, input: RunInput = {}) {
  if (input.paused || r.result) return
  r.tick++
  const p = r.player
  if (r.tick >= r.messageUntil) r.message = ''
  if (input.aim) r.aim = { ...input.aim }
  if (input.dir) p.dir = input.dir
  if (p.skills.fortressUntil <= r.tick) p.armor = 0
  r.walls = r.walls.filter((w) => w.until > r.tick && w.hp > 0)
  r.zones = r.zones.filter((z) => z.until > r.tick)
  moveBlocks(r)
  if (input.skill) cast(r, input.skill)
  if (p.dash) dash(r)
  else walk(r, input.dir)
  operate(r, input)
  moveShots(r)
  applyZones(r)
  updateEnemies(r)
  r.enemies = r.enemies.filter((e) => e.hp > 0)
  if (p.hp <= 0) r.result = 'lose'
  else interact(r, !!input.interact)
}
