import Phaser from 'phaser'
import { ELEMENTS } from '../gestures/controls'
import type { Element } from '../gestures/controls'
import { ELEMENT_STYLE } from './palette'

export function createSpellTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('orb')) return
  const glow = scene.textures.createCanvas('orb', 64, 64)!
  const gradient = glow.context.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.18, '#ffffffcc'); gradient.addColorStop(1, '#ffffff00')
  glow.context.fillStyle = gradient; glow.context.fillRect(0, 0, 64, 64); glow.refresh()
  const g = scene.make.graphics({ x: 0, y: 0 })
  for (const element of ELEMENTS) {
    g.clear().fillStyle(0xffffff)
    if (element === 'fire') g.fillEllipse(16, 18, 16, 23).fillTriangle(9, 16, 20, 1, 23, 23)
    if (element === 'ice') g.fillTriangle(16, 1, 6, 17, 16, 31).fillTriangle(16, 1, 26, 17, 16, 31)
    if (element === 'lightning') g.fillTriangle(21, 1, 6, 18, 19, 18).fillTriangle(13, 14, 26, 14, 9, 31)
    if (element === 'earth') g.fillRect(5, 5, 22, 22)
    g.generateTexture(`spell-${element}`, 32, 32)
  }
  g.destroy()
}

/** Bounded emitters and floating labels are reused for the whole run. */
export class SpellEffects {
  private readonly emitters = new Map<Element, Phaser.GameObjects.Particles.ParticleEmitter>()
  private readonly labels: { text: Phaser.GameObjects.Text; life: number; y: number }[]
  private readonly arcs: { x: number; y: number; tx: number; ty: number; life: number }[] = []
  private readonly lines: Phaser.GameObjects.Graphics
  constructor(scene: Phaser.Scene) {
    createSpellTextures(scene)
    for (const element of ELEMENTS) this.emitters.set(element, scene.add.particles(0, 0, `spell-${element}`, {
      emitting: false, maxParticles: 180, lifespan: { min: 200, max: 550 }, speed: { min: 30, max: 160 },
      scale: { start: 0.32, end: 0 }, alpha: { start: 0.8, end: 0 }, tint: ELEMENT_STYLE[element].color,
      rotate: { min: 0, max: 360 }, blendMode: Phaser.BlendModes.ADD,
    }).setDepth(150))
    this.labels = Array.from({ length: 40 }, () => ({ text: scene.add.text(0, 0, '', { fontFamily: 'monospace', fontSize: '20px', stroke: '#0b0915', strokeThickness: 4 }).setOrigin(0.5).setDepth(160).setVisible(false), life: 0, y: 0 }))
    this.lines = scene.add.graphics().setDepth(140)
  }
  burst(x: number, y: number, element: Element, count = 12): void { this.emitters.get(element)?.emitParticleAt(x, y, count) }
  text(x: number, y: number, message: string, color = 0xffffff): void {
    const label = this.labels.find(item => item.life <= 0) ?? this.labels[0]
    label.life = 1; label.y = y
    label.text.setText(message).setColor(`#${color.toString(16).padStart(6, '0')}`).setPosition(x, y).setAlpha(1).setVisible(true)
  }
  chain(x: number, y: number, tx: number, ty: number): void { if (this.arcs.length < 24) this.arcs.push({ x, y, tx, ty, life: 0.18 }) }
  pause(paused: boolean): void { for (const emitter of this.emitters.values()) emitter.active = !paused }
  update(dt: number): void {
    for (const label of this.labels) {
      if (label.life <= 0) continue
      label.life -= dt
      label.text.setY(label.y - (1 - label.life) * 45).setAlpha(Math.max(0, label.life)).setVisible(label.life > 0)
    }
    this.lines.clear()
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const arc = this.arcs[i]; arc.life -= dt
      if (arc.life <= 0) { this.arcs.splice(i, 1); continue }
      this.lines.lineStyle(3, 0xffe354, arc.life / 0.18).beginPath().moveTo(arc.x, arc.y)
        .lineTo((arc.x + arc.tx) / 2 + 14, (arc.y + arc.ty) / 2 - 12).lineTo(arc.tx, arc.ty).strokePath()
    }
  }
}
