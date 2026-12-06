import type { Landmark } from '../tracking/types'
import { validLandmarks } from './poses'

export const PUSH_CONFIG = {
  growthThreshold: 0.18,
  windowMs: 180,
  minWindowMs: 40,
  cooldownMs: 350,
  returnTolerance: 0.06,
  settleMs: 220,
  settleTolerance: 0.04,
  fullStrengthRate: 4, // Fractional palm-size growth per second.
  maxSamples: 32,
} as const
export type PushConfig = { [K in keyof typeof PUSH_CONFIG]: number }
interface Sample { t: number; size: number }

/** Normalized image-space length; z is wrist-relative, not camera depth. */
export function imagePalmSize(points: readonly Landmark[]): number {
  if (!validLandmarks(points)) return 0
  const distance = (a: number, b: number) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y)
  return Math.max(distance(0, 9), distance(5, 17))
}

export class PushDetector {
  readonly config: PushConfig
  private samples: Sample[] = []
  private sampleCursor = 0
  private lastTime = -Infinity
  private lastCast = -Infinity
  private baseline = 0
  private settleAnchor?: Sample
  armed = true
  palmSize = 0
  growth = 0
  growthRate = 0
  cooldownRemaining = 0

  constructor(config: Partial<PushConfig> = {}) { this.config = { ...PUSH_CONFIG, ...config } }

  private clearSamples(): void { this.samples = []; this.sampleCursor = 0 }

  private addSample(t: number, size: number): void {
    this.samples[this.sampleCursor] = { t, size }
    this.sampleCursor = (this.sampleCursor + 1) % this.config.maxSamples
  }

  /** Returns strength only on the rising push edge. A held/continuing push cannot repeat. */
  update(t: number, size: number, openPalm: boolean): number | undefined {
    if (!Number.isFinite(t) || t <= this.lastTime) return
    if (t - this.lastTime > this.config.windowMs) {
      this.clearSamples()
      this.settleAnchor = undefined
    }
    this.lastTime = t
    this.palmSize = size
    this.cooldownRemaining = Math.max(0, this.config.cooldownMs - (t - this.lastCast))
    this.growth = 0
    this.growthRate = 0
    if (!openPalm || !Number.isFinite(size) || size < 0.00001) {
      this.clearSamples()
      this.settleAnchor = undefined
      return
    }

    if (!this.armed) {
      // Compare to a fixed anchor: slow ongoing movement must not look settled.
      if (!this.settleAnchor || Math.abs(size / this.settleAnchor.size - 1) > this.config.settleTolerance) {
        this.settleAnchor = { t, size }
      }
      const returned = size <= this.baseline * (1 + this.config.returnTolerance)
      const settled = t - this.settleAnchor.t >= this.config.settleMs
      if (this.cooldownRemaining === 0 && (returned || settled)) {
        this.armed = true
        this.clearSamples()
        this.addSample(t, size)
        this.settleAnchor = undefined
      }
      return
    }

    let baseline: Sample | undefined
    for (const sample of this.samples) {
      const age = t - sample.t
      if (age >= this.config.minWindowMs && age <= this.config.windowMs && (!baseline || sample.size < baseline.size)) baseline = sample
    }
    if (baseline) {
      this.growth = size / baseline.size - 1
      this.growthRate = this.growth * 1000 / (t - baseline.t)
    }
    this.addSample(t, size)
    if (baseline && size >= baseline.size * (1 + this.config.growthThreshold) && this.cooldownRemaining === 0) {
      this.armed = false
      this.baseline = baseline.size
      this.lastCast = t
      this.cooldownRemaining = this.config.cooldownMs
      this.clearSamples()
      this.settleAnchor = { t, size }
      return Math.min(1, Math.max(0, this.growthRate / this.config.fullStrengthRate))
    }
  }
}
