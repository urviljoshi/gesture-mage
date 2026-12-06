import type { GestureEngine } from '../gestures/GestureEngine'
import type { HandTracker } from '../tracking/HandTracker'

export interface Runtime {
  tracker: HandTracker
  engine: GestureEngine
  keyboardMode: boolean
  frameAt?: number
}
