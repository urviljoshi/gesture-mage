import type { Landmark } from '../tracking/types'
import type { Pose } from './poses'

/** Synthetic joint chains, expressed in palm units then mapped to camera space. */
export function poseFixture(pose: Pose): Landmark[] {
  const p = (x: number, y: number, z = 0): Landmark => ({ x, y, z })
  const points: Landmark[] = [p(0, 0), p(-0.4, -0.3), p(-0.65, -0.6), p(-0.3, -0.72), p(0, -0.65)]
  const active: Record<Pose, readonly boolean[]> = {
    open_palm: [true, true, true, true], fist: [false, false, false, false],
    point: [true, false, false, false], victory: [true, true, false, false],
    rock: [true, false, false, true], thumbs_up: [false, false, false, false],
    pinch: [true, true, true, true], none: [false, false, true, false],
  }
  for (let finger = 0; finger < 4; finger++) {
    const x = -0.45 + finger * 0.3
    const y = finger === 1 ? -1.1 : -0.95
    points.push(p(x, y))
    if (active[pose][finger]) points.push(p(x, y - 0.45), p(x, y - 0.75), p(x, y - 1.02))
    else points.push(p(x, y - 0.25), p(x, y + 0.03, -0.15), p(x, y + 0.25, -0.1))
  }
  if (pose === 'thumbs_up' || pose === 'open_palm') {
    points[2] = p(-0.8, -0.7)
    points[3] = p(-1.1, -1)
    points[4] = p(-1.4, -1.3)
  }
  if (pose === 'pinch') points[4] = p(points[8].x + 0.08, points[8].y, points[8].z)
  return points.map(point => ({ x: 0.5 + point.x * 0.17, y: 0.75 + point.y * 0.17, z: point.z * 0.17 }))
}

export function transformFixture(points: readonly Landmark[], scale: number, angle: number, mirror: boolean, tilt = 0): Landmark[] {
  return points.map(point => {
    const x = (point.x - 0.5) * scale * (mirror ? -1 : 1)
    const y = (point.y - 0.5) * scale
    const z = point.z * scale
    const rx = x * Math.cos(angle) - y * Math.sin(angle)
    const ry = x * Math.sin(angle) + y * Math.cos(angle)
    return { x: 0.5 + rx, y: 0.5 + ry * Math.cos(tilt) - z * Math.sin(tilt), z: ry * Math.sin(tilt) + z * Math.cos(tilt) }
  })
}
