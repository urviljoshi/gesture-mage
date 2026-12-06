import { describe, expect, it } from 'vitest'
import { GestureEngine } from './GestureEngine'
import type { GestureEvent } from './GestureEngine'
import type { Hand, Handedness } from '../tracking/types'
import type { Pose } from './poses'
import { palmCenter } from './poses'
import { poseFixture, transformFixture } from './fixtures'
import type { ControlEvent } from './controls'

function hand(pose: Pose, handedness: Handedness = 'Right'): Hand {
  return { handedness, landmarks: poseFixture(pose), timestamp: 0 }
}
function feed(engine: GestureEngine, timestamp: number, ...hands: Hand[]): void {
  engine.feed({ timestamp, hands, detectionMs: 7 })
}

describe('GestureEngine', () => {
  it('selects independently and emits a cast at the mirrored palm before pose debounce', () => {
    const engine = new GestureEngine()
    const events: ControlEvent[] = []
    engine.controls.onEvent(event => events.push(event))
    feed(engine, 0, hand('victory', 'Left'), hand('fist'))
    feed(engine, 150, hand('victory', 'Left'), hand('fist'))
    expect(engine.controls.element).toBe('ice')
    feed(engine, 180, hand('victory', 'Left'), hand('open_palm'))
    const pushed = transformFixture(poseFixture('open_palm'), 1.2, 0, false)
    feed(engine, 280, hand('victory', 'Left'), { ...hand('open_palm'), landmarks: pushed })
    expect(engine.hands.find(h => h.handedness === 'Right')?.pose).toBe('fist')
    const center = palmCenter(pushed)
    expect(events.at(-1)).toMatchObject({ type: 'cast', element: 'ice', timestamp: 280 })
    const cast = events.at(-1)
    if (cast?.type !== 'cast') throw new Error('Expected cast')
    expect(cast.x).toBeCloseTo(1 - center.x)
    expect(cast.y).toBeCloseTo(center.y)
    expect(cast.strength).toBeCloseTo(0.5)
  })

  it('retains selection and swapped mapping across fallback/reset without pose-driven casts', () => {
    const engine = new GestureEngine()
    const events: ControlEvent[] = []
    engine.controls.onEvent(event => events.push(event))
    engine.controls.selectElement('earth', 0)
    engine.controls.setSwapHands(true)
    engine.reset()
    engine.feedFallback(0.2, 0.3, 'open_palm', false, 100)
    engine.feedFallback(0.8, 0.7, 'fist', false, 200)
    expect(engine.hands[0].handedness).toBe('Left')
    expect(engine.controls.element).toBe('earth')
    expect(events.map(e => e.type)).toEqual(['elementChange'])
    engine.controls.cast(0.8, 0.7, 0.65, 200)
    expect(events.at(-1)).toMatchObject({ type: 'cast', element: 'earth', x: 0.8, y: 0.7 })
  })

  it('debounces independently by handedness, regardless of detection order', () => {
    const engine = new GestureEngine()
    feed(engine, 0, hand('fist', 'Left'), hand('point'))
    feed(engine, 120, hand('point'), hand('fist', 'Left'))
    expect(engine.hands.find(h => h.handedness === 'Left')?.pose).toBe('fist')
    expect(engine.hands.find(h => h.handedness === 'Right')?.pose).toBe('point')
    feed(engine, 150, hand('rock', 'Left'), hand('point'))
    expect(engine.hands.find(h => h.handedness === 'Left')?.pose).toBe('fist')
  })

  it('emits one start/end per stable transition and allows unsubscribe', () => {
    const engine = new GestureEngine()
    const events: GestureEvent[] = []
    const unsubscribe = engine.onEvent(event => events.push(event))
    feed(engine, 0, hand('fist'))
    feed(engine, 120, hand('fist'))
    feed(engine, 140, hand('fist'))
    feed(engine, 150, hand('point'))
    feed(engine, 270, hand('point'))
    expect(events.map(e => [e.type, e.hand.pose])).toEqual([['poseStart', 'fist'], ['poseEnd', 'fist'], ['poseStart', 'point']])
    unsubscribe()
    feed(engine, 280)
    expect(events).toHaveLength(3)
  })

  it('pinches immediately, holds through jitter, and releases once', () => {
    const engine = new GestureEngine()
    const events: GestureEvent[] = []
    engine.onEvent(event => events.push(event))
    feed(engine, 0, hand('pinch'))
    expect(engine.hands[0].pinching).toBe(true)
    expect(engine.hands[0].pose).toBe('none')
    feed(engine, 120, hand('pinch'))
    const jitter = poseFixture('pinch')
    jitter[4] = { ...jitter[8], x: jitter[8].x + 0.06 }
    feed(engine, 130, { ...hand('pinch'), landmarks: jitter })
    expect(engine.hands[0].pinching).toBe(true)
    expect(engine.hands[0].pose).toBe('pinch')
    feed(engine, 140, hand('open_palm'))
    feed(engine, 150, hand('open_palm'))
    expect(events.filter(e => e.type === 'pinchStart')).toHaveLength(1)
    expect(events.filter(e => e.type === 'pinchEnd')).toHaveLength(1)
  })

  it('ends poses and pinches on hand loss and debounces reacquisition', () => {
    const engine = new GestureEngine()
    const events: GestureEvent[] = []
    engine.onEvent(event => events.push(event))
    feed(engine, 0, hand('pinch'))
    feed(engine, 120, hand('pinch'))
    feed(engine, 130)
    expect(engine.hands).toEqual([])
    expect(events.slice(-2).map(e => e.type)).toEqual(['poseEnd', 'pinchEnd'])
    feed(engine, 140, hand('pinch'))
    expect(engine.hands[0].pose).toBe('none')
  })

  it('mirrors exactly once without mutating camera landmarks', () => {
    const engine = new GestureEngine()
    const input = hand('point')
    const original = structuredClone(input)
    feed(engine, 0, input)
    expect(engine.hands[0].indexTip.x).toBeCloseTo(1 - input.landmarks[8].x)
    expect(engine.hands[0].indexTip.y).toBe(input.landmarks[8].y)
    expect(engine.hands[0].palmCenter.x).toBeCloseTo(1 - palmCenter(input.landmarks).x)
    expect(engine.hands[0].landmarks[0].x).toBe(1 - input.landmarks[0].x)
    expect(input).toEqual(original)
    expect(engine.detectionMs).toBe(7)
  })

  it('clamps output, rejects invalid hands and ignores stale frames', () => {
    const engine = new GestureEngine()
    const points = poseFixture('point')
    points[8] = { x: -2, y: 4, z: 0 }
    feed(engine, 50, { ...hand('point'), landmarks: points })
    expect(engine.hands[0].indexTip).toEqual({ x: 1, y: 1, z: 0 })
    feed(engine, 40)
    expect(engine.hands).toHaveLength(1)
    feed(engine, 60, { ...hand('point'), landmarks: [] })
    expect(engine.hands).toHaveLength(0)
  })

  it('chooses the highest-confidence detection for duplicate handedness', () => {
    const engine = new GestureEngine(0)
    feed(engine, 0, { ...hand('fist'), confidence: 0.4 }, { ...hand('point'), confidence: 0.9 })
    expect(engine.hands).toHaveLength(1)
    expect(engine.hands[0].pose).toBe('point')
  })

  it('supports all keyboard poses and ends fallback gestures on reset', () => {
    const engine = new GestureEngine()
    const events: GestureEvent[] = []
    engine.onEvent(event => events.push(event))
    engine.feedFallback(0.2, 0.3, 'pinch', true, 100)
    expect(engine.hands[0].indexTip).toEqual({ x: 0.2, y: 0.3, z: 0 })
    expect(events.map(e => e.type)).toEqual(['poseStart', 'pinchStart'])
    engine.reset(120)
    expect(events.slice(-2).map(e => e.type)).toEqual(['poseEnd', 'pinchEnd'])
    expect(engine.hands).toEqual([])
    feed(engine, 0, hand('fist'))
    expect(engine.hands[0].pose).toBe('none')
  })
})
