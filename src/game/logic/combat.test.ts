import { describe, expect, it } from 'vitest'
import { ELEMENTS } from '../../gestures/controls'
import { applyStatus, awardKill, damageFor, freshStatus, hurtPlayer, newPlayer, regenerate, spendMana, tickStatus, WEAKNESS } from './combat'

describe('element damage', () => {
  it('covers all 16 matchups', () => {
    for (const defense of ELEMENTS) for (const attack of ELEMENTS) {
      const result = damageFor(attack, defense)
      expect(result.damage).toBe(attack === WEAKNESS[defense] ? 52 : attack === defense ? 6.5 : 26)
      expect(result.weak).toBe(attack === WEAKNESS[defense])
    }
  })
  it('prioritizes a rotating boss weakness even over same-element resistance', () => {
    expect(damageFor('fire', 'fire', 'fire')).toEqual({ damage: 52, weak: true })
    expect(damageFor('ice', 'fire', 'earth')).toEqual({ damage: 26, weak: false })
    expect(damageFor('lightning', 'earth', 'lightning', 13)).toEqual({ damage: 26, weak: true })
  })
})
describe('mana and health', () => {
  it('allows exactly eight immediate casts, refuses the ninth without charging, then regenerates', () => {
    const player = newPlayer()
    for (let i = 0; i < 8; i++) expect(spendMana(player)).toBe(true)
    expect(player.mana).toBe(4)
    expect(spendMana(player)).toBe(false)
    expect(player.mana).toBe(4)
    regenerate(player, 8 / 15)
    expect(spendMana(player)).toBe(true)
    expect(player.mana).toBe(0)
    regenerate(player, 100); expect(player.mana).toBe(100)
    regenerate(player, -1); expect(player.mana).toBe(100)
  })
  it('clamps health and resets combo after a breach', () => {
    const player = newPlayer(); awardKill(player, 100, true)
    hurtPlayer(player, 12); expect(player.health).toBe(88); expect(player.combo).toBe(1)
    hurtPlayer(player, 100); expect(player.health).toBe(0)
  })
})
describe('score and combo', () => {
  it('starts weakness kills at x2, caps at x5 and resets on an ordinary kill', () => {
    const player = newPlayer()
    expect([1, 2, 3, 4, 5].map(() => awardKill(player, 100, true))).toEqual([200, 300, 400, 500, 500])
    expect(player.score).toBe(1900)
    expect(awardKill(player, 140, false)).toBe(140)
    expect(player.combo).toBe(1)
    expect(awardKill(player, 220, true)).toBe(440)
  })
})
describe('status effects', () => {
  it('burn lasts exactly three seconds and keeps weakness credit from its application', () => {
    const status = freshStatus()
    expect(applyStatus(status, 'fire', { damage: 52, weak: true }, 0.4)).toBe(0.4)
    expect(tickStatus(status, 1)).toEqual({ damage: 10.4, weak: true, travelTime: 1 })
    expect(tickStatus(status, 5).damage).toBe(20.8)
    expect(tickStatus(status, 1).damage).toBe(0)
  })
  it('refreshes burn without stacking and uses resisted damage for burn DPS', () => {
    const status = freshStatus()
    applyStatus(status, 'fire', damageFor('fire', 'fire'), 0.5)
    tickStatus(status, 2)
    applyStatus(status, 'fire', damageFor('fire', 'fire'), 0.5)
    expect(status.burnRemaining).toBe(3)
    expect(tickStatus(status, 3).damage).toBeCloseTo(3.9)
    expect(status.burnWeak).toBe(false)
  })
  it('slows by 50% for two seconds, including partial expiry frames', () => {
    const status = freshStatus()
    applyStatus(status, 'ice', { damage: 26, weak: false }, 0.5)
    expect(tickStatus(status, 1).travelTime).toBe(0.5)
    expect(tickStatus(status, 2).travelTime).toBe(1.5)
    expect(status.slowRemaining).toBe(0)
    expect(tickStatus(status, 1).travelTime).toBe(1)
  })
  it('allows burn and slow together; earth knocks back without exceeding far depth', () => {
    const status = freshStatus(), hit = { damage: 26, weak: false }
    applyStatus(status, 'fire', hit, 0.4); applyStatus(status, 'ice', hit, 0.4)
    expect(tickStatus(status, 1)).toEqual({ damage: 5.2, weak: false, travelTime: 0.5 })
    expect(applyStatus(status, 'earth', hit, 0.4)).toBeCloseTo(0.58)
    expect(applyStatus(status, 'earth', hit, 0.95)).toBe(1)
    expect(applyStatus(status, 'lightning', hit, 0.5)).toBe(0.5)
  })
})
