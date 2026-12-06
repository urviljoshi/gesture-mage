import Phaser from 'phaser'
import './style.css'
import { HandTracker } from './tracking/HandTracker'
import { GestureEngine } from './gestures/GestureEngine'
import { Boot } from './game/scenes/Boot'
import { Game } from './game/scenes/Game'
import { GameOver } from './game/scenes/GameOver'
import type { Runtime } from './game/runtime'

const runtime: Runtime = { tracker: new HandTracker(), engine: new GestureEngine(), keyboardMode: false }
const unsubscribe = runtime.tracker.onFrame(frame => {
  runtime.frameAt = performance.now()
  if (!runtime.keyboardMode) runtime.engine.feed(frame)
})

const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'app', backgroundColor: '#0b0915',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  scene: [new Boot(runtime), new Game(runtime), new GameOver(runtime)],
  render: { antialias: true },
})

const stop = (): void => runtime.tracker.stop()
window.addEventListener('pagehide', stop)
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('pagehide', stop)
    unsubscribe()
    runtime.tracker.stop()
    runtime.tracker.video.remove()
    game.destroy(true)
  })
}
