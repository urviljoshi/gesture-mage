import type { HandFrame, Handedness, Landmark } from '../tracking/types'
import { classifyPose, palmCenter, pinchDistance, validLandmarks } from './poses'
import type { Pose } from './poses'
import { PinchHysteresis, PoseSmoother } from './smoothing'

export interface GestureState {
  readonly handedness: Handedness
  readonly pose: Pose
  readonly pinching: boolean
  readonly pinchDistance: number
  readonly indexTip: Landmark
  readonly palmCenter: Landmark
  readonly landmarks: readonly Landmark[]
}

export interface GestureEvent {
  readonly type: 'poseStart' | 'poseEnd' | 'pinchStart' | 'pinchEnd'
  readonly hand: GestureState
  readonly timestamp: number
}

interface HandHistory {
  smoother: PoseSmoother
  pinch: PinchHysteresis
  state?: GestureState
}

const clamp = (value: number): number => Math.max(0, Math.min(1, value))
/** The single landmark mirroring boundary. All engine output is selfie screen space. */
function screenPoint(point: Landmark): Landmark {
  return { x: clamp(1 - point.x), y: clamp(point.y), z: point.z }
}

export class GestureEngine {
  private histories = new Map<Handedness, HandHistory>()
  private listeners = new Set<(event: GestureEvent) => void>()
  private lastTimestamp = -Infinity
  hands: readonly GestureState[] = []
  detectionMs = 0

  private readonly holdMs: number
  constructor(holdMs = 120) { this.holdMs = holdMs }

  onEvent(callback: (event: GestureEvent) => void): () => void {
    this.listeners.add(callback)
    return () => { this.listeners.delete(callback) }
  }

  private emit(type: GestureEvent['type'], hand: GestureState, timestamp: number): void {
    for (const callback of this.listeners) callback({ type, hand, timestamp })
  }

  private transition(previous: GestureState | undefined, next: GestureState, timestamp: number): void {
    if (previous?.pose !== next.pose) {
      if (previous && previous.pose !== 'none') this.emit('poseEnd', previous, timestamp)
      if (next.pose !== 'none') this.emit('poseStart', next, timestamp)
    }
    if (!!previous?.pinching !== next.pinching) this.emit(next.pinching ? 'pinchStart' : 'pinchEnd', next, timestamp)
  }

  feed(frame: HandFrame): void {
    if (frame.timestamp < this.lastTimestamp) return
    this.lastTimestamp = frame.timestamp
    this.detectionMs = frame.detectionMs
    const seen = new Set<Handedness>()
    const output: GestureState[] = []
    for (const hand of [...frame.hands].sort((a, b) => (b.confidence ?? 1) - (a.confidence ?? 1))) {
      if (seen.has(hand.handedness) || !validLandmarks(hand.landmarks)) continue
      seen.add(hand.handedness)
      const history = this.histories.get(hand.handedness) ?? { smoother: new PoseSmoother(this.holdMs), pinch: new PinchHysteresis() }
      const distance = pinchDistance(hand.landmarks)
      const pinching = history.pinch.update(distance)
      const rawPose = classifyPose(hand.landmarks)
      const next: GestureState = {
        handedness: hand.handedness,
        pose: history.smoother.update(pinching ? 'pinch' : rawPose, frame.timestamp),
        pinching, pinchDistance: distance,
        indexTip: screenPoint(hand.landmarks[8]),
        palmCenter: screenPoint(palmCenter(hand.landmarks)),
        landmarks: hand.landmarks.map(screenPoint),
      }
      this.transition(history.state, next, frame.timestamp)
      history.state = next
      this.histories.set(hand.handedness, history)
      output.push(next)
    }
    for (const [id, history] of this.histories) {
      if (!seen.has(id)) {
        if (history.state) this.end(history.state, frame.timestamp)
        this.histories.delete(id)
      }
    }
    this.hands = output
  }

  private end(state: GestureState, timestamp: number): void {
    if (state.pose !== 'none') this.emit('poseEnd', state, timestamp)
    if (state.pinching) this.emit('pinchEnd', state, timestamp)
  }

  reset(timestamp = this.lastTimestamp): void {
    for (const hand of this.hands) this.end(hand, timestamp)
    this.histories.clear()
    this.hands = []
    this.lastTimestamp = -Infinity
    this.detectionMs = 0
  }

  /** Keyboard adapter takes already-normalized screen coordinates; no DOM required. */
  feedFallback(x: number, y: number, pose: Pose, pinching: boolean, timestamp: number): void {
    if (timestamp < this.lastTimestamp) return
    this.lastTimestamp = timestamp
    const point = { x: clamp(x), y: clamp(y), z: 0 }
    const next: GestureState = {
      handedness: 'Right', pose, pinching, pinchDistance: pinching ? 0 : 1,
      indexTip: point, palmCenter: point, landmarks: [],
    }
    this.transition(this.hands[0], next, timestamp)
    this.hands = [next]
    this.detectionMs = 0
  }
}
