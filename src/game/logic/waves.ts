import type { Element } from '../../gestures/controls'
import { ELEMENTS } from '../../gestures/controls'
import { WEAKNESS } from './combat'

export type EnemyKind = 'imp' | 'wraith' | 'golem' | 'bat' | 'boss'
export interface EnemySpec { name: string; element: Element; hp: number; speed: number; damage: number; points: number; radius: number }
export const ENEMIES: Record<EnemyKind, EnemySpec> = {
  imp: { name: 'Ember Imp', element: 'fire', hp: 46, speed: 0.075, damage: 10, points: 100, radius: 27 },
  wraith: { name: 'Frost Wraith', element: 'ice', hp: 52, speed: 0.065, damage: 12, points: 140, radius: 29 },
  golem: { name: 'Stone Golem', element: 'earth', hp: 130, speed: 0.042, damage: 20, points: 220, radius: 40 },
  bat: { name: 'Storm Bat', element: 'lightning', hp: 38, speed: 0.115, damage: 8, points: 130, radius: 26 },
  boss: { name: 'Elemental Colossus', element: 'fire', hp: 650, speed: 0.018, damage: 45, points: 1800, radius: 90 },
}
export const BREATHER = 3
export const MAX_ENEMIES = 30
export function wavePlan(wave: number): { kinds: EnemyKind[]; speed: number; hp: number; interval: number } {
  const n = Math.max(1, Math.floor(wave))
  const unlocked: EnemyKind[] = ['imp', 'wraith', 'bat', 'golem'].slice(0, Math.min(4, n)) as EnemyKind[]
  const count = Math.min(40, 4 + n * 2)
  return {
    kinds: n % 5 === 0 ? ['boss'] : Array.from({ length: count }, (_, i) => unlocked[i % unlocked.length]),
    speed: Math.min(2.3, 1 + (n - 1) * 0.065), hp: 1 + Math.max(0, n - 4) * 0.06,
    interval: Math.max(0.45, 1.25 - n * 0.04),
  }
}
/** Aura signals the element to CAST; the body retains its defensive element. */
export function bossWeakness(age: number): Element { return ELEMENTS[Math.floor(Math.max(0, age) / 4) % ELEMENTS.length] }
export function enemyWeakness(kind: EnemyKind, age: number): Element { return kind === 'boss' ? bossWeakness(age) : WEAKNESS[ENEMIES[kind].element] }

export class WaveClock {
  wave = 0
  breather = BREATHER
  private queue: EnemyKind[] = []
  private untilSpawn = 0
  update(dt: number, alive: number): EnemyKind | undefined {
    if (!this.queue.length && alive === 0) {
      this.breather = Math.max(0, this.breather - dt)
      if (this.breather > 0) return
      this.wave++
      this.queue = wavePlan(this.wave).kinds.slice()
      this.untilSpawn = 0
      this.breather = BREATHER
    }
    this.untilSpawn -= dt
    if (this.queue.length && alive < MAX_ENEMIES && this.untilSpawn <= 0) {
      this.untilSpawn = wavePlan(this.wave).interval
      return this.queue.shift()
    }
  }
  get resting(): boolean { return this.queue.length === 0 }
}
