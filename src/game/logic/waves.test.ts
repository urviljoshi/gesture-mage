import { describe, expect, it } from 'vitest'
import { bossWeakness, ENEMIES, enemyWeakness, wavePlan, WaveClock } from './waves'

describe('wave generation', () => {
  it('ramps counts, speed, health and variety with bounded spawn rates', () => {
    expect(wavePlan(1).kinds).toEqual(Array(6).fill('imp'))
    expect(new Set(wavePlan(2).kinds)).toEqual(new Set(['imp', 'wraith']))
    expect(new Set(wavePlan(4).kinds)).toEqual(new Set(['imp', 'wraith', 'bat', 'golem']))
    expect(wavePlan(9).kinds).toHaveLength(22)
    expect(wavePlan(9).speed).toBeGreaterThan(wavePlan(4).speed)
    expect(wavePlan(9).hp).toBeGreaterThan(wavePlan(4).hp)
    expect(wavePlan(99).kinds).toHaveLength(40)
    expect(wavePlan(99).interval).toBe(0.45)
    expect(wavePlan(99).speed).toBe(2.3)
  })
  it('replaces every fifth wave with a colossus', () => {
    for (const n of [5, 10, 15, 20]) expect(wavePlan(n).kinds).toEqual(['boss'])
    expect(ENEMIES.boss.hp).toBeGreaterThan(ENEMIES.golem.hp)
    expect(ENEMIES.golem.speed).toBeLessThan(ENEMIES.imp.speed)
    expect(ENEMIES.bat.speed).toBeGreaterThan(ENEMIES.imp.speed)
  })
  it('waits three seconds, respects the live cap and waits for the last enemy before advancing', () => {
    const clock = new WaveClock()
    expect(clock.update(2, 0)).toBeUndefined()
    expect(clock.wave).toBe(0)
    expect(clock.update(1, 0)).toBe('imp')
    expect(clock.wave).toBe(1)
    expect(clock.update(10, 30)).toBeUndefined()
    for (let i = 0; i < 5; i++) expect(clock.update(2, 1)).toBe('imp')
    expect(clock.update(20, 1)).toBeUndefined(); expect(clock.wave).toBe(1)
    expect(clock.update(2, 0)).toBeUndefined()
    expect(clock.update(1, 0)).toBe('imp'); expect(clock.wave).toBe(2)
  })
})
describe('boss weakness', () => {
  it('rotates on four-second boundaries and wraps after sixteen seconds', () => {
    expect([0, 3.999, 4, 8, 12, 16, 20].map(bossWeakness)).toEqual(['fire', 'fire', 'ice', 'lightning', 'earth', 'fire', 'ice'])
    expect(enemyWeakness('boss', 12)).toBe('earth')
    expect(enemyWeakness('imp', 12)).toBe('ice')
  })
})
