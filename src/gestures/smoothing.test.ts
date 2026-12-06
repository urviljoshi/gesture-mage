import { describe, expect, it } from 'vitest'
import { PinchHysteresis, PoseSmoother } from './smoothing'

describe('pose debounce', () => {
  it('requires the full hold time and preserves the old pose during transitions', () => {
    const smoother = new PoseSmoother()
    expect(smoother.update('fist', 0)).toBe('none')
    expect(smoother.update('fist', 119)).toBe('none')
    expect(smoother.update('fist', 120)).toBe('fist')
    expect(smoother.update('point', 150)).toBe('fist')
    expect(smoother.update('point', 270)).toBe('point')
  })
  it('restarts the timer after a noisy candidate', () => {
    const smoother = new PoseSmoother()
    smoother.update('fist', 0)
    smoother.update('point', 100)
    expect(smoother.update('fist', 119)).toBe('none')
    expect(smoother.update('fist', 238)).toBe('none')
    expect(smoother.update('fist', 239)).toBe('fist')
  })
  it('debounces none and ignores stale timestamps', () => {
    const smoother = new PoseSmoother(20)
    smoother.update('rock', 10)
    smoother.update('rock', 30)
    expect(smoother.update('none', 20)).toBe('rock')
    expect(smoother.update('none', 40)).toBe('rock')
    expect(smoother.update('none', 60)).toBe('none')
  })
})

describe('pinch hysteresis', () => {
  it('uses distinct enter and release thresholds to prevent chatter', () => {
    const pinch = new PinchHysteresis()
    expect(pinch.update(0.3)).toBe(false)
    expect(pinch.update(0.25)).toBe(true)
    expect(pinch.update(0.32)).toBe(true)
    expect(pinch.update(0.379)).toBe(true)
    expect(pinch.update(0.38)).toBe(false)
    expect(pinch.update(0.3)).toBe(false)
  })
  it('releases on invalid readings and validates thresholds', () => {
    const pinch = new PinchHysteresis()
    pinch.update(0.1)
    expect(pinch.update(NaN)).toBe(false)
    expect(() => new PinchHysteresis(0.4, 0.3)).toThrow()
  })
})
