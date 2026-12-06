# Gesture Mage

A browser mage playground controlled by real hand gestures. Phase 1b separates element selection from attacking: count fingers on your off hand, then push your casting palm toward the camera. Includes a mirrored webcam battlefield, hand skeletons, elemental projectiles, and glowing pinch trails. Keyboard and mouse provide a full fallback.

## Run locally

Use Node.js 22.12+ (or a newer version supported by Vite).

```sh
npm install
npm run dev
```

Open **http://localhost:5173** and allow camera access, or select **Use keyboard & mouse** / press **K**. Camera permission denied, missing hardware, and model initialization failures display a message and enter keyboard mode automatically. Camera access requires localhost or HTTPS.

```sh
npm test
npm run build
npm run preview
```

`npm install`, `npm run dev`, and `npm run build` copy MediaPipe's WASM files into `public/mediapipe/` automatically. The hand model lives in `public/models/hand_landmarker.task`. Deploy `dist/` to a static host such as GitHub Pages; Vite uses `base: './'` for sub-path hosting.

## Controls

| Input | Action |
| --- | --- |
| Selector hand: 1 finger / **1** | Select fire |
| Selector hand: 2 fingers / **2** | Select ice |
| Selector hand: 3 fingers / **3** | Select lightning |
| Selector hand: 4 fingers / **4** | Select earth |
| Selector hand: 0 fingers (fist) | Keep the selected element |
| Caster hand: push an open palm toward the camera | Cast the selected element from your palm |
| Mouse movement | Position the caster palm in keyboard mode |
| **Space** or left click | Cast once; holding does not repeat |
| **H** | Swap selector/caster hands; current mapping is always shown in the HUD |
| Pinch / hold **P** while moving the mouse | Draw a glowing trail (does not cast or select an element) |
| **K** | Switch keyboard / camera input when tracking is running; skip camera setup on the title screen |
| **M** | Toggle webcam background (tracking continues) |
| **D** | Toggle skeletons and debug HUD: FPS, detection time, poses, pinch distance, selector count, caster palm size/growth rate, push armed state and cooldown |

By default, your **left hand selects** and your **right hand casts**; **H** reverses these roles. Count only index/middle/ring/pinky: any combination counts, and the thumb is ignored. Hold a count for **150 ms** to change element. The initial element is fire. Selection never attacks. With just one hand visible, either hand becomes the caster and the last element stays selected. A colored ring and name mark the selector; a pulsing orb marks the caster. The corner badge always shows the current element.

Keep the whole palm visible. Push detection measures normalized image-space palm length (the larger of wrist-to-middle-knuckle length and index-to-pinky knuckle width). An open palm must grow by **at least 18% over 40–180 ms**. After casting, wait **350 ms** and either return within **6%** of the starting size or settle within **4%** of a fixed size for **220 ms**. A fresh push is then required. Strength is fractional growth per second divided by **4**, clamped to 0–1. These defaults live in `src/gestures/pushDetector.ts`; selector debounce is in `src/gestures/controls.ts`. Wrist-relative z is not used as camera depth. Projectiles shrink and fade toward a point above center, with fire embers, ice shards, lightning flashes, or rock chunks.

Number keys, **Space**, left click, and **P** enter keyboard mode automatically. **K** returns to the camera if tracking is running. Keyboard casts use the same 350 ms cooldown and fixed strength 0.65. If camera setup was skipped or failed, reload to try it again. Left and right skeletons use cyan and lavender; spell colors now indicate the selected element, independently of pose.

Handedness follows the installed Tasks Vision 1.3 API: labels describe the player's anatomical hands for unmirrored input. The worker receives unflipped camera frames; only the displayed webcam and engine output positions are mirrored. This is documented at the worker's label assignment and in the [Hand Landmarker documentation](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker). Check the HUD labels with your own camera; **H** also accommodates an input source that already mirrors frames.

## Architecture and privacy

- `src/tracking/`: owns the webcam and a dedicated MediaPipe worker. GPU inference falls back to CPU; only one new video frame is processed at a time, keeping inference off the rendering thread.
- `src/gestures/`: pure TypeScript pose geometry, finger counting, debounce, pinch hysteresis, bounded push history, and hand-role controls. `GestureEngine.controls.onEvent` emits `elementChange` and `cast { element, x, y, strength }` with timestamps; existing pose/pinch events remain available. Measurements use raw landmarks before the engine's single mirroring boundary (`screen x = 1 - camera x`); all visual positions are clamped to `[0, 1]`.
- `src/game/scenes/`: Phaser boot screen and resizable playground. The video and landmark overlay share the same full-window mapping.
- `src/debug/`: skeleton rendering and HUD formatting.

Everything runs on-device. Webcam images are processed in your browser and are never uploaded or recorded. The model and WASM load from this site; there are no runtime CDN dependencies. Camera tracks and the worker are released when tracking stops or the page closes. **M** only hides the image; it does not turn off the camera.

Synthetic tests cover poses, all 16 finger combinations, scale/rotation invariance, debounce, pinch hysteresis, fast pushes, slow approaches, jitter, cooldown/re-arm, hand loss, swapped roles, one-hand mode, fallback casting, and mirrored cast coordinates. Real webcam accuracy, lighting, handedness and push tuning still need testing on physical devices; this playground does not yet include enemies or rune recognition.
