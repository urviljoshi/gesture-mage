import type { Pose } from './poses'

export class PoseSmoother {
  private candidate: Pose = 'none'
  private since = 0
  private lastTimestamp = -Infinity
  value: Pose = 'none'
  readonly holdMs: number
  constructor(holdMs = 120) { this.holdMs = holdMs }

  update(pose: Pose, timestamp: number): Pose {
    if (timestamp < this.lastTimestamp) return this.value
    this.lastTimestamp = timestamp
    if (pose !== this.candidate) {
      this.candidate = pose
      this.since = timestamp
    }
    if (timestamp - this.since >= this.holdMs) this.value = this.candidate
    return this.value
  }
}

export class PinchHysteresis {
  value = false
  readonly enter: number
  readonly leave: number
  constructor(enter = 0.25, leave = 0.38) {
    if (enter >= leave) throw new Error('Pinch enter threshold must be below leave threshold')
    this.enter = enter
    this.leave = leave
  }

  update(distance: number): boolean {
    this.value = Number.isFinite(distance) && (this.value ? distance < this.leave : distance <= this.enter)
    return this.value
  }
}
