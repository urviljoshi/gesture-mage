import { describe, expect, it } from 'vitest'
import { Controls, ELEMENTS } from './controls'
import type { ControlEvent, ControlHand } from './controls'
import type { Handedness } from '../tracking/types'

const hand = (handedness: Handedness, fingerCount = 0, palmSize = 0.2): ControlHand => ({
  handedness, fingerCount, palmSize, openPalm: fingerCount === 4, palmCenter: { x: 0.3, y: 0.6, z: 0 },
})
function setup() {
  const controls = new Controls()
  const events: ControlEvent[] = []
  controls.onEvent(event => events.push(event))
  return { controls, events }
}

describe('Controls', () => {
  it('debounces all four elements, ignores selector fist and never attacks on selection', () => {
    const { controls, events } = setup()
    for (let i = 0; i < 4; i++) {
      controls.update([hand('Left', i + 1), hand('Right')], i * 200)
      controls.update([hand('Right'), hand('Left', i + 1)], i * 200 + 150)
      expect(controls.element).toBe(ELEMENTS[i])
    }
    controls.update([hand('Left', 0), hand('Right')], 800)
    controls.update([hand('Left', 0), hand('Right')], 950)
    expect(controls.element).toBe('earth')
    expect(events.map(e => e.type)).toEqual(['elementChange', 'elementChange', 'elementChange'])
  })

  it('restarts debounce on count changes, hand loss and gaps', () => {
    const { controls } = setup()
    const update = (t: number, count: number) => controls.update([hand('Left', count), hand('Right')], t)
    update(0, 2)
    update(100, 3)
    update(180, 2)
    update(329, 2)
    expect(controls.element).toBe('fire')
    update(330, 2)
    expect(controls.element).toBe('ice')
    update(400, 3)
    controls.update([], 450)
    update(550, 3)
    expect(controls.element).toBe('ice')
    update(900, 3)
    expect(controls.element).toBe('ice')
    update(1050, 3)
    expect(controls.element).toBe('lightning')
  })

  it('casts with the selected element and screen position only from the caster', () => {
    const { controls, events } = setup()
    controls.selectElement('ice', 0)
    controls.update([hand('Left', 4), hand('Right', 4)], 0)
    controls.update([hand('Left', 4, 0.25), hand('Right', 4)], 60)
    expect(events.filter(e => e.type === 'cast')).toHaveLength(0)
    controls.update([hand('Left', 4), hand('Right', 4, 0.24)], 100)
    expect(events.at(-1)).toMatchObject({ type: 'cast', element: 'ice', x: 0.3, y: 0.6 })
  })

  it('swaps anatomical hand roles and discards previous motion/debounce', () => {
    const { controls, events } = setup()
    controls.update([hand('Left', 2), hand('Right', 4)], 0)
    controls.setSwapHands(true)
    expect(controls.selectorHand).toBe('Right')
    expect(controls.casterHand).toBe('Left')
    controls.update([hand('Left', 4, 0.3), hand('Right', 3)], 100)
    expect(events).toEqual([])
    controls.update([hand('Left', 4, 0.3), hand('Right', 3)], 250)
    expect(controls.element).toBe('lightning')
    controls.update([hand('Left', 4, 0.36), hand('Right', 3)], 350)
    expect(events.at(-1)?.type).toBe('cast')
  })

  for (const id of ['Left', 'Right'] as const) {
    it(`uses a lone ${id} hand as caster without changing element`, () => {
      const { controls, events } = setup()
      controls.selectElement('ice', 0)
      controls.update([hand(id, 4)], 0)
      controls.update([hand(id, 4)], 150)
      expect(controls.selector).toBeUndefined()
      expect(controls.element).toBe('ice')
      controls.update([hand(id, 4, 0.24)], 250)
      expect(events.at(-1)).toMatchObject({ type: 'cast', element: 'ice' })
    })
  }

  it('does not bridge different casters and preserves cooldown through mode/role changes', () => {
    const { controls, events } = setup()
    controls.update([hand('Left', 4)], 0)
    controls.update([hand('Left', 4), hand('Right', 4, 0.3)], 100)
    expect(events).toEqual([])
    controls.cast(0.4, 0.5, 0.7, 110)
    controls.resetTracking()
    controls.setSwapHands(true)
    controls.cast(0.4, 0.5, 0.7, 200)
    controls.cast(0.4, 0.5, 2, 460)
    expect(events.filter(e => e.type === 'cast')).toHaveLength(2)
    expect(events.at(-1)).toMatchObject({ strength: 1 })
  })

  it('ignores duplicate/stale frames and supports unsubscribing', () => {
    const { controls, events } = setup()
    const unsubscribe = controls.onEvent(() => { throw new Error('unsubscribed') })
    unsubscribe()
    controls.update([hand('Right', 4)], 100)
    controls.update([hand('Right', 4, 0.3)], 100)
    controls.update([hand('Right', 4, 0.3)], 90)
    expect(events).toEqual([])
  })
})
