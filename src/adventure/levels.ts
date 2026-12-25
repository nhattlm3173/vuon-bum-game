import type { Point } from '../core/model'
import type { Run, Item, Block } from './model'
import { monsters, combat } from './catalog'

// Each sketch describes the 11×9 interior. The loader supplies the outer stone rim.
// S start, E exit, W featured weapon, H potion, C chest, N core, G switch, D door,
// A→a shuttle rail. Enemy glyphs r/t/s/j/b match catalog order. R is elite, B boss.
const stages = [
  {
    name: 'Lối vào vườn',
    objective: 'Dọn đàn bọ trong vườn',
    weapon: 1,
    chest: 2,
    sketch: [
      '....H.....E',
      '..##...##..',
      '.......r...',
      '...#.......',
      'SW.......r.',
      '...#.......',
      '.......r...',
      '..##...##..',
      'C..........',
    ],
  },
  {
    name: 'Mê cung lá',
    objective: 'Cắt đuôi bầy bọ trong mê cung',
    weapon: 2,
    chest: 5,
    sketch: [
      '....r....H.',
      '.##..###...',
      '....#....j.',
      '.#..#.##...',
      '.r..#....#.',
      '...###...#.',
      '.#.....s.#.',
      '.#.##......',
      'SW..C.#...E',
    ],
  },
  {
    name: 'Sân gai',
    objective: 'Hạ Vua Gai và đội hộ vệ',
    weapon: 3,
    chest: 1,
    sketch: [
      '....H.....E',
      '.#.......#.',
      '.#....r..#.',
      '...........',
      'SW......B..',
      '...........',
      '.#....r..#.',
      '.#.......#.',
      '....C......',
    ],
  },
  {
    name: 'Trục truyền',
    objective: 'Mở cổng và hạ các tháp bắn',
    weapon: 4,
    chest: 2,
    sketch: [
      'SW...#....E',
      '..#..#..t..',
      '.....#.....',
      '.Aa..#..##.',
      '....rD...C.',
      '.##..#..##.',
      '.....#.....',
      '.H.r.#..t..',
      '....G#.....',
    ],
  },
  {
    name: 'Xưởng rèn',
    objective: 'Bật hai công tắc và dọn xưởng',
    weapon: 5,
    chest: 4,
    sketch: [
      'G....#...HE',
      '.###.#.###.',
      '...r.D...t.',
      '.....#.....',
      'SW#..#.Aa..',
      '..#..#...#.',
      '...b.D..s..',
      '.##..#...#.',
      'G...j#...C.',
    ],
  },
  {
    name: 'Buồng áp suất',
    objective: 'Mở khóa buồng và hạ Lò Hơi',
    weapon: 6,
    chest: 3,
    sketch: [
      'G..#......E',
      '...#..#....',
      '.r.#....N..',
      '...#.......',
      '...D....B..',
      '.Aa#.......',
      '...#....H..',
      '...#..#....',
      'SW.#..t...C',
    ],
  },
  {
    name: 'Cầu gió',
    objective: 'Băng qua cầu và hạ bọ tinh anh',
    weapon: 7,
    chest: 6,
    sketch: [
      '...~..j~..E',
      '...~...~.t.',
      '....R......',
      '.~~~.#.~~..',
      'SW...#....H',
      '...~.#.~~~.',
      '.~.~..b....',
      '.~...~..~..',
      'C~...~..~s.',
    ],
  },
  {
    name: 'Tháp chòm sao',
    objective: 'Dọn sạch hai nhánh tháp',
    weapon: 3,
    chest: 7,
    sketch: [
      '....~E~...C',
      '.t..~.~..~.',
      '.~~.....r..',
      '.....#..~~.',
      '.j.#.#.#.t.',
      '.....R.....',
      '.~..~~~..~.',
      '.~....b..~.',
      'SW.~.H.~...',
    ],
  },
  {
    name: 'Đỉnh trời',
    objective: 'Đánh bại ba giai đoạn của Chúa Bão',
    weapon: 4,
    chest: 6,
    sketch: [
      'C..~.E.~..H',
      '~~.~...~.~~',
      '.....B.....',
      '...#...#...',
      '.j.......s.',
      '~~.......~~',
      '...#...#...',
      '.~.......~.',
      'H~..SW...~N',
    ],
  },
]

export const levels = stages.map((s, i) => {
  const tiles: Run['tiles'] = []
  const items: Item[] = []
  const enemies: (Point & { kind: number; elite: boolean })[] = []
  const switches: Point[] = []
  const doors: Point[] = []
  const blocks: Block[] = []
  const start = { x: 0, y: 0 }
  const exit = { x: 0, y: 0 }
  const rim = '#'.repeat(13)
  const rows = [rim, ...s.sketch.map((line) => '#' + line + '#'), rim]
  rows.forEach((line, y) => {
    tiles.push(
      [...line].map((symbol, x) => {
        const p = { x, y }
        switch (symbol) {
          case '#':
            return 'wall'
          case '~':
            return 'pit'
          case 'S':
            Object.assign(start, p)
            break
          case 'E':
            Object.assign(exit, p)
            break
          case 'W':
            items.push({ ...p, kind: 'weapon', weapon: s.weapon })
            break
          case 'C':
            items.push({ ...p, kind: 'chest', weapon: s.chest })
            break
          case 'H':
            items.push({ ...p, kind: 'health', weapon: -1 })
            break
          case 'N':
            items.push({ ...p, kind: 'core', weapon: -1 })
            break
          case 'G':
            switches.push(p)
            break
          case 'D':
            doors.push(p)
            break
          case 'A':
            blocks.push({ ...p, from: p, to: { x: x + 1, y }, nextAt: 90, moving: false })
            break
          case 'a':
          case '.':
            break
          case 'B':
            enemies.push({ ...p, kind: 5 + Math.floor(i / 3), elite: false })
            break
          default:
            enemies.push({ ...p, kind: 'rtsjb'.indexOf(symbol.toLowerCase()), elite: symbol === 'R' })
        }
        return 'floor'
      }),
    )
  })
  return {
    ...s,
    width: 13,
    height: 11,
    start,
    exit,
    tiles,
    enemies,
    items,
    switches,
    doors,
    blocks,
    region: ['Khu Vườn', 'Xưởng Máy', 'Thành Phố Trên Mây'][Math.floor(i / 3)],
    reward: [60, 80, 120, 100, 120, 180, 140, 160, 240][i],
    replay: 10 + Math.floor(i / 3) * 5,
    next: i < 8 ? i + 1 : null,
  }
})

export function spawnEnemies(index: number): Run['enemies'] {
  return levels[index].enemies.map((spawn, id) => {
    const hp = spawn.elite ? combat.eliteHp : monsters[spawn.kind].hp
    return {
      ...spawn,
      id,
      hp,
      maxHp: hp,
      phase: 1,
      boss: spawn.kind >= 5,
      angle: Math.PI,
      hitAt: -100,
      jumpAt: -100,
      stunUntil: 0,
      rootUntil: 0,
      slowUntil: 0,
      luredUntil: 0,
      slows: [],
      attack: null,
      nextAt: 90 + id * 12,
      pattern: 0,
      waypoint: null,
    }
  })
}
