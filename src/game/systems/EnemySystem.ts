import type Phaser from 'phaser'
import type { Element } from '../../gestures/controls'
import { Enemy, createEnemyTextures } from '../entities/Enemy'
import { applyStatus, damageFor, tickStatus, BASE_DAMAGE } from '../logic/combat'
import { ENEMIES, enemyWeakness, MAX_ENEMIES, wavePlan } from '../logic/waves'
import type { EnemyKind } from '../logic/waves'
import { chainTargets, project } from '../logic/space'
import { ELEMENT_STYLE } from '../palette'
import type { SpellEffects } from '../spellEffects'

export class EnemySystem {
  readonly enemies: Enemy[] = []
  private readonly scene: Phaser.Scene
  private readonly effects: SpellEffects
  private readonly onKill: (points: number, weak: boolean) => void
  private readonly onBreach: (damage: number) => void
  constructor(scene: Phaser.Scene, effects: SpellEffects, kill: (points: number, weak: boolean) => void, breach: (damage: number) => void) {
    this.scene = scene; this.effects = effects; this.onKill = kill; this.onBreach = breach
    createEnemyTextures(scene)
  }
  spawn(kind: EnemyKind, wave: number): void {
    if (this.enemies.length >= MAX_ENEMIES) return
    const plan = wavePlan(wave)
    this.enemies.push(new Enemy(this.scene, kind, kind === 'boss' ? 0.5 : 0.1 + Math.random() * 0.8, kind === 'boss' ? 0.68 : 0.48 + Math.random() * 0.36, plan.speed, plan.hp))
  }
  hit(enemy: Enemy, element: Element, base = BASE_DAMAGE, chained = false): void {
    if (!enemy.active) return
    const hit = damageFor(element, ENEMIES[enemy.kind].element, enemyWeakness(enemy.kind, enemy.age), base)
    const p = project(enemy), { width, height } = this.scene.scale
    const targets = element === 'lightning' && !chained ? chainTargets(enemy, this.enemies) : []
    enemy.hp -= hit.damage
    enemy.z = applyStatus(enemy.status, element, hit, enemy.z)
    this.effects.burst(p.x * width, p.y * height, element)
    this.effects.text(p.x * width, p.y * height - 18, `${hit.weak ? 'WEAK! ' : ''}${Math.round(hit.damage)}`, ELEMENT_STYLE[element].color)
    if (enemy.hp <= 0) this.kill(enemy, hit.weak)
    for (const target of targets) {
      const t = project(target)
      this.effects.chain(p.x * width, p.y * height, t.x * width, t.y * height)
      this.hit(target, element, base * 0.5, true)
    }
  }
  private kill(enemy: Enemy, weak: boolean): void {
    if (!enemy.active) return
    this.onKill(ENEMIES[enemy.kind].points, weak)
    const p = project(enemy)
    this.effects.burst(p.x * this.scene.scale.width, p.y * this.scene.scale.height, ENEMIES[enemy.kind].element, 24)
    this.remove(enemy)
  }
  private remove(enemy: Enemy): void {
    enemy.destroy()
    const index = this.enemies.indexOf(enemy)
    if (index >= 0) this.enemies.splice(index, 1)
  }
  update(dt: number, wave: number): void {
    for (const enemy of [...this.enemies]) {
      enemy.age += dt
      const status = tickStatus(enemy.status, dt)
      enemy.hp -= status.damage
      if (enemy.hp <= 0) { this.kill(enemy, status.weak); continue }
      enemy.z -= enemy.speed * status.travelTime
      if (enemy.kind === 'wraith') enemy.x = enemy.baseX + Math.sin(enemy.age * 1.7 + enemy.phase) * 0.12
      if (enemy.kind === 'bat') enemy.x = enemy.baseX + Math.sin(enemy.age * 5 + enemy.phase) * 0.09 + Math.sin(enemy.age * 9) * 0.035
      if (enemy.kind === 'boss' && enemy.age >= enemy.nextMinion) {
        enemy.nextMinion += 6
        this.spawn(Math.floor(enemy.age / 6) % 2 ? 'imp' : 'bat', wave)
      }
      if (enemy.z <= 0) { this.onBreach(ENEMIES[enemy.kind].damage); this.remove(enemy); continue }
      enemy.render(this.scene.scale.width, this.scene.scale.height)
    }
  }
}
