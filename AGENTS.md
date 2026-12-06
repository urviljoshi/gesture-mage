# Gesture Mage — agent guide

A browser game where you play a mage and cast spells with **real hand gestures** captured by the webcam.
Everything runs client-side; no video ever leaves the player's machine. Hosted as a static site (GitHub Pages).

## Stack
- **TypeScript + Vite** (`npm run dev`, `npm run build` = `tsc && vite build`)
- **Phaser 4** (`phaser` package) for rendering, scenes, particles. Phaser 4's API is close to Phaser 3; check `node_modules/phaser/types` when unsure.
- **MediaPipe Tasks Vision** (`@mediapipe/tasks-vision`) `HandLandmarker`, running mode `VIDEO`, up to 2 hands.
  - Model is vendored at `public/models/hand_landmarker.task` (served at `${import.meta.env.BASE_URL}models/hand_landmarker.task`).
  - WASM files must be served locally from `public/mediapipe/` (copied from `node_modules/@mediapipe/tasks-vision/wasm` by the `copy-wasm` npm script, run on `postinstall` and before `dev`/`build`). `public/mediapipe/` is gitignored.
  - No CDN dependencies at runtime.
- Vite `base` must be `./` so the build works on GitHub Pages under a sub-path.

## Architecture (keep these boundaries)
```
src/
  main.ts                 boot: create Phaser game, start tracking
  tracking/
    HandTracker.ts        owns camera + HandLandmarker; emits HandFrame each video frame
    types.ts              HandFrame, Hand (landmarks, handedness, timestamp)
  gestures/
    poses.ts              pure functions: landmarks -> Pose ('open_palm'|'fist'|'point'|'victory'|'pinch'|'thumbs_up'|'rock'|'none')
    smoothing.ts          pose debouncing / hysteresis (pose must be stable N ms before it "counts")
    GestureEngine.ts      consumes HandFrames, produces smoothed per-hand state + events (poseStart/poseEnd/pinchStart/pinchEnd)
  game/
    scenes/               Phaser scenes (Boot, Game, UI/Debug overlay)
  debug/                  hand skeleton overlay, pose label, FPS
```
- `gestures/` must stay **pure and framework-free** (no Phaser, no DOM) so it is unit-testable.
- The game reads gesture state via `GestureEngine`; it never talks to MediaPipe directly.
- Coordinates: landmarks are normalized [0,1]. Display is **mirrored** (selfie view): screen x = 1 - landmark x. Do the mirroring in one place (GestureEngine output) and document it.
- Always keep a **keyboard/mouse fallback** for every gesture so the game is testable without a camera.

## Game vision (phases)
1. **Foundation** — camera, tracking, hand skeleton overlay, pose detection + debug HUD.
2. **Core game** — "mirror mode": webcam feed is the battlefield background, effects come from your real hands. Enemies approach, mana/health, waves.
3. **Runes** — pinch-to-draw fingertip trail, `$Q` recognizer. Spell crafting: left-hand pose = element (fist=fire, open palm=ice, victory=lightning, rock=earth), right-hand drawn rune = shape (line=bolt, circle=shield, triangle=meteor, zigzag=chain) → 16 spells.
4. **Juice** — particles, sound, screen shake, Spellbook tutorial, calibration (handedness, lighting), optional voice incantations (Web Speech API).
5. **Social** — highlight clips (MediaRecorder), GitHub Pages deploy, leaderboard.
6. **Duel** — 1v1 over WebRTC.

## Conventions
- Strict TypeScript, no `any`. Small modules. No new runtime deps without a reason.
- Add `vitest` tests for anything in `gestures/`.
- Handle camera permission denied / no camera gracefully with a clear on-screen message and fallback to keyboard mode.
- Performance: the game loop must not block on detection; call `detectForVideo` at most once per new video frame.

## Phase checklist
- [x] Phase 1 — camera tracking, skeleton overlay, pure poses and debug HUD.
- [x] Phase 1b — webcam-tested selector finger counts and caster palm push; keyboard fallback.
- [x] Phase 2 — mirror battlefield, depth-based enemies/projectiles and aim assist; elemental weaknesses/statuses; health, mana, score and combos; waves and rotating-weakness Colossus; title/game/game-over flow; pause and missing-hand overlay; pooled effects; pure game-rule tests.
- [ ] Phase 3 — pinch-drawn runes and spell crafting.
- [ ] Phase 4 — sound, tutorial, calibration and optional voice incantations.
- [ ] Phase 5 — highlights, deployment workflow and leaderboard.
- [ ] Phase 6 — WebRTC duels.

Phase 2 game rules live in `src/game/logic/` (no Phaser or DOM); rendering and input adapters live in `src/game/systems/` and `src/game/entities/`. Keep `Game.ts` as scene orchestration. Preserve the tested Phase 1b gesture logic. P/Esc pauses; the keyboard pinch-trail fallback is now T. D/M/H remain debug/mirror/hand swap.
