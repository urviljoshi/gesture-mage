import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { VANISH } from '../logic/space'

export class Battlefield {
  showCamera = true
  private readonly scene: Phaser.Scene
  private readonly runtime: Runtime
  private readonly video: Phaser.GameObjects.Image
  private readonly texture: Phaser.Textures.CanvasTexture
  private readonly ground: Phaser.GameObjects.Graphics
  private readonly veil: Phaser.GameObjects.Image
  private cameraTime = -1
  constructor(scene: Phaser.Scene, runtime: Runtime) {
    this.scene = scene; this.runtime = runtime
    this.texture = scene.textures.exists('webcam')
      ? scene.textures.get('webcam') as Phaser.Textures.CanvasTexture
      : scene.textures.createCanvas('webcam', 640, 480)!
    // Match the engine's selfie coordinates exactly, without cropping the feed.
    this.video = scene.add.image(0, 0, 'webcam').setOrigin(0).setFlipX(true).setAlpha(0.42).setDepth(-20)
    if (!scene.textures.exists('portal-veil')) {
      const texture = scene.textures.createCanvas('portal-veil', 512, 512)!
      const context = texture.context
      const fog = context.createRadialGradient(256, 200, 0, 256, 200, 260)
      fog.addColorStop(0, '#a18ccc55'); fog.addColorStop(0.4, '#49396622'); fog.addColorStop(1, '#0b091500')
      context.fillStyle = fog; context.fillRect(0, 0, 512, 512)
      const vignette = context.createRadialGradient(256, 256, 120, 256, 256, 340)
      vignette.addColorStop(0, '#06041100'); vignette.addColorStop(1, '#060411ed')
      context.fillStyle = vignette; context.fillRect(0, 0, 512, 512); texture.refresh()
    }
    this.veil = scene.add.image(0, 0, 'portal-veil').setOrigin(0).setDepth(-18)
    this.ground = scene.add.graphics().setDepth(-19)
    this.layout()
    scene.scale.on('resize', this.layout, this)
    scene.events.once('shutdown', () => scene.scale.off('resize', this.layout, this))
  }
  private layout(): void {
    const { width: w, height: h } = this.scene.scale
    this.video.setDisplaySize(w, h); this.veil.setDisplaySize(w, h)
    const g = this.ground.clear(), x = w * VANISH.x, y = h * VANISH.y
    g.lineStyle(1, 0xbaa1ed, 0.13)
    for (let i = -4; i <= 8; i++) g.lineBetween(x, y, i * w / 4, h)
    for (let i = 1; i < 9; i++) { const yy = y + (h - y) * (i / 9) ** 2; g.lineBetween(0, yy, w, yy) }
    g.lineStyle(2, 0xc2a5ff, 0.16).strokeEllipse(x, y, w * 0.2, h * 0.34)
    g.lineStyle(1, 0xc2a5ff, 0.1).strokeEllipse(x, y, w * 0.23, h * 0.39)
  }
  update(): void {
    const { video, status } = this.runtime.tracker
    const visible = this.showCamera && status === 'running' && video.readyState >= 2
    this.video.setVisible(visible)
    if (!visible || video.currentTime === this.cameraTime) return
    this.cameraTime = video.currentTime
    this.texture.context.drawImage(video, 0, 0, 640, 480); this.texture.refresh()
  }
}
