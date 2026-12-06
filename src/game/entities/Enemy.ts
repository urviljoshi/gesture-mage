import Phaser from 'phaser'
import { ENEMIES, enemyWeakness } from '../logic/waves'
import type { EnemyKind } from '../logic/waves'
import { freshStatus } from '../logic/combat'
import { project } from '../logic/space'
import { ELEMENT_STYLE } from '../palette'

export function createEnemyTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('enemy-imp')) return
  const g = scene.make.graphics({ x: 0, y: 0 })
  for (const kind of ['imp', 'wraith', 'golem', 'bat', 'boss'] as const) {
    g.clear().fillStyle(0xffffff)
    if (kind === 'imp') g.fillEllipse(64, 70, 48, 65).fillTriangle(40, 47, 38, 12, 59, 38).fillTriangle(69, 38, 90, 12, 88, 47)
    if (kind === 'wraith') g.fillEllipse(64, 49, 46, 61).fillTriangle(42, 53, 25, 113, 69, 85).fillTriangle(63, 55, 102, 110, 80, 55)
    if (kind === 'golem' || kind === 'boss') {
      g.fillRoundedRect(39, 20, 50, 33, 6).fillRoundedRect(29, 52, 70, 47, 5).fillRect(10, 55, 17, 48).fillRect(101, 55, 17, 48).fillRect(34, 97, 23, 26).fillRect(71, 97, 23, 26)
      if (kind === 'boss') g.fillTriangle(39, 22, 40, 2, 55, 22).fillTriangle(55, 22, 64, 0, 74, 22).fillTriangle(74, 22, 88, 2, 89, 22)
    }
    if (kind === 'bat') g.fillEllipse(64, 65, 28, 48).fillTriangle(58, 63, 2, 27, 20, 90).fillTriangle(70, 63, 126, 27, 108, 90)
    g.fillStyle(0x131021).fillRect(48, 43, 11, 6).fillRect(70, 43, 11, 6)
    g.generateTexture(`enemy-${kind}`, 128, 128)
  }
  g.destroy()
}

export class Enemy {
  x: number
  y: number
  z = 1
  age = 0
  hp: number
  readonly maxHp: number
  readonly kind: EnemyKind
  readonly speed: number
  readonly baseX: number
  readonly phase: number
  readonly status = freshStatus()
  nextMinion = 6
  active = true
  readonly view: Phaser.GameObjects.Container
  private readonly body: Phaser.GameObjects.Image
  private readonly aura: Phaser.GameObjects.Image
  private readonly icon: Phaser.GameObjects.Image
  private readonly bar: Phaser.GameObjects.Rectangle
  private readonly hint: Phaser.GameObjects.Text
  constructor(scene: Phaser.Scene, kind: EnemyKind, x: number, y: number, speed: number, health: number) {
    this.kind = kind; this.x = x; this.baseX = x; this.y = y; this.phase = x * 27
    this.speed = ENEMIES[kind].speed * speed
    this.hp = this.maxHp = ENEMIES[kind].hp * health
    const size = ENEMIES[kind].radius * 2.6
    this.aura = scene.add.image(0, 0, 'orb').setDisplaySize(size * 2.4, size * 2.4).setBlendMode(Phaser.BlendModes.ADD)
    this.body = scene.add.image(0, 0, `enemy-${kind}`).setDisplaySize(size, size)
    this.icon = scene.add.image(0, -size * 0.64, 'spell-ice').setDisplaySize(26, 26)
    this.bar = scene.add.rectangle(-size / 2, size * 0.55, size, 5, 0xffffff).setOrigin(0, 0.5)
    this.hint = scene.add.text(0, -size * 0.64 - 30, '', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff', backgroundColor: '#0b0915bb' }).setOrigin(0.5)
    this.view = scene.add.container(0, 0, [this.aura, this.body, this.icon, this.bar, this.hint])
  }
  render(width: number, height: number): void {
    const p = project(this), spec = ENEMIES[this.kind], weak = enemyWeakness(this.kind, this.age)
    const color = ELEMENT_STYLE[weak].color
    this.view.setPosition(p.x * width, p.y * height).setScale(p.scale).setAlpha(p.alpha).setDepth(10 + (1 - this.z) * 80)
    this.body.setTint(this.status.slowRemaining > 0 ? 0x66e9ff : ELEMENT_STYLE[spec.element].color)
    const warning = this.kind === 'boss' && this.age % 4 > 3
    this.aura.setTint(this.kind === 'boss' ? color : ELEMENT_STYLE[spec.element].color).setAlpha(warning ? 0.45 + Math.sin(this.age * 22) * 0.25 : 0.45)
    this.icon.setTexture(`spell-${weak}`).setTint(color)
    this.bar.setScale(Math.max(0, this.hp / this.maxHp), 1).setFillStyle(color)
    this.hint.setText(this.kind === 'boss' ? `COLOSSUS / ${ELEMENT_STYLE[weak].name.toUpperCase()}${warning ? ' !' : ''}` : '')
  }
  destroy(): void { this.active = false; this.view.destroy() }
}
