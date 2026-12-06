import Phaser from 'phaser'
import type { CastEvent, Element } from '../gestures/controls'
import { ELEMENTS } from '../gestures/controls'
import { ELEMENT_STYLE } from './palette'

/** Local graphics only: ember, crystal, zigzag and angular stone silhouettes. */
export function createSpellTextures(scene: Phaser.Scene): void {
  const graphics = scene.make.graphics({ x: 0, y: 0 })
  for (const element of ELEMENTS) {
    graphics.clear().fillStyle(0xffffff)
    if (element === 'fire') graphics.fillEllipse(16, 16, 13, 25).fillTriangle(10, 12, 18, 2, 22, 19)
    if (element === 'ice') graphics.fillTriangle(16, 1, 8, 22, 16, 30).fillTriangle(16, 1, 24, 22, 16, 30)
    if (element === 'lightning') {
      graphics.lineStyle(4, 0xffffff).beginPath().moveTo(22, 2).lineTo(10, 13).lineTo(22, 16).lineTo(8, 30).strokePath()
    }
    if (element === 'earth') graphics.fillPoints([[7, 5], [23, 3], [30, 15], [22, 28], [5, 25], [2, 13]].map(([x, y]) => new Phaser.Math.Vector2(x, y)), true)
    graphics.generateTexture(`spell-${element}`, 32, 32)
  }
  graphics.destroy()
}

export class SpellEffects {
  private readonly scene: Phaser.Scene
  private readonly emitters = new Map<Element, Phaser.GameObjects.Particles.ParticleEmitter>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    createSpellTextures(scene)
    for (const element of ELEMENTS) {
      this.emitters.set(element, scene.add.particles(0, 0, `spell-${element}`, {
        emitting: false, tint: ELEMENT_STYLE[element].color,
        lifespan: { min: 220, max: element === 'lightning' ? 340 : 650 },
        speed: { min: 80, max: 240 },
        gravityY: element === 'earth' ? 380 : element === 'fire' ? -100 : 0,
        scale: { start: element === 'earth' ? 0.55 : 0.4, end: 0 },
        rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 },
        blendMode: element === 'earth' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD,
      }).setDepth(4))
    }
  }

  cast(event: CastEvent): void {
    const scene = this.scene
    const x = event.x * scene.scale.width
    const y = event.y * scene.scale.height
    const color = ELEMENT_STYLE[event.element].color
    this.emitters.get(event.element)?.emitParticleAt(x, y, 16 + Math.round(event.strength * 16))
    const glow = scene.add.image(0, 0, 'orb').setTint(color).setScale(1.5).setBlendMode(Phaser.BlendModes.ADD)
    const core = scene.add.image(0, 0, `spell-${event.element}`).setTint(color).setScale(1.5)
    const projectile = scene.add.container(x, y, [glow, core]).setDepth(3)
    scene.tweens.add({
      targets: projectile, x: scene.scale.width * 0.5, y: scene.scale.height * 0.38,
      scale: 0.04, alpha: 0, duration: 850 - event.strength * 250, ease: 'Cubic.Out',
      onComplete: () => projectile.destroy(),
    })
    scene.tweens.add({ targets: core, angle: event.element === 'lightning' ? 35 : 220, duration: 600 })
    scene.cameras.main.shake(100, 0.0015 + event.strength * 0.001)
  }
}
