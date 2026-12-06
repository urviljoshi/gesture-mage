import { describe, expect, it } from 'vitest'
import { fingerCount } from './fingerCount'
import { poseFixture, transformFixture } from './fixtures'

describe('fingerCount', () => {
  for (let mask = 0; mask < 16; mask++) {
    it(`counts combination ${mask.toString(2).padStart(4, '0')}, independent of thumb and orientation`, () => {
      const points = poseFixture('fist')
      const open = poseFixture('open_palm')
      let count = 0
      for (let finger = 0; finger < 4; finger++) {
        if (mask & (1 << finger)) {
          count++
          points.splice(5 + finger * 4, 4, ...open.slice(5 + finger * 4, 9 + finger * 4))
        }
      }
      expect(fingerCount(points)).toBe(count)
      points.splice(1, 4, ...open.slice(1, 5))
      expect(fingerCount(points)).toBe(count)
      expect(fingerCount(transformFixture(points, 0.6, 1.2, true, 0.4))).toBe(count)
    })
  }
  it('rejects invalid and degenerate geometry', () => {
    expect(fingerCount([])).toBe(0)
    expect(fingerCount(Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })))).toBe(0)
    const points = poseFixture('open_palm')
    points[6] = { x: NaN, y: 0, z: 0 }
    expect(fingerCount(points)).toBe(0)
  })
})
