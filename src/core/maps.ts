import type { Dir, Point, Tile } from './model'

// Interior 11×9, surrounded by the same impassable border. Dots allow
// crates; underscores, bridges (=) and conveyor lanes stay clear.
export const maps = [
  {
    name: 'Vườn Bình Minh',
    description: 'Đường vườn rộng, nhiều thùng chứa vật phẩm.',
    density: 0.57,
    layout: [
      '...........',
      '.#.#.#.#.#.',
      '...........',
      '.#.#.#.#.#.',
      '...........',
      '.#.#.#.#.#.',
      '...........',
      '.#.#.#.#.#.',
      '...........',
    ],
  },
  {
    name: 'Xưởng Bánh Răng',
    description: 'Hành lang hẹp và băng chuyền đẩy theo hướng mũi tên.',
    density: 0.42,
    layout: [
      '...........',
      '.###.#.###.',
      '..>>>#.....',
      '.#.#...###.',
      '...#.^.#...',
      '.###...#.#.',
      '.....#<<<..',
      '.###.#.###.',
      '...........',
    ],
  },
  {
    name: 'Đảo Mây',
    description: 'Giữ những cây cầu nối đảo. Không thể vượt qua vực.',
    density: 0.4,
    layout: [
      '.....~.....',
      '.#..===..#.',
      '.....~.....',
      '..~==_==~..',
      '~=~~._.~~=~',
      '..~==_==~..',
      '.....~.....',
      '.#..===..#.',
      '.....~.....',
    ],
  },
  {
    name: 'Hầm Pha Lê',
    description: 'Nhiều ngã rẽ và hốc đá phát sáng để ẩn nấp.',
    density: 0.49,
    layout: [
      '....#.#....',
      '.#...._..#.',
      '..##.#..#..',
      '.#...#.##..',
      '...#...#...',
      '..##.#...#.',
      '..#..#.##..',
      '.#.._....#.',
      '....#.#....',
    ],
  },
  {
    name: 'Ga Tàu Sao',
    description: 'Đường ray dài xen kẽ sân ga rộng và các góc trú bom.',
    density: 0.44,
    layout: [
      '....___....',
      '.##..#..##.',
      '..._..._...',
      '...##.##...',
      '.___...___.',
      '...##.##...',
      '..._..._...',
      '.##..#..##.',
      '....___....',
    ],
  },
  {
    name: 'Lâu Đài Kẹo',
    description: 'Phá thùng mở cửa bí mật và vòng ra sau đối thủ.',
    density: 0.52,
    layout: [
      '...........',
      '.##.###.##.',
      '.#.......#.',
      '...##.##...',
      '.#.._._..#.',
      '...##.##...',
      '.#.......#.',
      '.##.###.##.',
      '...........',
    ],
  },
]

const arrows: Record<string, Dir> = { '>': 'right', '<': 'left', '^': 'up', v: 'down' }
export type Belt = Point & { dir: Dir }

export function board(map: number, spawns: Point[], random: () => number) {
  const { layout, density } = maps[map]
  const belts: Belt[] = []
  const bridges: Point[] = []
  const tiles = Array.from({ length: layout.length + 2 }, (_, y) =>
    Array.from({ length: layout[0].length + 2 }, (_, x): Tile => {
      const symbol = layout[y - 1]?.[x - 1]
      if (!symbol || symbol === '#') return 'wall'
      if (symbol === '~') return 'pit'
      if (symbol === '=') bridges.push({ x, y })
      if (arrows[symbol]) belts.push({ x, y, dir: arrows[symbol] })
      // Every spawn gets two independent routes out of an opening blast.
      if (symbol !== '.' || spawns.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) <= 3))
        return 'floor'
      return random() < density ? 'crate' : 'floor'
    }),
  )
  return { tiles, belts, bridges }
}
