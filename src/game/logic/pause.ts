/** Gameplay clocks only advance when neither pause reason is present. */
export class PauseState {
  manual = false
  missing = 0
  hands = false
  update(dt: number, cameraMode: boolean, hasHands: boolean): void {
    this.missing = cameraMode && !hasHands ? this.missing + Math.max(0, dt) : 0
    this.hands = this.missing >= 3
  }
  get active(): boolean { return this.manual || this.hands }
  get message(): string {
    return this.manual ? 'Paused\nP or Esc to resume' : this.hands ? 'Show your hands\nReturn a hand to resume\nK for keyboard & mouse' : ''
  }
}
