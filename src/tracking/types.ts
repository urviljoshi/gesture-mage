export interface Landmark {
  readonly x: number
  readonly y: number
  readonly z: number
}

export type Handedness = 'Left' | 'Right'

export interface Hand {
  /** Player's anatomical hand, independent of display mirroring. */
  readonly handedness: Handedness
  readonly landmarks: readonly Landmark[]
  readonly timestamp: number
  readonly confidence?: number
}

export interface HandFrame {
  readonly hands: readonly Hand[]
  /** Monotonic milliseconds, from performance.now(). */
  readonly timestamp: number
  readonly detectionMs: number
}
