import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { ELEMENTS } from '../../gestures/controls'
import type { GestureState } from '../../gestures/GestureEngine'
import type { Handedness } from '../../tracking/types'
import { drawSkeleton, hudText } from '../../debug/overlay'
import { ELEMENT_STYLE } from '../palette'
import { SpellEffects } from '../spellEffects'

interface TrailPoint { x: number; y: number; time: number; color: number; stroke: number }
interface HandVisual {
  orb: Phaser.GameObjects.Image
  ring: Phaser.GameObjects.Arc
  emitter: Phaser.GameObjects.Particles.ParticleEmitter
  label: Phaser.GameObjects.Text
  trail: TrailPoint[]
  stroke: number
  wasPinching: boolean
}

export class Game extends Phaser.Scene {
  private runtime: Runtime
  private background!: Phaser.GameObjects.Graphics
  private skeleton!: Phaser.GameObjects.Graphics
  private trails!: Phaser.GameObjects.Graphics
  private cameraTexture?: Phaser.Textures.CanvasTexture
  private cameraImage?: Phaser.GameObjects.Image
  private cameraTime = -1
  private showCamera = true
  private visuals = new Map<Handedness, HandVisual>()
  private title!: Phaser.GameObjects.Text
  private subtitle!: Phaser.GameObjects.Text
  private status!: Phaser.GameObjects.Text
  private debug!: Phaser.GameObjects.Text
  private controls!: Phaser.GameObjects.Text
  private badge!: Phaser.GameObjects.Text
  private mapping!: Phaser.GameObjects.Text
  private spells!: SpellEffects
  private pinchHeld = false
  private debugVisible = true
  private lastHud = -Infinity
  private lastParticle = 0

  constructor(runtime: Runtime) { super('Game'); this.runtime = runtime }

  create(): void {
    this.background = this.add.graphics().setDepth(-10)
    const cameraTexture = this.textures.createCanvas('webcam', 640, 480)
    if (cameraTexture) {
      this.cameraTexture = cameraTexture
      // The image and engine landmarks both use selfie view; no CSS mirroring.
      this.cameraImage = this.add.image(0, 0, 'webcam').setOrigin(0).setFlipX(true).setAlpha(0.42).setDepth(-9)
    }
    const glow = this.textures.createCanvas('orb', 64, 64)
    if (glow) {
      const gradient = glow.context.createRadialGradient(32, 32, 0, 32, 32, 32)
      gradient.addColorStop(0, 'rgba(255,255,255,1)')
      gradient.addColorStop(0.16, 'rgba(255,255,255,0.95)')
      gradient.addColorStop(0.4, 'rgba(255,255,255,0.3)')
      gradient.addColorStop(1, 'rgba(255,255,255,0)')
      glow.context.fillStyle = gradient
      glow.context.fillRect(0, 0, 64, 64)
      glow.refresh()
    }
    this.trails = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD)
    this.skeleton = this.add.graphics()
    this.spells = new SpellEffects(this)
    for (const handedness of ['Left', 'Right'] as const) {
      const emitter = this.add.particles(0, 0, 'orb', {
        emitting: false, lifespan: { min: 250, max: 600 },
        speed: { min: 15, max: 100 }, scale: { start: 0.3, end: 0 },
        alpha: { start: 0.8, end: 0 }, blendMode: Phaser.BlendModes.ADD,
      })
      this.visuals.set(handedness, {
        orb: this.add.image(0, 0, 'orb').setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
        ring: this.add.circle(0, 0, 34).setStrokeStyle(4, 0xffffff).setVisible(false),
        emitter,
        label: this.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '12px', color: '#eee6ff', backgroundColor: '#151020bb', padding: { x: 7, y: 4 } }).setOrigin(0.5).setVisible(false),
        trail: [], stroke: 0, wasPinching: false,
      })
    }
    this.title = this.add.text(28, 22, 'Gesture Mage', { fontFamily: 'Georgia, serif', fontSize: '32px', color: '#eee6ff' }).setDepth(10)
    this.subtitle = this.add.text(30, 64, 'SELECT AN ELEMENT. PUSH TO CAST.', { fontFamily: 'monospace', fontSize: '10px', color: '#a899c0', letterSpacing: 1 }).setDepth(10)
    this.status = this.add.text(28, 96, '', { fontFamily: 'sans-serif', fontSize: '13px', color: '#d1bfdc', backgroundColor: '#100c1be6', padding: { x: 10, y: 8 }, lineSpacing: 4 }).setDepth(10)
    this.debug = this.add.text(28, 150, '', { fontFamily: 'monospace', fontSize: '12px', color: '#afa7c3', backgroundColor: '#100c1bd9', padding: { x: 10, y: 8 }, lineSpacing: 6 }).setDepth(10)
    this.badge = this.add.text(0, 24, '', { fontFamily: 'sans-serif', fontSize: '22px', backgroundColor: '#100c1be6', padding: { x: 12, y: 8 } }).setOrigin(1, 0).setDepth(10)
    this.mapping = this.add.text(28, 94, '', { fontFamily: 'monospace', fontSize: '12px', color: '#dfcbff' }).setDepth(10)
    this.controls = this.add.text(28, 0, '1 Fire · 2 Ice · 3 Lightning · 4 Earth  /  Mouse: aim · Space or click: cast\nH: swap hands · K: camera / keyboard · M: mirror feed · D: debug · Hold P: pinch trail', { fontFamily: 'sans-serif', fontSize: '13px', color: '#c6bbdb', backgroundColor: '#100c1be6', padding: { x: 14, y: 12 }, lineSpacing: 10 }).setDepth(10)
    const controls = this.runtime.engine.controls
    const keyboard = (event: KeyboardEvent): void => {
      if (event.code === 'Space') event.preventDefault()
      if (event.repeat) return
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && index >= 0 && index < ELEMENTS.length) {
        this.setKeyboardMode(true)
        controls.selectElement(ELEMENTS[index], performance.now())
      }
      if (event.code === 'Space') this.castFromPointer()
      if (event.key.toLowerCase() === 'p') { this.setKeyboardMode(true); this.pinchHeld = true }
      if (event.key.toLowerCase() === 'h') controls.setSwapHands(!controls.swapHands)
      if (event.key.toLowerCase() === 'd') { this.debugVisible = !this.debugVisible; this.debug.setVisible(this.debugVisible) }
      if (event.key.toLowerCase() === 'm') this.showCamera = !this.showCamera
      if (event.key.toLowerCase() === 'k') this.setKeyboardMode(!this.runtime.keyboardMode)
      this.updateBadges()
    }
    const keyup = (event: KeyboardEvent): void => { if (event.key.toLowerCase() === 'p') this.pinchHeld = false }
    const blur = (): void => { this.pinchHeld = false }
    const pointerdown = (pointer: Phaser.Input.Pointer): void => { if (pointer.leftButtonDown()) this.castFromPointer() }
    this.input.keyboard?.on('keydown', keyboard)
    this.input.keyboard?.on('keyup', keyup)
    this.input.on('pointerdown', pointerdown)
    this.game.events.on('blur', blur)
    const unsubscribe = controls.onEvent(event => {
      if (event.type === 'cast') this.spells.cast(event)
      this.updateBadges()
    })
    this.updateBadges()
    this.layout()
    this.scale.on('resize', this.layout, this)
    this.events.once('shutdown', () => {
      unsubscribe()
      this.scale.off('resize', this.layout, this)
      this.input.keyboard?.off('keydown', keyboard)
      this.input.keyboard?.off('keyup', keyup)
      this.input.off('pointerdown', pointerdown)
      this.game.events.off('blur', blur)
    })
  }

  private setKeyboardMode(enabled: boolean): void {
    if (!enabled && this.runtime.tracker.status !== 'running') return
    if (enabled === this.runtime.keyboardMode) return
    this.runtime.engine.reset(performance.now())
    this.runtime.keyboardMode = enabled
    this.pinchHeld = false
  }

  private castFromPointer(): void {
    this.setKeyboardMode(true)
    const pointer = this.input.activePointer
    this.runtime.engine.controls.cast(pointer.x / this.scale.width, pointer.y / this.scale.height, 0.65, performance.now())
  }

  private updateBadges(): void {
    const controls = this.runtime.engine.controls
    const { icon, name, color } = ELEMENT_STYLE[controls.element]
    this.badge.setText(`Element: ${icon} ${name}`)
    const cssColor = `#${color.toString(16).padStart(6, '0')}`
    if (this.badge.style.color !== cssColor) this.badge.setColor(cssColor)
    const single = !this.runtime.keyboardMode && this.runtime.engine.hands.length === 1
    this.mapping.setText(`Selector: ${controls.selectorHand.toUpperCase()} · Caster: ${controls.casterHand.toUpperCase()}  [H swap]${single ? '\nONE HAND: caster · element held' : ''}`)
    this.status.setY(this.mapping.y + this.mapping.height + 8)
  }

  private layout(): void {
    const { width, height } = this.scale
    this.background.clear().fillStyle(0x0b0915).fillRect(0, 0, width, height)
    this.background.lineStyle(1, 0x413252, 0.3)
    for (let x = 0; x < width; x += 64) this.background.lineBetween(x, 0, x, height)
    for (let y = 0; y < height; y += 64) this.background.lineBetween(0, y, width, y)
    const radius = Math.min(width, height) * 0.25
    this.background.lineStyle(1, 0x9375b6, 0.2).strokeCircle(width / 2, height / 2, radius).strokeCircle(width / 2, height / 2, radius + 14)
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6
      this.background.lineBetween(width / 2 + Math.cos(angle) * (radius - 5), height / 2 + Math.sin(angle) * (radius - 5), width / 2 + Math.cos(angle) * (radius + 20), height / 2 + Math.sin(angle) * (radius + 20))
    }
    this.cameraImage?.setDisplaySize(width, height)
    this.badge.setPosition(width - 24, width < 600 ? 88 : 24).setFontSize(width < 600 ? 16 : 22)
    this.mapping.setPosition(28, width < 600 ? 140 : 94).setWordWrapWidth(Math.max(160, width - 56))
    this.status.setY(this.mapping.y + this.mapping.height + 8)
    this.title.setFontSize(width < 480 ? 26 : 32)
    this.subtitle.setWordWrapWidth(width - 60)
    this.status.setWordWrapWidth(Math.max(160, width - 80))
    this.debug.setWordWrapWidth(Math.max(160, width - 80))
    this.controls.setWordWrapWidth(Math.max(160, width - 84)).setPosition(28, height - 24 - this.controls.height)
  }

  private updateCamera(): void {
    const { video } = this.runtime.tracker
    const visible = this.showCamera && video.readyState >= 2 && this.runtime.tracker.status === 'running'
    this.cameraImage?.setVisible(visible)
    if (!visible || !this.cameraTexture || video.currentTime === this.cameraTime) return
    this.cameraTime = video.currentTime
    // Stretch the video and normalized landmarks identically, avoiding crop offsets.
    this.cameraTexture.context.drawImage(video, 0, 0, 640, 480)
    this.cameraTexture.refresh()
  }

  update(time: number): void {
    const { tracker, engine } = this.runtime
    if (tracker.status === 'error' || tracker.status === 'stopped') this.setKeyboardMode(true)
    if (this.runtime.keyboardMode) {
      const pointer = this.input.activePointer
      engine.feedFallback(pointer.x / this.scale.width, pointer.y / this.scale.height, this.pinchHeld ? 'pinch' : 'open_palm', this.pinchHeld, performance.now())
    }
    this.updateBadges()
    this.updateCamera()
    this.skeleton.clear()
    this.trails.clear()
    for (const visual of this.visuals.values()) { visual.orb.setVisible(false); visual.ring.setVisible(false); visual.label.setVisible(false) }
    for (const hand of engine.hands) this.drawHand(hand, time)
    for (const [id, visual] of this.visuals) {
      if (!engine.hands.some(hand => hand.handedness === id)) visual.wasPinching = false
      visual.trail = visual.trail.filter(point => time - point.time < 800)
      for (let i = 1; i < visual.trail.length; i++) {
        const previous = visual.trail[i - 1]
        const point = visual.trail[i]
        if (previous.stroke !== point.stroke) continue
        const alpha = Math.max(0, 1 - (time - point.time) / 800)
        const { width, height } = this.scale
        this.trails.lineStyle(14, point.color, alpha * 0.08).lineBetween(previous.x * width, previous.y * height, point.x * width, point.y * height)
        this.trails.lineStyle(5, point.color, alpha * 0.5).lineBetween(previous.x * width, previous.y * height, point.x * width, point.y * height)
        this.trails.lineStyle(1.5, 0xffffff, alpha * 0.8).lineBetween(previous.x * width, previous.y * height, point.x * width, point.y * height)
      }
    }
    if (time - this.lastParticle > 35) this.lastParticle = time
    if (time - this.lastHud > 150) {
      this.lastHud = time
      this.debug.setText(hudText(this.game.loop.actualFps, engine.detectionMs, engine.hands, engine.controls))
      this.status.setText(tracker.error?.message ?? (this.runtime.keyboardMode
        ? 'KEYBOARD MODE  /  Aim with mouse. Space or click to cast.'
        : `CAMERA LIVE · ${tracker.delegate}  /  Count fingers to select. Push an open palm to cast.`))
      this.debug.setY(this.status.y + this.status.height + 10)
    }
  }

  private drawHand(hand: GestureState, time: number): void {
    const visual = this.visuals.get(hand.handedness)!
    const x = hand.palmCenter.x * this.scale.width
    const y = hand.palmCenter.y * this.scale.height
    const control = this.runtime.engine.controls
    const { color, name, icon } = ELEMENT_STYLE[control.element]
    const selector = control.selector?.handedness === hand.handedness
    if (this.debugVisible) drawSkeleton(this.skeleton, hand, this.scale.width, this.scale.height)
    visual.orb.setVisible(!selector).setPosition(x, y).setTint(color).setScale(1.3 + Math.sin(time / 180) * 0.18)
    visual.ring.setVisible(selector).setPosition(x, y).setStrokeStyle(4, color).setScale(1 + Math.sin(time / 300) * 0.05)
    const fontSize = selector ? 18 : 12
    if (visual.label.style.fontSize !== `${fontSize}px`) visual.label.setFontSize(fontSize)
    visual.label.setVisible(true)
      .setText(selector ? `${icon} ${name} · ${hand.fingerCount} fingers` : `${hand.handedness} · CASTER`)
      .setPosition(Phaser.Math.Clamp(x, 100, Math.max(100, this.scale.width - 100)), Phaser.Math.Clamp(y + 52, 16, this.scale.height - 20))
    visual.emitter.setParticleTint(color)
    if (!selector && time - this.lastParticle > 35) visual.emitter.emitParticleAt(x, y, 1)
    if (hand.pinching) {
      if (!visual.wasPinching) visual.stroke++
      visual.trail.push({ x: hand.indexTip.x, y: hand.indexTip.y, time, color, stroke: visual.stroke })
    }
    visual.wasPinching = hand.pinching
  }
}
