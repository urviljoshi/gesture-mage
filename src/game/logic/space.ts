export interface Anchor { x: number; y: number; z: number }
export const VANISH = { x: 0.5, y: 0.39 }
export const depthScale = (z: number): number => 1 - Math.max(0, Math.min(1, z)) * 0.88
export function project(anchor: Anchor): { x: number; y: number; scale: number; alpha: number } {
  const scale = depthScale(anchor.z)
  return { x: VANISH.x + (anchor.x - VANISH.x) * scale, y: VANISH.y + (anchor.y - VANISH.y) * scale, scale, alpha: 1 - anchor.z * 0.55 }
}
export function overlaps(a: Anchor, b: Anchor, radius: number, width: number, height: number): boolean {
  const pa = project(a), pb = project(b)
  return Math.abs(a.z - b.z) < 0.09 && Math.hypot((pa.x - pb.x) * width, (pa.y - pb.y) * height) < radius * pb.scale + 12 * pa.scale
}
/** A bounded cone in anchor space avoids snapping across unrelated lanes near the horizon. */
export function aimTarget<T extends Anchor>(origin: Anchor, enemies: readonly T[]): T | undefined {
  let best: T | undefined
  let nearest = Infinity
  for (const enemy of enemies) {
    const lane = Math.hypot(enemy.x - origin.x, enemy.y - origin.y)
    if (enemy.z < origin.z - 0.04 || lane > 0.24) continue
    const distance = lane + Math.abs(enemy.z - origin.z) * 0.25
    if (distance < nearest) { best = enemy; nearest = distance }
  }
  return best
}
export function chainTargets<T extends Anchor>(source: Anchor, enemies: readonly T[]): T[] {
  const p = project(source)
  return enemies.filter(enemy => enemy !== source && Math.abs(enemy.z - source.z) < 0.25 && Math.hypot(project(enemy).x - p.x, project(enemy).y - p.y) < 0.2)
    .sort((a, b) => Math.hypot(a.x - source.x, a.y - source.y) - Math.hypot(b.x - source.x, b.y - source.y)).slice(0, 2)
}
