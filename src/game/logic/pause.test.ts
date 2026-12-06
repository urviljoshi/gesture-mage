import { expect, it } from 'vitest'
import { PauseState } from './pause'

it('auto-pauses after three missing-hand seconds only in camera mode', () => {
  const pause = new PauseState()
  pause.update(2.9, true, false); expect(pause.active).toBe(false)
  pause.update(0.1, true, false); expect(pause.active).toBe(true)
  expect(pause.message).toContain('Show your hands')
  pause.update(0.01, true, true); expect(pause.active).toBe(false)
  pause.update(20, false, false); expect(pause.active).toBe(false)
})
it('keeps manual pause when hands return and permits fallback to clear only hand pause', () => {
  const pause = new PauseState()
  pause.update(3, true, false); pause.manual = true
  pause.update(0.1, true, true); expect(pause.active).toBe(true)
  expect(pause.message).toContain('Paused')
  pause.manual = false; expect(pause.active).toBe(false)
  pause.update(3, true, false); pause.update(0, false, false); expect(pause.active).toBe(false)
})
