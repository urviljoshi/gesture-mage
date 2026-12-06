import Phaser from 'phaser'
import type { Runtime } from '../runtime'
import { drawSkeleton } from '../../debug/overlay'
import { ELEMENT_STYLE } from '../palette'

export class HandVisuals {
  debugVisible = false
  private readonly graphics: Phaser.GameObjects.Graphics
  private readonly scene: Phaser.Scene
  private readonly runtime: Runtime
  private readonly trails = new Map<string, { x: number; y: number; life: number; stroke: number }[]>()
  private readonly strokes = new Map<string, number>()
  private readonly pinching = new Set<string>()
  constructor(scene: Phaser.Scene, runtime: Runtime) { this.scene = scene; this.runtime = runtime; this.graphics = scene.add.graphics().setDepth(180) }
  update(dt: number): void {
    const g = this.graphics.clear(), { width: w, height: h } = this.scene.scale
    const { engine } = this.runtime, color = ELEMENT_STYLE[engine.controls.element].color
    for (const id of this.pinching) if (!engine.hands.some(hand => hand.handedness === id && hand.pinching)) this.pinching.delete(id)
    for (const hand of engine.hands) {
      if (this.debugVisible) drawSkeleton(g, hand, w, h)
      const x = hand.palmCenter.x * w, y = hand.palmCenter.y * h
      const selector = engine.controls.selector?.handedness === hand.handedness
      g.lineStyle(selector ? 3 : 2, color, 0.8).strokeCircle(x, y, selector ? 30 : 18)
      if (!selector) g.fillStyle(color, 0.25).fillCircle(x, y, 12).fillStyle(0xffffff, 0.85).fillCircle(x, y, 3)
      if (hand.pinching && dt > 0) {
        const id = hand.handedness
        if (!this.pinching.has(id)) this.strokes.set(id, (this.strokes.get(id) ?? 0) + 1)
        this.pinching.add(id)
        const trail = this.trails.get(id) ?? []
        trail.push({ x: hand.indexTip.x, y: hand.indexTip.y, life: 0.8, stroke: this.strokes.get(id)! })
        if (trail.length > 100) trail.shift()
        this.trails.set(id, trail)
      }
    }
    for (const [id, trail] of this.trails) {
      for (const p of trail) p.life -= dt
      while (trail.length && trail[0].life <= 0) trail.shift()
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i]
        if (a.stroke === b.stroke) g.lineStyle(4, color, b.life).lineBetween(a.x * w, a.y * h, b.x * w, b.y * h)
      }
      if (!trail.length) this.trails.delete(id)
    }
  }
}
