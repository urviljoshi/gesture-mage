import type { Handedness, Landmark } from '../tracking/types'
import { PushDetector } from './pushDetector'
import type { PushConfig } from './pushDetector'

export const ELEMENTS = ['fire', 'ice', 'lightning', 'earth'] as const
export type Element = typeof ELEMENTS[number]
export interface ControlHand {
  readonly handedness: Handedness
  readonly fingerCount: number
  readonly openPalm: boolean
  readonly palmSize: number
  /** Already mirrored by GestureEngine. */
  readonly palmCenter: Landmark
}
export type ControlEvent =
  | { type: 'elementChange'; element: Element; timestamp: number }
  | { type: 'cast'; element: Element; x: number; y: number; strength: number; timestamp: number }
export type CastEvent = Extract<ControlEvent, { type: 'cast' }>
export const CONTROL_CONFIG = { selectorHoldMs: 150 }

export class Controls {
  element: Element = 'fire'
  swapHands = false
  selector?: ControlHand
  caster?: ControlHand
  push: PushDetector
  private candidate = -1
  private candidateSince = 0
  private lastTime = -Infinity
  private lastCast = -Infinity
  private listeners = new Set<(event: ControlEvent) => void>()
  private readonly pushConfig: Partial<PushConfig>
  private readonly selectorHoldMs: number

  constructor(pushConfig: Partial<PushConfig> = {}, selectorHoldMs = CONTROL_CONFIG.selectorHoldMs) {
    this.pushConfig = pushConfig
    this.selectorHoldMs = selectorHoldMs
    this.push = new PushDetector(pushConfig)
  }

  get selectorHand(): Handedness { return this.swapHands ? 'Right' : 'Left' }
  get casterHand(): Handedness { return this.swapHands ? 'Left' : 'Right' }

  onEvent(listener: (event: ControlEvent) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  private emit(event: ControlEvent): void { for (const listener of this.listeners) listener(event) }

  selectElement(element: Element, timestamp: number): void {
    if (element === this.element) return
    this.element = element
    this.emit({ type: 'elementChange', element, timestamp })
  }

  setSwapHands(swap: boolean): void {
    if (this.swapHands === swap) return
    this.swapHands = swap
    this.resetTracking()
  }

  /** Forget movement on role/mode changes; retain selection, mapping and cast cooldown. */
  resetTracking(): void {
    this.selector = undefined
    this.caster = undefined
    this.candidate = -1
    this.lastTime = -Infinity
    this.push = new PushDetector(this.pushConfig)
  }

  update(hands: readonly ControlHand[], timestamp: number): void {
    if (timestamp <= this.lastTime) return
    if (timestamp - this.lastTime > this.push.config.windowMs) this.candidate = -1
    this.lastTime = timestamp
    const selector = hands.length > 1 ? hands.find(hand => hand.handedness === this.selectorHand) : undefined
    const caster = hands.length === 1 ? hands[0] : hands.find(hand => hand.handedness === this.casterHand)
    if (selector?.handedness !== this.selector?.handedness) this.candidate = -1
    if (caster?.handedness !== this.caster?.handedness) this.push = new PushDetector(this.pushConfig)
    this.selector = selector
    this.caster = caster
    const count = selector?.fingerCount ?? -1
    if (count !== this.candidate) { this.candidate = count; this.candidateSince = timestamp }
    if (count >= 1 && count <= 4 && timestamp - this.candidateSince >= this.selectorHoldMs) {
      this.selectElement(ELEMENTS[count - 1], timestamp)
    }
    if (caster) {
      const strength = this.push.update(timestamp, caster.palmSize, caster.openPalm)
      if (strength !== undefined) this.cast(caster.palmCenter.x, caster.palmCenter.y, strength, timestamp)
    }
  }

  /** Explicit keyboard/mouse edge; also shares the camera cast cooldown. */
  cast(x: number, y: number, strength: number, timestamp: number): void {
    if (timestamp - this.lastCast < this.push.config.cooldownMs) return
    this.lastCast = timestamp
    this.emit({ type: 'cast', element: this.element, x, y, strength: Math.max(0, Math.min(1, strength)), timestamp })
  }
}
