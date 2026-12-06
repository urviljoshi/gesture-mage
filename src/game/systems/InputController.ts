import type Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { ELEMENTS } from '../../gestures/controls'
import type { CastEvent } from '../../gestures/controls'

interface Actions { cast: (event: CastEvent) => void; pause?: () => void; debug?: () => void; mirror?: () => void; start?: () => void }
export class InputController {
  private pinchHeld = false
  private readonly scene: Phaser.Scene
  private readonly runtime: Runtime
  constructor(scene: Phaser.Scene, runtime: Runtime, actions: Actions) {
    this.scene = scene; this.runtime = runtime
    const controls = runtime.engine.controls
    const cast = (): void => {
      this.setKeyboardMode(true)
      if (actions.start) { actions.start(); return }
      const p = scene.input.activePointer
      controls.cast(p.x / scene.scale.width, p.y / scene.scale.height, 0.65, performance.now())
    }
    const keydown = (event: KeyboardEvent): void => {
      if (event.code === 'Space') event.preventDefault()
      if (event.repeat) return
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && index >= 0 && index < 4) { this.setKeyboardMode(true); controls.selectElement(ELEMENTS[index], performance.now()) }
      if (event.code === 'Space') cast()
      switch (event.key.toLowerCase()) {
        case 'h': controls.setSwapHands(!controls.swapHands); break
        case 'k':
          if (actions.start && runtime.tracker.status !== 'running') { runtime.tracker.stop(); this.setKeyboardMode(true); actions.start() }
          else this.setKeyboardMode(!runtime.keyboardMode)
          break
        case 't': this.setKeyboardMode(true); this.pinchHeld = true; break
        case 'p': case 'escape': actions.pause?.(); break
        case 'd': actions.debug?.(); break
        case 'm': actions.mirror?.(); break
      }
    }
    const keyup = (event: KeyboardEvent): void => { if (event.key.toLowerCase() === 't') this.pinchHeld = false }
    const pointer = (p: Phaser.Input.Pointer): void => { if (p.leftButtonDown()) cast() }
    const blur = (): void => { this.pinchHeld = false }
    scene.input.keyboard?.on('keydown', keydown)
    scene.input.keyboard?.on('keyup', keyup)
    scene.input.on('pointerdown', pointer)
    scene.game.events.on('blur', blur)
    const unsubscribe = controls.onEvent(event => { if (event.type === 'cast') actions.cast(event) })
    scene.events.once('shutdown', () => {
      unsubscribe(); scene.input.keyboard?.off('keydown', keydown); scene.input.keyboard?.off('keyup', keyup)
      scene.input.off('pointerdown', pointer); scene.game.events.off('blur', blur)
    })
  }
  setKeyboardMode(enabled: boolean): void {
    if (!enabled && this.runtime.tracker.status !== 'running') return
    if (enabled === this.runtime.keyboardMode) return
    this.runtime.engine.reset(performance.now()); this.runtime.keyboardMode = enabled; this.pinchHeld = false
  }
  update(): void {
    if (this.runtime.tracker.status === 'error' || this.runtime.tracker.status === 'stopped') this.setKeyboardMode(true)
    if (this.runtime.keyboardMode) {
      const p = this.scene.input.activePointer
      this.runtime.engine.feedFallback(p.x / this.scene.scale.width, p.y / this.scene.scale.height, this.pinchHeld ? 'pinch' : 'open_palm', this.pinchHeld, performance.now())
    }
  }
}
