# Gesture Mage

A browser mage playground controlled by real hand gestures. Phase 1 provides two-hand tracking, a mirrored webcam battlefield, hand skeletons, pose-colored particle orbs, and glowing pinch trails. No camera? Every pose is available with keyboard and mouse.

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
| Open palm / **1** | Cyan ice orb |
| Fist / **2** | Orange fire orb |
| Point / **3** | White focus orb |
| Victory / **4** | Yellow lightning orb |
| Pinch / **5** | Purple arcane orb and glowing trail |
| Thumbs up / **6** | Green vitality orb |
| Rock horns / **7** | Earth orb |
| Mouse movement | Aim in keyboard mode |
| Hold mouse button | Pinch and draw; release to end the stroke |
| **K** | Switch keyboard / camera input when tracking is running; skip camera setup on the title screen |
| **M** | Toggle webcam background (tracking continues) |
| **D** | Toggle debug HUD: FPS, detection time, handedness, pose, pinch distance |

Number keys also enter keyboard mode, even with a camera connected. Selecting **5** holds the pinch pose until another pose is selected. If camera setup was skipped or failed, reload to try it again. Keep your whole hand visible; pinch your thumb and index finger to draw. A pose must remain stable for 120 ms. Left and right skeletons use cyan and lavender respectively; orb colors indicate the current pose.

## Architecture and privacy

- `src/tracking/`: owns the webcam and a dedicated MediaPipe worker. GPU inference falls back to CPU; only one new video frame is processed at a time, keeping inference off the rendering thread.
- `src/gestures/`: pure TypeScript pose geometry, debounce, pinch hysteresis, and gesture events. The engine is the single landmark mirroring boundary (`screen x = 1 - camera x`); all visual landmark positions are clamped to `[0, 1]`.
- `src/game/scenes/`: Phaser boot screen and resizable playground. The video and landmark overlay share the same full-window mapping.
- `src/debug/`: skeleton rendering and HUD formatting.

Everything runs on-device. Webcam images are processed in your browser and are never uploaded or recorded. The model and WASM load from this site; there are no runtime CDN dependencies. Camera tracks and the worker are released when tracking stops or the page closes. **M** only hides the image; it does not turn off the camera.

Synthetic tests cover all poses, both hands, scale and rotation invariance, debounce, pinch hysteresis, hand loss, events, and mirrored coordinates. Real webcam accuracy, lighting, and GPU compatibility still need testing on physical devices; this foundation does not yet include combat or rune recognition.
