import type { Element } from '../../gestures/controls'

export const WEAKNESS: Record<Element, Element> = { fire: 'ice', ice: 'fire', earth: 'lightning', lightning: 'earth' }
export const BASE_DAMAGE = 26
export function damageFor(attack: Element, element: Element, weakness = WEAKNESS[element], base = BASE_DAMAGE): { damage: number; weak: boolean } {
  const weak = attack === weakness
  return { damage: base * (weak ? 2 : attack === element ? 0.25 : 1), weak }
}
export interface Status { burnRemaining: number; burnDps: number; burnWeak: boolean; slowRemaining: number }
export const freshStatus = (): Status => ({ burnRemaining: 0, burnDps: 0, burnWeak: false, slowRemaining: 0 })
/** Refresh rather than stack. Burn inherits the original hit's resistance and kill credit. */
export function applyStatus(status: Status, attack: Element, hit: { damage: number; weak: boolean }, z: number): number {
  if (attack === 'fire') { status.burnRemaining = 3; status.burnDps = hit.damage * 0.2; status.burnWeak = hit.weak }
  if (attack === 'ice') status.slowRemaining = 2
  return attack === 'earth' ? Math.min(1, z + 0.18) : z
}
export function tickStatus(status: Status, dt: number): { damage: number; weak: boolean; travelTime: number } {
  const seconds = Math.max(0, dt)
  const damage = Math.min(seconds, status.burnRemaining) * status.burnDps
  const slowed = Math.min(seconds, status.slowRemaining)
  status.burnRemaining = Math.max(0, status.burnRemaining - seconds)
  status.slowRemaining = Math.max(0, status.slowRemaining - seconds)
  return { damage, weak: status.burnWeak, travelTime: seconds - slowed * 0.5 }
}

export interface Player { health: number; mana: number; score: number; combo: number }
export const MAX_MANA = 100
export const CAST_COST = 12
export const MANA_REGEN = 15
export const newPlayer = (): Player => ({ health: 100, mana: MAX_MANA, score: 0, combo: 1 })
export function regenerate(player: Player, dt: number): void { player.mana = Math.min(MAX_MANA, player.mana + Math.max(0, dt) * MANA_REGEN) }
export function spendMana(player: Player): boolean {
  if (player.mana < CAST_COST) return false
  player.mana -= CAST_COST
  return true
}
export function awardKill(player: Player, points: number, weak: boolean): number {
  player.combo = weak ? Math.min(5, player.combo + 1) : 1
  const earned = points * player.combo
  player.score += earned
  return earned
}
export function hurtPlayer(player: Player, damage: number): void { player.health = Math.max(0, player.health - damage); player.combo = 1 }
