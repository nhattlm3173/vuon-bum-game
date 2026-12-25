import type Phaser from 'phaser'
import type { Dir } from '../core/model'

export const CELL = 96
export const center = (n: number) => (n + 0.5) * CELL
export const direction = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
} satisfies Record<Dir, number>
export const TAU = Math.PI * 2
const FRAME = 112
const atlases = {
  tiles: [
    'sand',
    'sun',
    'sprig',
    'block',
    'hedge',
    'flowers',
    'aqua',
    'coral',
    'honey',
    'gear',
    'corner',
    'frond',
    'shell',
    'hot',
    'spark',
    'warning',
    'wood',
    'star',
    'bomb',
    'range',
    'speed',
    'shadow',
    'plus',
    'ring',
  ],
  world: [
    'plate',
    'grille',
    'edge',
    'pipes',
    'belt',
    'arrows',
    'machine',
    'shuttle',
    'marble',
    'bridge',
    'sky',
    'clouds',
    'pillar',
    'beacon',
    'puff',
    'arch',
    'amethyst',
    'cluster',
    'cave',
    'gems',
    'platform',
    'train',
    'tracks',
    'clock',
    'sugar',
    'wafer',
    'icing',
    'swirl',
    'lantern',
    'tower',
    'nova',
    'shard',
    'barrier',
    'trap',
    'lamp',
    'armor',
    'leaf',
    'roots',
    'bolt',
    'bubble',
    'exit',
    'door',
    'switch',
    'chest',
    'health',
    'core',
    'lock',
    'arrow',
  ],
} as const
type Sheet = keyof typeof atlases
export type Frame = (typeof atlases)[Sheet][number]
const sheets = Object.keys(atlases) as Sheet[]
const source = new Map<Frame, Sheet>()
for (const sheet of sheets) for (const frame of atlases[sheet]) source.set(frame, sheet)

export function preloadArt(scene: Phaser.Scene) {
  for (const name of sheets) scene.load.svg(name + '-svg', './garden/' + name + '.svg')
  for (const name of ['weapons', 'enemies']) {
    scene.load.spritesheet(name, './art/' + name + '.webp', { frameWidth: 240, frameHeight: 240 })
  }
}

// Rasterize vector art once. A single pooled image can be shared by effects
// across both modes, and hiding unused images also handles a change of scene.
export class Brush {
  private pool: Phaser.GameObjects.Image[] = []
  private used = 0
  readonly ground: Phaser.GameObjects.Graphics
  readonly warning: Phaser.GameObjects.Graphics
  readonly air: Phaser.GameObjects.Graphics
  readonly hud: Phaser.GameObjects.Graphics

  constructor(private scene: Phaser.Scene) {
    for (const name of sheets) {
      const image = scene.textures.get(name + '-svg').getSourceImage() as HTMLImageElement
      const atlas = scene.textures.createCanvas(name, image.width, image.height)!
      atlas.context.drawImage(image, 0, 0)
      atlas.refresh()
      const columns = image.width / FRAME
      atlases[name].forEach((id, i) =>
        atlas.add(id, 0, (i % columns) * FRAME, Math.floor(i / columns) * FRAME, FRAME, FRAME),
      )
    }
    this.ground = scene.add.graphics().setDepth(3)
    this.warning = scene.add.graphics().setDepth(9)
    this.air = scene.add.graphics().setDepth(32)
    this.hud = scene.add.graphics().setDepth(42)
  }

  begin() {
    this.used = 0
    this.ground.clear()
    this.warning.clear()
    this.air.clear()
    this.hud.clear()
  }

  end() {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false)
  }

  stamp(name: Frame, x: number, y: number, depth: number, scale = 1, alpha = 1, angle = 0) {
    return this.sprite(source.get(name)!, name, x, y, depth)
      .setScale(scale)
      .setAlpha(alpha)
      .setAngle(angle)
  }

  sprite(sheet: string, frame: number | string, x: number, y: number, depth: number) {
    const i = this.used++
    const item = (this.pool[i] ??= this.scene.add.image(x, y, sheet, frame))
    if (item.depth !== depth) item.setDepth(depth)
    if (item.texture.key !== sheet) item.setTexture(sheet, frame)
    else item.setFrame(frame)
    return item
      .setPosition(x, y)
      .setVisible(true)
      .setAlpha(1)
      .setScale(1)
      .setAngle(0)
      .setFlip(false, false)
  }
}

export function drawCell(
  scene: Phaser.Scene,
  ctx: CanvasRenderingContext2D,
  id: Frame,
  x: number,
  y: number,
  scale = 1,
  angle = 0,
  alpha = 1,
  flip = false,
) {
  const f = scene.textures.getFrame(source.get(id)!, id)
  ctx.save()
  ctx.translate(x, y)
  if (angle) ctx.rotate(angle)
  ctx.scale(flip ? -scale : scale, scale)
  ctx.globalAlpha = alpha
  ctx.drawImage(
    f.source.image as HTMLCanvasElement,
    f.cutX,
    f.cutY,
    FRAME,
    FRAME,
    -FRAME / 2,
    -FRAME / 2,
    FRAME,
    FRAME,
  )
  ctx.restore()
}
