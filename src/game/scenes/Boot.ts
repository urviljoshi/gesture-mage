import Phaser from 'phaser'
import type { Runtime } from '../runtime'

export class Boot extends Phaser.Scene {
  private runtime: Runtime
  private statusText!: Phaser.GameObjects.Text
  private title!: Phaser.GameObjects.Text
  private eyebrow!: Phaser.GameObjects.Text
  private hint!: Phaser.GameObjects.Text
  private keyboard!: Phaser.GameObjects.Text
  private started = false

  constructor(runtime: Runtime) { super('Boot'); this.runtime = runtime }

  create(): void {
    this.cameras.main.setBackgroundColor('#0b0915')
    this.eyebrow = this.add.text(0, 0, 'THE ARCANE PLAYGROUND', { fontFamily: 'monospace', fontSize: '12px', color: '#b1a0d1', letterSpacing: 4 }).setOrigin(0.5)
    this.title = this.add.text(0, 0, 'Gesture Mage', { fontFamily: 'Georgia, serif', fontSize: '64px', color: '#eee6ff' }).setOrigin(0.5)
    this.statusText = this.add.text(0, 0, 'Allow camera to begin', { fontFamily: 'sans-serif', fontSize: '18px', color: '#c4bbd8', align: 'center' }).setOrigin(0.5)
    this.hint = this.add.text(0, 0, 'Your hands are the spell.\nCamera processing stays on your device.', { fontFamily: 'sans-serif', fontSize: '14px', color: '#8f85a4', align: 'center', lineSpacing: 8 }).setOrigin(0.5)
    this.keyboard = this.add.text(0, 0, 'Use keyboard & mouse  [K]', { fontFamily: 'sans-serif', fontSize: '15px', color: '#dfcbff', backgroundColor: '#2b203e', padding: { x: 22, y: 14 } }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    const skip = (): void => {
      this.runtime.keyboardMode = true
      this.runtime.tracker.stop()
      this.begin()
    }
    this.keyboard.on('pointerdown', skip)
    this.input.keyboard?.on('keydown-K', skip)
    this.layout()
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.layout, this)
      this.input.keyboard?.off('keydown-K', skip)
    })
    void this.runtime.tracker.start().then(() => {
      if (this.runtime.tracker.status === 'running') this.begin()
    }).catch(() => {
      this.runtime.keyboardMode = true
      this.begin()
    })
  }

  private begin(): void {
    if (this.started) return
    this.started = true
    this.scene.start('Game')
  }

  private layout(): void {
    const { width, height } = this.scale
    const center = height * 0.43
    this.eyebrow.setPosition(width / 2, center - 78)
    this.title.setFontSize(Math.min(64, width / 8)).setPosition(width / 2, center - 20)
    this.statusText.setPosition(width / 2, center + 52).setWordWrapWidth(width - 40)
    this.hint.setPosition(width / 2, center + 112).setWordWrapWidth(width - 40)
    this.keyboard.setPosition(width / 2, center + 192)
  }

  update(): void {
    if (this.runtime.tracker.status === 'loading') this.statusText.setText('Awakening the hand model…')
  }
}
