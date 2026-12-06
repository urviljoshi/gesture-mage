import Phaser from 'phaser'
import type { CastEvent, Element } from '../../gestures/controls'
import { aimTarget, overlaps, project } from '../logic/space'
import { ENEMIES } from '../logic/waves'
import { ELEMENT_STYLE } from '../palette'
import type { EnemySystem } from './EnemySystem'
import type { SpellEffects } from '../spellEffects'

interface Projectile { active: boolean; x: number; y: number; z: number; speed: number; element: Element; view: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }
export class ProjectileSystem {
  private readonly pool: Projectile[]
  private readonly scene: Phaser.Scene
  private readonly enemies: EnemySystem
  private readonly effects: SpellEffects
  constructor(scene: Phaser.Scene, enemies: EnemySystem, effects: SpellEffects) {
    this.scene = scene; this.enemies = enemies; this.effects = effects
    this.pool = Array.from({ length: 32 }, () => ({ active: false, x: 0, y: 0, z: 0, speed: 1, element: 'fire',
      view: scene.add.image(0, 0, 'spell-fire').setVisible(false), glow: scene.add.image(0, 0, 'orb').setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
    }))
  }
  cast(event: CastEvent): boolean {
    const shot = this.pool.find(item => !item.active)
    if (!shot) return false
    Object.assign(shot, { active: true, x: event.x, y: event.y, z: 0, speed: 1.15 + event.strength * 0.4, element: event.element })
    shot.view.setTexture(`spell-${event.element}`).setTint(ELEMENT_STYLE[event.element].color).setVisible(true)
    shot.glow.setTint(ELEMENT_STYLE[event.element].color).setVisible(true)
    this.effects.burst(event.x * this.scene.scale.width, event.y * this.scene.scale.height, event.element, 18)
    this.render(shot)
    return true
  }
  update(dt: number): void {
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)))
    for (const shot of this.pool) {
      if (!shot.active) continue
      for (let step = 0; step < steps && shot.active; step++) {
        const target = aimTarget(shot, this.enemies.enemies)
        if (target) {
          const bend = 1 - Math.exp(-5 * dt / steps)
          shot.x += (target.x - shot.x) * bend; shot.y += (target.y - shot.y) * bend
        }
        shot.z += shot.speed * dt / steps
        const enemy = this.enemies.enemies.find(item => overlaps(shot, item, ENEMIES[item.kind].radius, this.scene.scale.width, this.scene.scale.height))
        if (enemy) { this.enemies.hit(enemy, shot.element); shot.active = false }
        if (shot.z >= 1) shot.active = false
      }
      this.render(shot)
    }
  }
  private render(shot: Projectile): void {
    const p = project(shot), x = p.x * this.scene.scale.width, y = p.y * this.scene.scale.height
    shot.view.setVisible(shot.active).setPosition(x, y).setScale(p.scale * 1.5).setAlpha(p.alpha).setDepth(12 + (1 - shot.z) * 80)
    shot.glow.setVisible(shot.active).setPosition(x, y).setScale(p.scale * 1.8).setAlpha(p.alpha * 0.7).setDepth(11 + (1 - shot.z) * 80)
  }
}
