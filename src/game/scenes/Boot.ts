import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { InputController } from '../systems/InputController'
import { MenuView } from '../systems/MenuView'

export class Boot extends Phaser.Scene {
  private readonly runtime: Runtime
  private menu!: MenuView
  private controls!: InputController
  private started = false
  constructor(runtime: Runtime) { super('Boot'); this.runtime = runtime }
  create(): void {
    this.started = false
    this.menu = new MenuView(this, this.runtime, 'Gesture Mage', 'LEFT HAND / SELECT          RIGHT HAND / CAST\n1 Fire · 2 Ice · 3 Lightning · 4 Earth\nHold finger count           Push an open palm\n\nAim toward an enemy. Cast its weakness icon.\nH swaps hands / Mouse + 1–4 works too.', 'Push to begin\nSpace or click')
    this.controls = new InputController(this, this.runtime, {
      cast: () => this.begin(), start: () => this.begin(),
      mirror: () => { this.menu.battlefield.showCamera = !this.menu.battlefield.showCamera },
    })
    void this.runtime.tracker.start().catch(() => { this.runtime.keyboardMode = true })
  }
  private begin(): void {
    if (this.started) return
    this.started = true
    // Cancel a pending permission/model request when entering fallback play.
    if (this.runtime.keyboardMode && this.runtime.tracker.status !== 'running') this.runtime.tracker.stop()
    this.runtime.engine.reset(performance.now())
    this.scene.start('Game')
  }
  update(): void { this.controls.update(); this.menu.update() }
}
