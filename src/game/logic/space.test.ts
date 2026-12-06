import { describe, expect, it } from 'vitest'
import { aimTarget, chainTargets, overlaps, project, VANISH } from './space'

describe('pseudo-3D projection and collisions', () => {
  it('preserves the palm origin and converges toward a point above center', () => {
    const near = project({ x: 0.9, y: 0.8, z: 0 }), far = project({ x: 0.9, y: 0.8, z: 1 })
    expect(near.x).toBe(0.9); expect(near.y).toBe(0.8); expect(near.scale).toBe(1)
    expect(Math.abs(far.x - VANISH.x)).toBeLessThan(0.05)
    expect(far.scale).toBeCloseTo(0.12); expect(far.alpha).toBeCloseTo(0.45)
  })
  it('requires BOTH depth proximity and screen overlap', () => {
    const shot = { x: 0.5, y: 0.6, z: 0.4 }
    expect(overlaps(shot, { ...shot, z: 0.45 }, 27, 1280, 720)).toBe(true)
    expect(overlaps(shot, { ...shot, z: 0.6 }, 27, 1280, 720)).toBe(false)
    expect(overlaps(shot, { ...shot, x: 0.9 }, 27, 1280, 720)).toBe(false)
  })
  it('assists the nearest forward enemy within the cone, never a distant lane or passed enemy', () => {
    const origin = { x: 0.5, y: 0.6, z: 0.3 }
    const near = { x: 0.55, y: 0.6, z: 0.5 }, far = { x: 0.55, y: 0.6, z: 0.9 }
    expect(aimTarget(origin, [far, near])).toBe(near)
    expect(aimTarget(origin, [{ x: 0.9, y: 0.6, z: 0.6 }, { ...origin, z: 0.1 }])).toBeUndefined()
  })
  it('chains to at most two distinct nearby enemies and excludes source and distant depth', () => {
    const source = { x: 0.5, y: 0.6, z: 0.5 }
    const a = { ...source, x: 0.52 }, b = { ...source, x: 0.54 }, c = { ...source, x: 0.56 }
    expect(chainTargets(source, [source, c, b, a, { ...source, z: 0.9 }])).toEqual([a, b])
    expect(chainTargets(source, [source])).toEqual([])
  })
})
