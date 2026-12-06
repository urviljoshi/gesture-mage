import type { Landmark } from '../tracking/types'

export const POSES = ['open_palm', 'fist', 'point', 'victory', 'pinch', 'thumbs_up', 'rock'] as const
export type Pose = typeof POSES[number] | 'none'

const distance = (a: Landmark, b: Landmark): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

export function validLandmarks(points: readonly Landmark[]): boolean {
  return points.length === 21 && points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))
}

/** Wrist-to-middle knuckle length, with palm width as a degeneracy guard. */
export function palmSize(points: readonly Landmark[]): number {
  if (!validLandmarks(points)) return 0
  return Math.max(distance(points[0], points[9]), distance(points[5], points[17]))
}

export function palmCenter(points: readonly Landmark[]): Landmark {
  if (!validLandmarks(points)) return { x: 0.5, y: 0.5, z: 0 }
  const palm = [0, 5, 9, 13, 17].map(i => points[i])
  return {
    x: palm.reduce((sum, p) => sum + p.x, 0) / palm.length,
    y: palm.reduce((sum, p) => sum + p.y, 0) / palm.length,
    z: palm.reduce((sum, p) => sum + p.z, 0) / palm.length,
  }
}

/** Thumb/index separation in palm lengths, independent of camera distance. */
export function pinchDistance(points: readonly Landmark[]): number {
  const size = palmSize(points)
  return size > 0.00001 ? distance(points[4], points[8]) / size : Infinity
}

// Cosine between consecutive bones: a straight joint approaches +1.
function alignment(a: Landmark, b: Landmark, c: Landmark): number {
  const length = distance(a, b) * distance(b, c)
  if (length < 1e-12) return -1
  return ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) + (b.z - a.z) * (c.z - b.z)) / length
}

export function extended(points: readonly Landmark[], base: number, size: number): boolean {
  const [mcp, pip, dip, tip] = points.slice(base, base + 4)
  return alignment(mcp, pip, dip) > 0.45
    && alignment(pip, dip, tip) > 0.35
    && distance(tip, points[0]) > distance(pip, points[0]) + size * 0.12
    && distance(tip, mcp) > size * 0.42
}

/** Relative 3D joint geometry: no image-axis or left/right assumptions. */
export function classifyPose(points: readonly Landmark[]): Pose {
  const size = palmSize(points)
  if (size < 0.00001) return 'none'
  if (pinchDistance(points) < 0.25) return 'pinch'
  const [index, middle, ring, pinky] = [5, 9, 13, 17].map(base => extended(points, base, size))
  const thumb = alignment(points[1], points[2], points[3]) > 0.4
    && alignment(points[2], points[3], points[4]) > 0.4
    && distance(points[4], points[5]) > size * 0.65
    && distance(points[4], points[0]) > distance(points[2], points[0]) + size * 0.2
  if (index && middle && ring && pinky) return 'open_palm'
  if (!index && !middle && !ring && !pinky) return thumb ? 'thumbs_up' : 'fist'
  if (index && !middle && !ring && !pinky) return 'point'
  if (index && middle && !ring && !pinky) return 'victory'
  if (index && !middle && !ring && pinky) return 'rock'
  return 'none'
}
