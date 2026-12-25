export const profileKey = 'vuon-bum:campaign:v1'
export const outfits = ['Nguyên bản', 'Xưởng Máy', 'Thành Phố Trên Mây']
export const prices = [0, 120, 180]
export type Profile = {
  coins: number
  best: number[]
  owned: number[][]
  equipped: number[]
  wins: number[]
}
export function fresh(): Profile {
  return {
    coins: 0,
    best: Array(9).fill(0),
    owned: [[0], [0], [0], [0]],
    equipped: [0, 0, 0, 0],
    wins: Array(6).fill(0),
  }
}
function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0
}
export function decode(raw: string | null): Profile {
  const profile = fresh()
  if (!raw) return profile
  try {
    const data = JSON.parse(raw)
    profile.coins = count(data?.coins)
    profile.best = profile.best.map((_, i) => count(data?.best?.[i]))
    profile.wins = profile.wins.map((_, i) => count(data?.wins?.[i]))
    profile.owned.forEach((list, i) => {
      const ids = data?.owned?.[i]
      for (const id of [1, 2]) if (Array.isArray(ids) && ids.includes(id)) list.push(id)
      if (list.includes(data?.equipped?.[i])) profile.equipped[i] = data.equipped[i]
    })
  } catch {
    return fresh()
  }
  return profile
}
export function unlocked(p: Profile) {
  const next = p.best.indexOf(0)
  return next < 0 ? 8 : next
}
export function award(
  p: Profile,
  index: number,
  ticks: number,
  level: { reward: number; replay: number },
) {
  if (!Number.isInteger(index) || index < 0 || index > unlocked(p) || !count(ticks)) return 0
  const amount = p.best[index] ? level.replay : level.reward
  p.best[index] = Math.min(p.best[index] || ticks, ticks)
  p.coins += amount
  return amount
}
export function dress(p: Profile, hero: number, id: number, buy = false) {
  if (!p.owned[hero] || !Number.isInteger(id) || !outfits[id]) return false
  if (!p.owned[hero].includes(id)) {
    if (!buy || p.coins < prices[id]) return false
    p.coins -= prices[id]
    p.owned[hero].push(id)
  }
  p.equipped[hero] = id
  return true
}
export function readProfile() {
  try {
    return decode(localStorage.getItem(profileKey))
  } catch {
    return fresh()
  }
}
export function persist(profile: Profile) {
  try {
    localStorage.setItem(profileKey, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}
