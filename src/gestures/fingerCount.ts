import type { Landmark } from '../tracking/types'
import { extended, palmSize } from './poses'

/** Count any combination of the four fingers. Thumb position is irrelevant. */
export function fingerCount(points: readonly Landmark[]): number {
  const size = palmSize(points)
  if (size < 0.00001) return 0
  return [5, 9, 13, 17].filter(base => extended(points, base, size)).length
}
