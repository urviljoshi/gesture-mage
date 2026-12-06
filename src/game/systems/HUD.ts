import type Phaser from 'phaser'
import type { Runtime } from '../runtime'
import type { Player } from '../logic/combat'
import { ELEMENT_STYLE } from '../palette'
import { hudText } from '../../debug/overlay'

export class HUD {
  debugVisible = false
  private readonly scene: Phaser.Scene
  private readonly runtime: Runtime
  private readonly bars: Phaser.GameObjects.Graphics
  private readonly stats: Phaser.GameObjects.Text
  private readonly element: Phaser.GameObjects.Text
  private readonly status: Phaser.GameObjects.Text
  private readonly help: Phaser.GameObjects.Text
  private readonly debug: Phaser.GameObjects.Text
  private readonly banner: Phaser.GameObjects.Text
  private readonly overlay: Phaser.GameObjects.Rectangle
  private readonly paused: Phaser.GameObjects.Text
  private lastDebug = 0
  constructor(scene: Phaser.Scene, runtime: Runtime) {
    this.scene = scene; this.runtime = runtime
    const text = (size: number, color = '#e8ddfa'): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: `${size}px`, color, lineSpacing: 7, backgroundColor: '#0b0915bb', padding: { x: 10, y: 8 } }).setDepth(200)
    this.bars = scene.add.graphics().setDepth(201)
    this.stats = text(13); this.element = text(17); this.status = text(11, '#c1b1d9')
    this.help = text(11, '#c1b1d9').setText('1 FIRE  2 ICE  3 LIGHTNING  4 EARTH  /  Mouse aim + click or Space\nP / Esc pause  ·  H swap hands  ·  K input  ·  M mirror  ·  D debug  ·  T trail')
    this.debug = text(11).setVisible(false)
    this.banner = text(28).setOrigin(0.5)
    this.overlay = scene.add.rectangle(0, 0, 1, 1, 0x080512, 0.85).setOrigin(0).setDepth(300).setVisible(false)
    this.paused = text(25).setOrigin(0.5).setAlign('center').setDepth(301).setVisible(false)
    this.layout(); scene.scale.on('resize', this.layout, this)
    scene.events.once('shutdown', () => scene.scale.off('resize', this.layout, this))
  }
  private layout(): void {
    const { width: w, height: h } = this.scene.scale
    const narrow = w < 650
    this.stats.setPosition(18, 18).setFontSize(narrow ? 11 : 13)
    this.element.setPosition(w - 18, narrow ? 100 : 18).setOrigin(1, 0).setFontSize(narrow ? 12 : 17)
    this.status.setPosition(18, narrow ? 155 : 112).setWordWrapWidth(w - 56)
    this.help.setWordWrapWidth(w - 56).setPosition(18, h - 18 - this.help.height)
    this.debug.setPosition(18, narrow ? 225 : 182).setWordWrapWidth(w - 56)
    this.banner.setPosition(w / 2, h * 0.4).setFontSize(narrow ? 22 : 28)
    this.overlay.setSize(w, h); this.paused.setPosition(w / 2, h / 2).setWordWrapWidth(w - 60)
  }
  update(player: Player, wave: number, banner: string, pause: string): void {
    const { width: w } = this.scene.scale, barWidth = Math.min(220, w - 56)
    this.stats.setText(`HP ${Math.ceil(player.health)}                 MANA ${Math.floor(player.mana)}\n\nSCORE ${player.score}   COMBO ×${player.combo}   WAVE ${Math.max(1, wave)}`)
    const g = this.bars.clear()
    g.fillStyle(0x30243e).fillRect(28, 49, barWidth, 7).fillRect(28, 62, barWidth, 5)
    g.fillStyle(0xf0748b).fillRect(28, 49, barWidth * player.health / 100, 7)
    g.fillStyle(0x7bcaff).fillRect(28, 62, barWidth * player.mana / 100, 5)
    const controls = this.runtime.engine.controls, style = ELEMENT_STYLE[controls.element]
    this.element.setText(`${style.icon} ${style.name.toUpperCase()}\n${controls.selectorHand} select / ${controls.casterHand} cast`).setColor(`#${style.color.toString(16).padStart(6, '0')}`)
    this.status.setText(this.runtime.tracker.error?.message ?? (this.runtime.keyboardMode ? 'KEYBOARD MODE / K returns to a running camera' : `CAMERA LIVE / ${this.runtime.engine.hands.length === 1 ? 'ONE HAND: caster; element held' : 'Count fingers to select. Palm push to cast.'}`))
    this.banner.setText(banner).setVisible(!!banner && !pause)
    this.overlay.setVisible(!!pause); this.paused.setVisible(!!pause).setText(pause)
    this.debug.setVisible(this.debugVisible)
    if (this.debugVisible && performance.now() - this.lastDebug > 150) {
      this.lastDebug = performance.now()
      this.debug.setText(hudText(this.scene.game.loop.actualFps, this.runtime.engine.detectionMs, this.runtime.engine.hands, controls))
    }
  }
}
