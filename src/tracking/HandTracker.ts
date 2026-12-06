import type { HandFrame } from './types'
import type { WorkerReply, WorkerRequest } from './protocol'

export type TrackerStatus = 'idle' | 'requesting' | 'loading' | 'running' | 'stopped' | 'error'
export type TrackingErrorCode = 'permission-denied' | 'no-camera' | 'camera-unavailable' | 'unsupported' | 'model-failed' | 'detection-failed'

export class TrackingError extends Error {
  readonly code: TrackingErrorCode
  constructor(code: TrackingErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'TrackingError'
    this.code = code
  }
}

function cameraError(error: unknown): TrackingError {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return new TrackingError('permission-denied', 'Camera permission denied. Use keyboard and mouse, or allow the camera and reload.', error)
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return new TrackingError('no-camera', 'No webcam found. Keyboard and mouse mode is ready.', error)
  return new TrackingError('camera-unavailable', 'Camera unavailable or in use by another app. Keyboard and mouse mode is ready.', error)
}

export class HandTracker {
  readonly video: HTMLVideoElement = document.createElement('video')
  status: TrackerStatus = 'idle'
  error: TrackingError | null = null
  delegate: 'GPU' | 'CPU' | null = null
  private stream?: MediaStream
  private worker?: Worker
  private listeners = new Set<(frame: HandFrame) => void>()
  private generation = 0
  private callbackId?: number
  private usesVideoCallback = false
  private busy = false
  private lastVideoTime = -1
  private cancelInit?: () => void
  private inferenceTimer?: ReturnType<typeof setTimeout>

  constructor() {
    this.video.autoplay = true
    this.video.muted = true
    this.video.playsInline = true
    this.video.setAttribute('aria-hidden', 'true')
    // Keep the video attached for browsers which suspend detached video elements.
    this.video.className = 'tracking-video'
    document.body.append(this.video)
  }

  onFrame(callback: (frame: HandFrame) => void): () => void {
    this.listeners.add(callback)
    return () => { this.listeners.delete(callback) }
  }

  async start(): Promise<void> {
    if (['requesting', 'loading', 'running'].includes(this.status)) return
    this.stop()
    const generation = this.generation
    this.error = null
    this.status = 'requesting'
    try {
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.Worker || !globalThis.createImageBitmap || !globalThis.OffscreenCanvas) {
        throw new TrackingError('unsupported', 'Camera tracking needs a modern browser on HTTPS or localhost. Keyboard and mouse mode is ready.')
      }
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
          width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user',
        } })
      } catch (error) { throw cameraError(error) }
      if (generation !== this.generation) { stream.getTracks().forEach(track => track.stop()); return }
      this.stream = stream
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (generation === this.generation) this.fail(new TrackingError('camera-unavailable', 'Camera disconnected. Keyboard and mouse mode is ready.'))
      }))
      this.video.srcObject = stream
      await this.video.play()
      if (generation !== this.generation) return
      this.status = 'loading'
      const worker = new Worker(new URL('./hand-worker.ts', import.meta.url), { type: 'module' })
      this.worker = worker
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => finish(new TrackingError('model-failed', 'Hand model loading timed out. Use keyboard and mouse.')), 45000)
        const finish = (error?: Error): void => {
          clearTimeout(timer)
          this.cancelInit = undefined
          if (error) reject(error); else resolve()
        }
        this.cancelInit = () => finish(new Error('Tracking stopped'))
        worker.onerror = event => finish(new TrackingError('model-failed', 'Could not load the local hand model. Use keyboard and mouse.', event.message))
        worker.onmessage = (event: MessageEvent<WorkerReply>) => {
          if (event.data.type === 'ready') { this.delegate = event.data.delegate; finish() }
          if (event.data.type === 'error') finish(new TrackingError('model-failed', 'Could not initialize hand tracking. Use keyboard and mouse.', event.data.message))
        }
        const request: WorkerRequest = { type: 'init', baseUrl: new URL(import.meta.env.BASE_URL, document.baseURI).href }
        worker.postMessage(request)
      })
      if (generation !== this.generation) return
      worker.onerror = () => this.fail(new TrackingError('detection-failed', 'Hand tracking stopped. Keyboard and mouse mode is ready.'))
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        if (generation !== this.generation) return
        clearTimeout(this.inferenceTimer)
        this.busy = false
        if (event.data.type === 'error') {
          this.fail(new TrackingError('detection-failed', 'Hand tracking failed. Keyboard and mouse mode is ready.', event.data.message))
        } else if (event.data.type === 'frame') {
          for (const callback of this.listeners) callback(event.data.frame)
        }
      }
      this.status = 'running'
      this.schedule(generation)
    } catch (error) {
      if (generation !== this.generation) return
      this.fail(error instanceof TrackingError ? error : cameraError(error))
      throw this.error
    }
  }

  private schedule(generation: number): void {
    if (generation !== this.generation || this.status !== 'running') return
    this.usesVideoCallback = typeof this.video.requestVideoFrameCallback === 'function'
    if (this.usesVideoCallback) {
      this.callbackId = this.video.requestVideoFrameCallback((_, metadata) => {
        this.schedule(generation)
        void this.capture(metadata.mediaTime, generation)
      })
    } else {
      this.callbackId = requestAnimationFrame(() => {
        this.schedule(generation)
        void this.capture(this.video.currentTime, generation)
      })
    }
  }

  private async capture(mediaTime: number, generation: number): Promise<void> {
    if (this.busy || mediaTime === this.lastVideoTime || this.video.readyState < 2) return
    this.lastVideoTime = mediaTime
    this.busy = true
    const timestamp = performance.now()
    try {
      const bitmap = await createImageBitmap(this.video)
      if (generation !== this.generation) { bitmap.close(); return }
      const request: WorkerRequest = { type: 'detect', bitmap, timestamp }
      this.worker!.postMessage(request, [bitmap])
      this.inferenceTimer = setTimeout(() => this.fail(new TrackingError('detection-failed', 'Hand tracking timed out. Keyboard and mouse mode is ready.')), 15000)
    } catch (error) {
      if (generation === this.generation) this.fail(new TrackingError('detection-failed', 'Could not read camera frames. Use keyboard and mouse.', error))
    }
  }

  private fail(error: TrackingError): void {
    this.stop()
    this.error = error
    this.status = 'error'
  }

  stop(): void {
    this.generation++
    this.cancelInit?.()
    clearTimeout(this.inferenceTimer)
    if (this.callbackId !== undefined) {
      if (this.usesVideoCallback) this.video.cancelVideoFrameCallback(this.callbackId)
      else cancelAnimationFrame(this.callbackId)
    }
    this.callbackId = undefined
    this.worker?.terminate()
    this.worker = undefined
    this.stream?.getTracks().forEach(track => track.stop())
    this.stream = undefined
    this.video.pause()
    this.video.srcObject = null
    this.busy = false
    this.lastVideoTime = -1
    this.delegate = null
    this.status = 'stopped'
    for (const callback of this.listeners) callback({ hands: [], timestamp: performance.now(), detectionMs: 0 })
  }
}
