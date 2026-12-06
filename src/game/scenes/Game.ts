import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import type { CastEvent } from '../../gestures/controls'
import { awardKill, hurtPlayer, newPlayer, regenerate, spendMana } from '../logic/combat'
import { WaveClock } from '../logic/waves'
import { PauseState } from '../logic/pause'
import { SpellEffects } from '../spellEffects'
import { Battlefield } from '../systems/Battlefield'
import { InputController } from '../systems/InputController'
import { EnemySystem } from '../systems/EnemySystem'
import { ProjectileSystem } from '../systems/ProjectileSystem'
import { HandVisuals } from '../systems/HandVisuals'
import { HUD } from '../systems/HUD'

export class Game extends Phaser.Scene {
  private readonly runtime: Runtime
  private player = newPlayer()
  private waves = new WaveClock()
  private pause = new PauseState()
  private battlefield!: Battlefield
  private controls!: InputController
  private effects!: SpellEffects
  private enemies!: EnemySystem
  private projectiles!: ProjectileSystem
  private hands!: HandVisuals
  private hud!: HUD
  private ended = false
  constructor(runtime: Runtime) { super('Game'); this.runtime = runtime }
  create(): void {
    this.player = newPlayer(); this.waves = new WaveClock(); this.pause = new PauseState(); this.ended = false
    this.battlefield = new Battlefield(this, this.runtime)
    this.effects = new SpellEffects(this)
    this.enemies = new EnemySystem(this, this.effects,
      (points, weak) => { awardKill(this.player, points, weak) },
      damage => {
        hurtPlayer(this.player, damage)
        this.cameras.main.flash(200, 190, 20, 40, true)
        this.cameras.main.shake(200, 0.008)
      })
    this.projectiles = new ProjectileSystem(this, this.enemies, this.effects)
    this.hands = new HandVisuals(this, this.runtime)
    this.hud = new HUD(this, this.runtime)
    this.controls = new InputController(this, this.runtime, {
      cast: event => this.cast(event), pause: () => { this.pause.manual = !this.pause.manual },
      debug: () => { this.hud.debugVisible = !this.hud.debugVisible; this.hands.debugVisible = this.hud.debugVisible },
      mirror: () => { this.battlefield.showCamera = !this.battlefield.showCamera },
    })
    const blur = (): void => { this.pause.manual = true }
    this.game.events.on('blur', blur)
    this.events.once('shutdown', () => this.game.events.off('blur', blur))
  }
  private cast(event: CastEvent): void {
    if (this.ended || this.pause.active) return
    if (!spendMana(this.player)) {
      const x = event.x * this.scale.width, y = event.y * this.scale.height
      this.effects.burst(x, y, event.element, 4); this.effects.text(x, y - 30, 'No mana', 0xaeb9cd)
      return
    }
    this.projectiles.cast(event)
  }
  update(_time: number, delta: number): void {
    if (this.ended) return
    const dt = Math.min(0.1, delta / 1000)
    this.controls.update(); this.battlefield.update()
    const cameraMode = !this.runtime.keyboardMode && this.runtime.tracker.status === 'running'
    const fresh = performance.now() - (this.runtime.frameAt ?? 0) < 500
    this.pause.update(dt, cameraMode, fresh && this.runtime.engine.hands.length > 0)
    this.effects.pause(this.pause.active)
    this.hands.update(this.pause.active ? 0 : dt)
    if (!this.pause.active) {
      regenerate(this.player, dt)
      const kind = this.waves.update(dt, this.enemies.enemies.length)
      if (kind) this.enemies.spawn(kind, this.waves.wave)
      this.enemies.update(dt, this.waves.wave)
      this.projectiles.update(dt)
      this.effects.update(dt)
      if (this.player.health <= 0) {
        this.ended = true
        this.scene.start('GameOver', { score: this.player.score, wave: Math.max(1, this.waves.wave) })
        return
      }
    }
    const resting = this.waves.resting && this.enemies.enemies.length === 0
    const next = this.waves.wave + 1
    const banner = resting ? `Wave ${next}${next % 5 === 0 ? ' / COLOSSUS' : ''}\n${Math.ceil(this.waves.breather)}` : ''
    this.hud.update(this.player, this.waves.wave, banner, this.pause.message)
  }
}
