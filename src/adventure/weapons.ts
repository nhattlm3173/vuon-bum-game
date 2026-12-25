import { HZ, key, type Point } from '../core/model'
import { weapons, combat } from './catalog'
import type { Run, Gun, Shot, RunInput } from './model'
import {
  angle,
  blocked,
  damage,
  distance,
  endpoint,
  hurt,
  inArc,
  message,
  offset,
  slide,
  slow,
  ticks,
  visible,
  zone,
} from './world'

export function equip(id: number): Gun {
  const { ammo, reserve } = weapons[id]
  return {
    id,
    ammo,
    reserve,
    reloadAt: 0,
    readyAt: 0,
    secondaryAt: 0,
    charge: 0,
    channel: null,
    burst: 0,
    nextAt: 0,
  }
}

export function cancel(g: Gun) {
  g.charge = g.burst = g.reloadAt = 0
  g.channel = null
}

export function launch(
  r: Run,
  p: Point,
  dir: number,
  weapon: number,
  secondary: boolean,
  damage: number,
  speed: number,
  range: number,
) {
  const radius =
    weapon === 4 || (weapon === 0 && secondary) ? 0.23 : weapon === 7 || weapon < 0 ? 0.17 : 0.09
  r.shots.push({
    x: p.x,
    y: p.y,
    weapon,
    secondary,
    angle: dir,
    radius,
    speed,
    damage,
    distance: 0,
    range,
    start: r.tick,
    returning: false,
    hit: [],
  })
}

function fire(r: Run, g: Gun, alt: boolean) {
  const id = g.id
  const cfg = weapons[id]
  const p = r.player
  const dir = angle(p, r.aim)
  p.fireAt = r.tick
  if (id === 5) {
    zone(r, 'slash', p, cfg.range, 0.24, 0, dir)
    for (const e of r.enemies)
      if (inArc(r, p, e, dir, cfg.range)) {
        damage(r, e, alt ? cfg.altDamage : cfg.damage, p)
      }
  } else if (alt && (id === 3 || id === 4 || id === 6)) {
    const target = endpoint(r, p, dir, Math.min(distance(p, r.aim), cfg.range))
    zone(r, id === 3 ? 'pin' : id === 4 ? 'foam' : 'ice', target, cfg.radius, id === 4 ? 3 : 2)
  } else {
    const count = alt && id === 1 ? 1 : cfg.pellets
    const spread = id === 1 ? 0.105 : id === 2 ? (alt ? 1.3 : 0.65) : 0
    for (let j = 0; j < count; ++j) {
      const deviation = count === 1 ? 0 : spread * (j / (count - 1) - 0.5)
      launch(r, p, dir + deviation, id, alt, alt ? cfg.altDamage : cfg.damage, cfg.speed, cfg.range)
    }
  }
}

function reload(r: Run, g: Gun) {
  const cfg = weapons[g.id]
  if (!cfg.reload || g.reloadAt || g.ammo === cfg.ammo || !g.reserve) return
  cancel(g)
  g.reloadAt = r.tick + ticks(cfg.reload)
}

export function operate(r: Run, input: RunInput) {
  if (input.slot && input.slot !== r.slot && r.weapons[input.slot - 1]) {
    cancel(r.weapons[r.slot - 1]!)
    r.slot = input.slot
  }
  const g = r.weapons[r.slot - 1]!
  const cfg = weapons[g.id]
  if (g.burst) {
    if (r.tick >= g.nextAt) {
      fire(r, g, true)
      g.burst--
      g.nextAt += ticks(combat.burstDuration / (combat.burstCount - 1))
    }
    return
  }
  if (input.reload) reload(r, g)
  if (g.reloadAt) {
    if (g.reloadAt > r.tick) return
    const count = Math.min(cfg.ammo - g.ammo, g.reserve)
    g.reserve -= count
    g.ammo += count
    g.reloadAt = 0
  }
  const alt = !!input.secondary
  if (!alt && !input.primary) {
    cancel(g)
    return
  }
  if (r.tick < g.readyAt || (alt && r.tick < g.secondaryAt)) return
  if (g.id === 7 && r.shots.some((s) => s.weapon === 7)) return
  const cost = alt ? cfg.altCost : cfg.cost
  if (g.ammo !== -1 && g.ammo < cost) {
    if (g.reserve) reload(r, g)
    else if (r.tick >= r.messageUntil)
      message(r, g.id === 6 ? 'Cần lõi năng lượng' : 'Thiếu đạn • 1 để dùng Súng Sao')
    return
  }
  const channel = alt ? 'secondary' : 'primary'
  const windup = alt ? cfg.charge : cfg.windup
  if (g.channel !== channel) {
    g.channel = channel
    g.charge = 0
  }
  if (windup) {
    g.charge += 1 / ticks(windup)
    if (g.charge < 1 - 1e-8) return
  }
  cancel(g)
  g.ammo -= cost
  if (alt) g.secondaryAt = r.tick + ticks(cfg.cooldown)
  // The bow draw forms part of its fire interval. Discs are gated by flight instead.
  g.readyAt = r.tick + (g.id === 7 ? 1 : Math.max(1, ticks(1 / cfg.rate - windup)))
  if (alt && g.id === 1) {
    g.burst = combat.burstCount - 1
    g.nextAt = r.tick + ticks(combat.burstDuration / g.burst)
  }
  fire(r, g, alt)
}

function burst(r: Run, s: Shot) {
  const cfg = weapons[s.weapon]
  zone(r, 'blast', s, cfg.radius, 0.3)
  for (const e of r.enemies)
    if (distance(s, e) <= cfg.radius && visible(r, s, e)) {
      damage(r, e, cfg.altDamage)
    }
}

function hit(r: Run, s: Shot) {
  if (s.weapon < 0) {
    if (distance(s, r.player) > s.radius + 0.31 || !visible(r, s, r.player)) return false
    hurt(r, s.damage, offset(s, s.angle, -1))
    return true
  }
  for (const e of r.enemies) {
    if (
      e.hp <= 0 ||
      s.hit.includes(e.id) ||
      distance(s, e) > s.radius + (e.boss ? 0.59 : 0.35) ||
      !visible(r, s, e)
    )
      continue
    s.hit.push(e.id)
    const amount = s.weapon === 2 ? Math.round(s.damage * (1 - (0.6 * s.distance) / s.range)) : s.damage
    damage(r, e, amount, offset(s, s.angle, -1))
    if (s.weapon === 2 && s.secondary && !e.boss && s.hit.length === 1) {
      // Multiple pellets from a single volley must not multiply knockback.
      if (e.pushedAt !== s.start) {
        slide(r, e, s.angle, weapons[2].radius)
        e.waypoint = null
        e.pushedAt = s.start
      }
    }
    if (s.weapon === 6) slow(e, 0.15, r.tick + HZ)
    if (s.weapon === 7) continue
    if (s.weapon === 3 && !e.boss && !e.elite && s.hit.length < 2) continue
    return true
  }
  return false
}

function advance(r: Run, s: Shot): boolean {
  if (s.weapon === 7) {
    const age = r.tick - s.start
    if (age >= ticks(combat.discLifetime)) return false
    if (s.secondary) {
      if (age >= HZ) return false
      s.angle += (Math.PI * 2) / HZ
      const next = endpoint(r, r.player, s.angle, weapons[7].radius, true)
      Object.assign(s, next)
      hit(r, s)
      return true
    }
    if (s.returning) {
      if (distance(r.player, s) < 0.23) return false
      s.angle = angle(s, r.player)
    }
  }
  const n = Math.ceil(s.speed / HZ / 0.09)
  for (let i = 0; i < n; i++) {
    const length = s.speed / HZ / n
    const next = offset(s, s.angle, length)
    let stop = blocked(r, next, true)
    if (stop) {
      const wall = r.walls.find((w) => key(next) === key(w))
      if (wall) wall.hp -= s.damage
    } else {
      Object.assign(s, next)
      s.distance += length
      stop = hit(r, s) || (!s.returning && s.distance >= s.range)
    }
    if (stop) {
      if (s.weapon === 4) burst(r, s)
      if (s.weapon === 7 && !s.returning) {
        s.returning = true
        s.damage = combat.discReturn
        s.hit = []
        return true
      }
      return false
    }
  }
  return true
}

export function moveShots(r: Run) {
  r.shots = r.shots.filter((s) => advance(r, s))
}
