import type Phaser from 'phaser'
import type { GestureState } from '../gestures/GestureEngine'
import type { Controls } from '../gestures/controls'

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15],
  [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
] as const

export function drawSkeleton(graphics: Phaser.GameObjects.Graphics, hand: GestureState, width: number, height: number): void {
  if (hand.landmarks.length !== 21) return
  const color = hand.handedness === 'Left' ? 0x64e5f5 : 0xd2a2ff
  graphics.lineStyle(2, color, 0.65)
  for (const [a, b] of BONES) {
    const start = hand.landmarks[a]
    const end = hand.landmarks[b]
    graphics.lineBetween(start.x * width, start.y * height, end.x * width, end.y * height)
  }
  graphics.fillStyle(color, 0.9)
  for (const point of hand.landmarks) graphics.fillCircle(point.x * width, point.y * height, 3)
}

export function hudText(fps: number, detectionMs: number, hands: readonly GestureState[], controls: Controls): string {
  return [
    `${Math.round(fps)} FPS  /  ${detectionMs.toFixed(1)} ms detection`,
    `Selector fingers: ${controls.selector?.fingerCount ?? '—'}  /  Caster: ${controls.caster?.handedness ?? '—'}`,
    `Palm size: ${controls.push.palmSize.toFixed(3)}  growth: ${(controls.push.growth * 100).toFixed(1)}%  rate: ${(controls.push.growthRate * 100).toFixed(0)}%/s`,
    `Push: ${controls.push.armed ? 'ARMED' : 'WAITING FOR RETURN / SETTLE'}  cooldown: ${Math.ceil(controls.push.cooldownRemaining)} ms`,
    ...hands.map(hand => `${hand.handedness.padEnd(5)}  ${hand.pose.padEnd(10)}  pinch ${hand.pinchDistance.toFixed(2)}${hand.pinching ? ' [held]' : ''}`),
    ...(hands.length ? [] : ['No hands detected']),
  ].join('\n')
}
