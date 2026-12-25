import { HZ } from './model'

export type Skill = 'q' | 'e' | 'f'

export const energyConfig = {
  max: 100,
  crate: 8,
  item: 10,
  survival: 10,
  period: 15,
  opponent: 25,
  damage: 12,
  threshold: 100,
  normal: 8,
  elite: 18,
  boss: 30,
}

// Public tuning values are seconds and tiles. Only the simulation uses ticks.
function ability(
  name: string,
  bomb: string,
  adventure: string,
  cooldown = 0,
  range = 0,
  radius = 0,
  duration = 0,
  delay = 0,
) {
  return { name, bomb, adventure, cooldown, range, radius, duration, delay }
}

export const skills = [
  {
    passive: ability(
      'Nhịp Sao',
      'Chạy liền 2 giây tăng 6% tốc độ. Mất khi va tường hoặc nghỉ quá 0,5 giây.',
      'Chạy liền 2 giây tăng 6% tốc độ. Va tường, trúng đòn hoặc nghỉ quá 0,5 giây sẽ mất hiệu ứng.',
    ),
    q: ability(
      'Lướt Sao',
      'Lướt theo hướng chạy, dừng trước tường, thùng, bom, vực hoặc lửa.',
      'Lướt qua quái, gây 18 sát thương cho mỗi mục tiêu một lần.',
      12,
      2,
      0,
      0.25,
    ),
    e: ability(
      'Đèn Dẫn Đường',
      'Đặt sao trong 4 giây để thấy trước tia nổ 0,8 giây.',
      'Đặt đèn 4 giây, thu hút tối đa 3 quái thường trong 2 giây.',
      20,
      0,
      3,
      4,
    ),
    f: ability(
      'Mưa Sao',
      'Sau 0,7 giây, mưa sao rơi trong 1,5 giây, làm chậm 25% trong 2 giây.',
      'Mưa sao gây tổng cộng 90 sát thương trong 1,5 giây, còn 54 lên boss.',
      0,
      5,
      2,
      1.5,
      0.7,
    ),
  },
  {
    passive: ability(
      'Sức Sống Lá Non',
      'Nhặt vật phẩm giảm 2 giây cho kỹ năng còn hồi lâu hơn.',
      'Bình hồi máu mạnh thêm 15%, tối đa 100 máu.',
    ),
    q: ability(
      'Lá Chắn Non',
      'Trong 2 giây, chặn một đợt nổ duy nhất.',
      'Trong 2 giây, chặn một đòn hoặc viên đạn. Không chặn vùng độc.',
      25,
      0,
      0,
      2,
    ),
    e: ability(
      'Rễ Vươn',
      'Rễ tồn tại 2 giây, làm chậm đối thủ đi qua 30% trong 1 giây.',
      'Gây 20 sát thương và trói quái thường 1 giây. Boss chỉ bị chậm 20%.',
      17,
      2,
      0,
      2,
    ),
    f: ability(
      'Vườn An Lành',
      'Trong 4 giây, làm chậm đối thủ 25% trong vườn và báo nổ sớm. Không chặn bom.',
      'Hồi tổng cộng 45 máu trong 4 giây và làm chậm quái thường 25%.',
      0,
      0,
      2,
      4,
    ),
  },
  {
    passive: ability(
      'Mạch Điện',
      'Sau 3 lần dùng Q hoặc E, lần Q hoặc E kế tiếp hồi nhanh hơn 20%.',
      'Sau 3 lần dùng Q hoặc E, lần Q hoặc E kế tiếp hồi nhanh hơn 20%.',
    ),
    q: ability(
      'Xung Điện',
      'Sau 0,2 giây, làm chậm đối thủ 25% trong 0,8 giây. Tường chặn sóng.',
      'Gây 26 sát thương và choáng 0,8 giây. Boss chỉ bị chậm 15%.',
      18,
      0,
      1.5,
      0.8,
      0.2,
    ),
    e: ability(
      'Bẫy Từ',
      'Đặt bẫy 6 giây. Đối thủ đầu tiên đi qua bị chậm 35% trong 1,2 giây.',
      'Bẫy tồn tại 6 giây, gây 35 sát thương và kéo nhẹ quái đầu tiên, trừ boss.',
      21,
      2,
      0.5,
      6,
    ),
    f: ability(
      'Bão Hồ Quang',
      'Trong 3 giây, mỗi đối thủ trong vùng bị chậm 35% một lần trong 1,5 giây.',
      'Mỗi 0,5 giây gây 15 sát thương, tối đa 90 mỗi quái hoặc 54 lên boss.',
      0,
      0,
      2.5,
      3,
    ),
  },
  {
    passive: ability(
      'Chân Vững',
      'Đứng vững trên băng chuyền, không bị cơ chế bản đồ đẩy đi.',
      'Giảm 20% lực đẩy lùi từ quái, không giảm sát thương.',
    ),
    q: ability(
      'Tường Hộ Vệ',
      'Chặn lối đi và tia nổ trong 3 giây hoặc đến khi trúng một vụ nổ.',
      'Chắn lối đi và đạn trong 3 giây hoặc đến khi chịu 60 sát thương.',
      22,
      1,
      0,
      3,
    ),
    e: ability(
      'Cú Đẩy Mạnh',
      'Đẩy đối thủ phía trước tối đa 1 ô nếu còn chỗ. Không gây sát thương.',
      'Gây 30 sát thương và đẩy quái thường tối đa 1 ô. Không đẩy boss.',
      15,
      1.5,
      0,
      0.3,
    ),
    f: ability(
      'Pháo Đài Di Động',
      'Trong 5 giây, giáp chặn một đợt nổ và Q có thể dựng hai tường.',
      'Giáp hấp thụ 80 sát thương trong 5 giây. Tốc độ giảm 10%.',
      0,
      0,
      0,
      5,
    ),
  },
]

export type SkillState = {
  hero: number
  energy: number
  readyAt: Record<Skill, number>
  charges: number
  boost: boolean
  running: number
  stationary: number
  shieldUntil: number
  fortressUntil: number
  castAt: number
  lastSkill?: Skill
  passiveAt: number
  brokenAt: number
}

export function createSkills(hero: number): SkillState {
  return {
    hero,
    energy: 0,
    readyAt: { q: 0, e: 0, f: 0 },
    charges: 0,
    boost: false,
    running: 0,
    stationary: 0,
    shieldUntil: 0,
    fortressUntil: 0,
    castAt: -1000,
    passiveAt: -1000,
    brokenAt: -1000,
  }
}

export function gainEnergy(s: SkillState, amount: number) {
  const before = s.energy
  s.energy = Math.min(energyConfig.max, s.energy + amount)
  return before < energyConfig.max && s.energy === energyConfig.max
}

export function unavailable(s: SkillState, slot: Skill, tick: number) {
  if (slot === 'f' && s.energy < energyConfig.max) return 'Chưa đủ năng lượng'
  const wait = s.readyAt[slot] - tick
  return wait > 0 ? 'Còn hồi ' + Math.ceil(wait / HZ) + ' giây' : ''
}

// The caller validates targets per mode. Invalid attempts never consume
// energy, affect Tia's counter, or start a cooldown.
export function commitSkill(s: SkillState, slot: Skill, tick: number) {
  s.lastSkill = slot
  s.castAt = tick
  if (slot === 'f') {
    s.energy = 0
    return
  }
  let cooldown = skills[s.hero][slot].cooldown
  if (s.hero === 2) {
    if (s.charges === 3) {
      s.charges = 0
      cooldown *= 0.8
      s.passiveAt = tick
    }
    s.charges++
  }
  s.readyAt[slot] = tick + Math.round(cooldown * HZ)
}

export function strideBoost(s: SkillState, moving: boolean, hitWallOrHurt: boolean) {
  if (s.hero !== 0) return
  if (hitWallOrHurt || !moving) {
    s.running = 0
    if (++s.stationary > HZ / 2 || hitWallOrHurt) s.boost = false
    return
  }
  s.stationary = 0
  if (++s.running >= 2 * HZ) s.boost = true
}
