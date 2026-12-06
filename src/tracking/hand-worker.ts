import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import type { WorkerReply, WorkerRequest } from './protocol'

let landmarker: HandLandmarker | undefined
const reply = (message: WorkerReply): void => self.postMessage(message)

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const message = event.data
  try {
    if (message.type === 'init') {
      // Module WASM loader is required inside a module worker (no importScripts).
      const files = await FilesetResolver.forVisionTasks(`${message.baseUrl}mediapipe`, true)
      const create = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${message.baseUrl}models/hand_landmarker.task`, delegate },
        runningMode: 'VIDEO', numHands: 2,
        canvas: new OffscreenCanvas(640, 480),
      })
      let delegate: 'GPU' | 'CPU' = 'GPU'
      try { landmarker = await create('GPU') }
      catch { delegate = 'CPU'; landmarker = await create('CPU') }
      reply({ type: 'ready', delegate })
    } else {
      try {
        if (!landmarker) throw new Error('Hand model is not ready')
        const begin = performance.now()
        const result = landmarker.detectForVideo(message.bitmap, message.timestamp)
        reply({ type: 'frame', frame: {
          timestamp: message.timestamp,
          detectionMs: performance.now() - begin,
          hands: result.landmarks.map((landmarks, index) => ({
            landmarks, timestamp: message.timestamp,
            // Tasks Vision 1.3 HandLandmarkerResult (vision.d.ts): Left/Right are
            // the subject's hands for unmirrored input; mirrored input inverts them.
            // HandTracker passes createImageBitmap(video) without flipping. Keep
            // these anatomical labels; Game flips only the displayed webcam and
            // GestureEngine mirrors positions, never labels. H swaps player roles.
            // https://developers.google.com/mediapipe/solutions/vision/hand_landmarker
            handedness: result.handedness[index]?.[0]?.categoryName === 'Left' ? 'Left' : 'Right',
            confidence: result.handedness[index]?.[0]?.score ?? 0,
          })),
        } })
      } finally { message.bitmap.close() }
    }
  } catch (error) {
    reply({ type: 'error', message: error instanceof Error ? error.message : String(error) })
  }
}
