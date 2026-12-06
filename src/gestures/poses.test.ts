import { describe, expect, it } from 'vitest'
import { classifyPose, palmCenter, pinchDistance, POSES } from './poses'
import { poseFixture, transformFixture } from './fixtures'

describe('pose classifier', () => {
  for (const pose of [...POSES, 'none'] as const) {
    for (const mirror of [false, true]) {
      for (const [scale, angle, tilt] of [[1, 0, 0], [0.4, Math.PI / 2, 0], [1.7, Math.PI, 0], [0.8, -1.1, 0.6]]) {
        it(`recognizes ${pose}, mirror=${mirror}, scale=${scale}, rotation=${angle}, tilt=${tilt}`, () => {
          expect(classifyPose(transformFixture(poseFixture(pose), scale, angle, mirror, tilt))).toBe(pose)
        })
      }
    }
  }

  it('rejects missing, nonfinite and degenerate landmarks', () => {
    expect(classifyPose([])).toBe('none')
    const points = poseFixture('open_palm')
    points[3] = { x: NaN, y: 0, z: 0 }
    expect(classifyPose(points)).toBe('none')
    expect(classifyPose(Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 })))).toBe('none')
    expect(pinchDistance([])).toBe(Infinity)
    expect(pinchDistance(Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 })))).toBe(Infinity)
  })

  it('does not mutate input and tolerates small landmark noise', () => {
    for (const pose of POSES) {
      const points = poseFixture(pose).map((p, i) => Object.freeze({ x: p.x + Math.sin(i) * 0.002, y: p.y + Math.cos(i) * 0.002, z: p.z }))
      expect(classifyPose(Object.freeze(points))).toBe(pose)
    }
  })

  it('normalizes pinch distance by palm size across transforms', () => {
    const points = poseFixture('pinch')
    expect(pinchDistance(points)).toBeLessThan(0.25)
    expect(pinchDistance(transformFixture(points, 2.4, 1.2, true, 0.3))).toBeCloseTo(pinchDistance(points), 8)
    expect(pinchDistance(poseFixture('open_palm'))).toBeGreaterThan(0.38)
  })

  it('uses only the wrist and four knuckles for palm center', () => {
    const points = poseFixture('open_palm')
    const center = palmCenter(points)
    points[8] = { x: 100, y: -100, z: 7 }
    expect(palmCenter(points)).toEqual(center)
    expect(center.x).toBeCloseTo([0, 5, 9, 13, 17].reduce((sum, i) => sum + points[i].x, 0) / 5)
  })
})
