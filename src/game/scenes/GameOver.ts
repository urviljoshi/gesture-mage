import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { InputController } from '../systems/InputController'
import { MenuView } from '../systems/MenuView'
import { saveBestScore } from '../bestScore'

export class GameOver extends Phaser.Scene {
  private readonly runtime: Runtime
  private menu!: MenuView
  private controls!: InputController
  private readyAt = 0
  private leaving = false
  constructor(runtime: Runtime) { super('GameOver'); this.runtime = runtime }
  create(data: { score: number; wave: number }): void {
    this.leaving = false; this.readyAt = performance.now() + 650
    const best = saveBestScore(data.score)
    this.menu = new MenuView(this, this.runtime, 'The portal endures', `SCORE  ${data.score}\nWAVE REACHED  ${data.wave}    /    BEST  ${best}\nMatch the weakness icon. Keep the combo alive.`, 'Push to play again\nSpace or click')
    const begin = (): void => {
      if (this.leaving || performance.now() < this.readyAt) return
      this.leaving = true; this.runtime.engine.reset(performance.now()); this.scene.start('Game')
    }
    this.controls = new InputController(this, this.runtime, { cast: begin, start: begin, mirror: () => { this.menu.battlefield.showCamera = !this.menu.battlefield.showCamera } })
  }
  update(): void { this.controls.update(); this.menu.update() }
}
