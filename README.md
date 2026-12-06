# Gesture Mage

A browser survival game played with real hand gestures. Your mirrored webcam is a portal battlefield: elemental enemies emerge from the distance, and spells fly from your palm into the screen. Phases 1, 1b and 2 are implemented. All graphics are generated locally; keyboard and mouse provide a complete fallback.

## Run locally

Use Node.js 22.12+ (or a newer version supported by Vite).

```sh
npm install
npm run dev
```

Open **http://localhost:5173**, allow the camera, then push your casting palm to begin. **Space**, click, or **K** starts keyboard play. Camera permission denial, missing hardware, and model failures display a message and enable fallback. Camera access requires localhost or HTTPS. If setup was skipped or failed, reload to try again.

```sh
npm test
npm run build
npm run preview
```

Install, dev and build copy MediaPipe WASM to `public/mediapipe/`. The model is vendored at `public/models/hand_landmarker.task`. Deploy `dist/` to a static host; Vite uses `base: './'` for GitHub Pages sub-paths. No runtime CDN dependencies.

## Gameplay

Protect the portal for as many waves as possible. Enemies grow larger and clearer as they approach; an enemy reaching you deals damage and disappears. Aim your palm into its lane: shots converge toward the portal above center and bend gently toward nearby enemies. A hit requires both screen overlap and matching depth, so spells cannot hit through the entire battlefield at once.

The small icon above each enemy shows **which element to cast**. Weakness deals **×2 damage**, the same element deals **×0.25**, and other elements deal normal damage. Weakness hits show a colored **WEAK!** damage number.

| Enemy | Element | Weak to | HP / breach damage / points | Behavior |
| --- | --- | --- | --- | --- |
| Ember Imp | Fire | Ice | 46 / 10 / 100 | Basic approach |
| Frost Wraith | Ice | Fire | 52 / 12 / 140 | Sideways drift |
| Stone Golem | Earth | Lightning | 130 / 20 / 220 | Slow and tanky |
| Storm Bat | Lightning | Earth | 38 / 8 / 130 | Fast, erratic flight |
| Elemental Colossus | Fire body | Rotates | 650 / 45 / 1800 | Boss every fifth wave; summons minions |

These are base stats. Speed increases 6.5% per wave (capped at ×2.3); HP increases 6% per wave after wave 4. Regular waves contain `4 + 2 × wave` enemies, capped at 40 total, with at most 30 alive. Wave 1 introduces imps, wave 2 wraiths, wave 3 bats, and wave 4 golems. Spawns start 1.21 seconds apart and accelerate to a 0.45-second floor. Each wave starts after a **3-second breather**, including the first. The boss replaces the normal wave roster, summons one imp or bat every **6 seconds**, and changes weakness every **4 seconds** (fire → ice → lightning → earth). Its aura and icon show the current weakness; the aura pulses during the final second before a change. Its weakness takes priority over same-element resistance.

- **Health:** 100. Breaches flash red, shake the screen, and reset your combo.
- **Mana:** 100 maximum, **12 per cast**, regenerating **15/second**, including breathers. An unaffordable cast produces a puff and “No mana” without a projectile.
- **Base spell damage:** 26, independent of push strength. Strength changes projectile travel speed, keeping camera and keyboard damage equal.
- **Fire:** burns for 3 seconds at 20% of the adjusted hit damage per second. Refreshes rather than stacks; burn kills retain the original hit's weakness credit.
- **Ice:** 50% slow for 2 seconds, with a blue tint. Reapplication refreshes the duration.
- **Lightning:** chains once to up to two nearby enemies for half base damage each, applying each target's own resistance/weakness. Chains do not recursively chain.
- **Earth:** pushes enemies back by 0.18 depth, clamped to the far plane.
- **Score:** the first weakness kill earns ×2, consecutive weakness kills grow to **×5**. A non-weakness kill or taking damage resets to ×1. The resulting multiplier applies to that kill.

Game Over shows score, wave reached and the best score stored in this browser. Push, Space or click to play again. Disabled browser storage does not prevent playing.

## Controls

| Input | Action |
| --- | --- |
| Selector hand: 1 / 2 / 3 / 4 fingers | Fire / ice / lightning / earth |
| **1 / 2 / 3 / 4** | Select the same elements; enter keyboard mode |
| Selector fist (0 fingers) | Keep the selected element |
| Caster: push an open palm toward the camera | Cast from your palm; begin/restart on menus |
| Mouse movement | Aim in keyboard mode |
| **Space** or left click | Begin / cast once / restart; holding does not repeat |
| **H** | Swap selector and caster hands |
| **P** or **Esc** | Pause / resume |
| Pinch / hold **T** while moving the mouse | Draw a glowing trail; no combat effect |
| **K** | Switch keyboard / camera input if tracking is running; skip setup on the title screen |
| **M** | Toggle the mirrored webcam background; tracking continues |
| **D** | Toggle skeletons and debug HUD (FPS, detection, finger count, palm growth, push readiness) |

Default roles: **left selects, right casts**. The HUD shows the current mapping. Count index/middle/ring/pinky only; the thumb is ignored. Hold a count for **150 ms**. With one hand visible, either hand becomes the caster and the current element is retained. A ring marks the selector and a smaller reticle marks the caster.

Push detection is unchanged from webcam-tested Phase 1b: palm growth **18% over 40–180 ms**, **350 ms cooldown**, then return within **6%** of the starting size or settle within **4%** for **220 ms**. Keyboard casts share the cooldown and use strength 0.65. Number keys, Space, click and T enter keyboard mode; K returns to a running camera.

In camera mode, losing all hands for **3 seconds** pauses with “Show your hands.” Returning a hand resumes; K switches to fallback. Manual pause remains until P/Esc even if hands return. Losing window focus also pauses. Pauses freeze movement, status timers, boss rotation, waves, mana and combat effects.

Handedness follows Tasks Vision's anatomical labels for unmirrored input. The worker receives unflipped camera frames; `GestureEngine` alone mirrors landmark positions, and the displayed webcam uses the same full-window mapping. H accommodates swapped roles or an already mirrored source.

## Architecture and privacy

- `src/tracking/`: webcam and a dedicated MediaPipe worker; GPU with CPU fallback, at most one inference per new video frame.
- `src/gestures/`: unchanged, pure pose geometry, finger counts, debounce, pinch, palm-push detection and hand-role controls. The game consumes `GestureEngine` state and cast events.
- `src/game/logic/`: framework-free damage/weakness, statuses, resources, scoring, wave generation/clock, boss rotation, projection, collision/aim assist and pause rules, covered by Vitest.
- `src/game/scenes/`: title, game orchestration and game-over flow.
- `src/game/systems/`: enemies, pooled projectiles, battlefield, input adapter, hand visuals, HUD and menus; `entities/` owns enemy rendering. Projectiles (32), particles (180 per element) and damage labels (40) are bounded reusable pools. Camera texture uploads happen only on new video frames.
- `src/debug/`: skeleton and diagnostic formatting.

Video stays on-device and is never uploaded or recorded. Local camera tracks and the worker are released on stop/page close. M hides the image without turning off the camera. Rune recognition and later phases are not implemented.

`npm test` covers gesture/tracking regressions and pure game rules. Browser smoke checks cover fallback, real projectile collision, pause, no-mana feedback, boss rotation/minions, missing-hand pause, game over, restart, and desktop/mobile layouts. Real-camera gesture tuning is preserved; the new combat balance still benefits from playtesting on physical devices.

The local headless check rendered 30 enemies at approximately 119 FPS in fallback mode. A separate synthetic-camera/MediaPipe check ran at approximately 42 FPS under headless software graphics. The 60 FPS webcam target needs validation on actual camera/GPU hardware; these measurements are not a hardware performance guarantee.
