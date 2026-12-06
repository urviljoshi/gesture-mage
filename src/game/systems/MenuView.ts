import type Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { Battlefield } from './Battlefield'

export class MenuView {
  readonly battlefield: Battlefield
  private readonly scene: Phaser.Scene
  private readonly runtime: Runtime
  private readonly title: Phaser.GameObjects.Text
  private readonly eyebrow: Phaser.GameObjects.Text
  private readonly body: Phaser.GameObjects.Text
  private readonly prompt: Phaser.GameObjects.Text
  private readonly status: Phaser.GameObjects.Text
  constructor(scene: Phaser.Scene, runtime: Runtime, title: string, body: string, prompt: string) {
    this.scene = scene; this.runtime = runtime
    this.battlefield = new Battlefield(scene, runtime)
    this.eyebrow = scene.add.text(0, 0, 'M I R R O R   /   B A T T L E F I E L D', { fontFamily: 'monospace', fontSize: '12px', color: '#bca5df' }).setOrigin(0.5)
    this.title = scene.add.text(0, 0, title, { fontFamily: 'Georgia, serif', fontSize: '64px', color: '#eee6ff' }).setOrigin(0.5)
    this.body = scene.add.text(0, 0, body, { fontFamily: 'monospace', fontSize: '16px', color: '#cfc1e7', align: 'center', lineSpacing: 12 }).setOrigin(0.5)
    this.prompt = scene.add.text(0, 0, prompt, { fontFamily: 'Georgia, serif', fontSize: '25px', color: '#ffffff', backgroundColor: '#39264bcc', padding: { x: 25, y: 15 }, align: 'center' }).setOrigin(0.5)
    this.status = scene.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '13px', color: '#ac9cc2', align: 'center', lineSpacing: 6 }).setOrigin(0.5)
    this.layout(); scene.scale.on('resize', this.layout, this)
    scene.events.once('shutdown', () => scene.scale.off('resize', this.layout, this))
  }
  private layout(): void {
    const { width: w, height: h } = this.scene.scale
    this.eyebrow.setPosition(w / 2, h * 0.16).setFontSize(w < 450 ? 9 : 12)
    this.title.setPosition(w / 2, h * 0.26).setFontSize(Math.min(64, w / 8))
    this.body.setPosition(w / 2, h * 0.47).setFontSize(w < 500 ? 12 : 16).setWordWrapWidth(w - 40)
    this.prompt.setPosition(w / 2, h * 0.71).setFontSize(w < 500 ? 19 : 25)
    this.status.setPosition(w / 2, h * 0.88).setWordWrapWidth(w - 45)
  }
  update(): void {
    this.battlefield.update()
    const { tracker, keyboardMode } = this.runtime
    const status = tracker.error?.message ?? (tracker.status === 'running' ? `Camera live / ${keyboardMode ? 'Keyboard input selected. K: camera' : 'Ready for your palm push'}` : tracker.status === 'requesting' ? 'Allow camera access, or press Space / K to play with keyboard.' : tracker.status === 'loading' ? 'Awakening the hand model… Space / K skips setup.' : 'Keyboard & mouse ready. Reload to try the camera.')
    this.status.setText(`${status}\nAll camera processing stays on your device.`)
  }
}
