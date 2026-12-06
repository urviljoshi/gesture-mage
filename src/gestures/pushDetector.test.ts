import { describe, expect, it } from 'vitest'
import { imagePalmSize, PushDetector } from './pushDetector'
import { poseFixture, transformFixture } from './fixtures'

describe('PushDetector', () => {
  it('includes the exact 18% / 180 ms boundary after the sample ring wraps', () => {
    const push = new PushDetector()
    for (let t = 0; t <= 600; t += 10) expect(push.update(t, 0.2, true)).toBeUndefined()
    expect(push.update(780, 0.236, true)).toBeDefined()
    const outsideWindow = new PushDetector()
    outsideWindow.update(0, 0.2, true)
    expect(outsideWindow.update(181, 0.236, true)).toBeUndefined()
  })

  it('fires once on fast growth and reports a bounded speed-based strength', () => {
    const push = new PushDetector()
    expect(push.update(0, 0.2, true)).toBeUndefined()
    expect(push.update(60, 0.215, true)).toBeUndefined()
    expect(push.update(120, 0.24, true)).toBeCloseTo(0.2 / 0.12 / 4)
    expect(push.armed).toBe(false)
    for (let t = 150; t <= 600; t += 30) expect(push.update(t, 0.24 + t * 0.0002, true)).toBeUndefined()
    expect(push.armed).toBe(false)
    const fast = new PushDetector()
    fast.update(0, 0.2, true)
    expect(fast.update(50, 0.3, true)).toBe(1)
  })

  it('ignores slow approach, jitter, retreat, closed palms, and isolated glitches', () => {
    for (const sizeAt of [(t: number) => 0.2 + t * 0.00005, (t: number) => 0.2 + Math.sin(t) * 0.004, (t: number) => 0.4 - t * 0.00005]) {
      const push = new PushDetector()
      for (let t = 0; t <= 2000; t += 30) expect(push.update(t, sizeAt(t), true)).toBeUndefined()
    }
    const push = new PushDetector()
    push.update(0, 0.2, false)
    expect(push.update(60, 0.3, false)).toBeUndefined()
    expect(push.update(90, 0.3, true)).toBeUndefined()
    const glitch = new PushDetector()
    glitch.update(0, 0.2, true)
    expect(glitch.update(10, 0.3, true)).toBeUndefined()
    expect(glitch.update(50, 0.2, true)).toBeUndefined()
  })

  it('requires cooldown AND return, then a fresh push', () => {
    const push = new PushDetector()
    push.update(0, 0.2, true)
    expect(push.update(100, 0.24, true)).toBeDefined()
    push.update(150, 0.2, true)
    expect(push.armed).toBe(false)
    push.update(300, 0.2, true)
    expect(push.update(449, 0.2, true)).toBeUndefined()
    expect(push.armed).toBe(false)
    expect(push.update(450, 0.2, true)).toBeUndefined()
    expect(push.armed).toBe(true)
    expect(push.update(550, 0.24, true)).toBeDefined()
  })

  it('can re-arm after settling at a new size without casting while held', () => {
    const push = new PushDetector()
    push.update(0, 0.2, true)
    push.update(100, 0.24, true)
    for (let t = 150; t <= 900; t += 50) expect(push.update(t, 0.24, true)).toBeUndefined()
    expect(push.armed).toBe(true)
    expect(push.update(1000, 0.29, true)).toBeDefined()
  })

  it('does not bridge closed palms, stale timestamps, invalid input or detection gaps', () => {
    const push = new PushDetector()
    push.update(100, 0.2, true)
    expect(push.update(100, 0.3, true)).toBeUndefined()
    expect(push.update(90, 0.3, true)).toBeUndefined()
    push.update(110, 0.2, false)
    expect(push.update(150, 0.3, true)).toBeUndefined()
    expect(push.update(200, NaN, true)).toBeUndefined()
    expect(push.update(250, 0.4, true)).toBeUndefined()
    expect(push.update(500, 0.6, true)).toBeUndefined()
  })

  it('uses configurable growth/window thresholds', () => {
    const push = new PushDetector({ growthThreshold: 0.3, windowMs: 100 })
    push.update(0, 0.2, true)
    expect(push.update(80, 0.24, true)).toBeUndefined()
    expect(push.update(100, 0.27, true)).toBeDefined()
  })

  it('measures image-space size independently of z and finger extension', () => {
    const points = poseFixture('open_palm')
    const size = imagePalmSize(points)
    expect(imagePalmSize(poseFixture('fist'))).toBeCloseTo(size)
    expect(imagePalmSize(points.map(p => ({ ...p, z: 500 })))).toBe(size)
    expect(imagePalmSize(transformFixture(points, 1.2, 0.7, true))).toBeCloseTo(size * 1.2)
    expect(imagePalmSize([])).toBe(0)
  })
})
