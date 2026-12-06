import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HandTracker } from './HandTracker'
import type { WorkerReply, WorkerRequest } from './protocol'

class FakeWorker {
  static instances: FakeWorker[] = []
  onmessage?: (event: { data: WorkerReply }) => void
  onerror?: (event: { message: string }) => void
  terminate = vi.fn()
  postMessage = vi.fn((request: WorkerRequest) => {
    if (request.type === 'init') queueMicrotask(() => this.reply({ type: 'ready', delegate: 'CPU' }))
  })
  constructor() { FakeWorker.instances.push(this) }
  reply(data: WorkerReply): void { this.onmessage?.({ data }) }
}

describe('HandTracker lifecycle', () => {
  const stopTrack = vi.fn()
  const stream = { getTracks: () => [{ stop: stopTrack }], getVideoTracks: () => [{ addEventListener: vi.fn() }] }
  let getUserMedia = vi.fn()
  let videoCallback: (now: number, metadata: { mediaTime: number }) => void
  let tracker: HandTracker
  let video: {
    autoplay: boolean; muted: boolean; playsInline: boolean; className: string;
    readyState: number; currentTime: number; srcObject: unknown;
    setAttribute: ReturnType<typeof vi.fn>; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>;
    requestVideoFrameCallback?: (callback: typeof videoCallback) => number;
    cancelVideoFrameCallback: ReturnType<typeof vi.fn>;
  }

  beforeEach(() => {
    FakeWorker.instances = []
    stopTrack.mockClear()
    getUserMedia = vi.fn().mockResolvedValue(stream)
    video = {
      autoplay: false, muted: false, playsInline: false, className: '',
      readyState: 2, currentTime: 0, srcObject: null,
      setAttribute: vi.fn(), play: vi.fn().mockResolvedValue(undefined), pause: vi.fn(),
      requestVideoFrameCallback: callback => { videoCallback = callback; return 1 },
      cancelVideoFrameCallback: vi.fn(),
    }
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    vi.stubGlobal('document', { createElement: () => video, body: { append: vi.fn() }, baseURI: 'http://localhost/mage/' })
    vi.stubGlobal('Worker', FakeWorker)
    vi.stubGlobal('OffscreenCanvas', class {})
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
    tracker = new HandTracker()
  })

  afterEach(() => {
    tracker.stop()
    vi.unstubAllGlobals()
  })

  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['NotFoundError', 'no-camera'],
    ['NotReadableError', 'camera-unavailable'],
  ])('reports typed %s failures without starting inference', async (name, code) => {
    getUserMedia.mockRejectedValue(new DOMException('Camera error', name))
    await expect(tracker.start()).rejects.toMatchObject({ code })
    expect(tracker.status).toBe('error')
    expect(tracker.error?.code).toBe(code)
    expect(FakeWorker.instances).toHaveLength(0)
  })

  it('releases a stream granted after stop, without starting the model', async () => {
    let grant!: (value: typeof stream) => void
    getUserMedia.mockReturnValue(new Promise<typeof stream>(resolve => { grant = resolve }))
    const start = tracker.start()
    tracker.stop()
    grant(stream)
    await start
    expect(stopTrack).toHaveBeenCalledOnce()
    expect(tracker.status).toBe('stopped')
    expect(FakeWorker.instances).toHaveLength(0)
  })

  it('requests the camera, emits frames and never queues duplicate or concurrent inference', async () => {
    const receive = vi.fn()
    tracker.onFrame(receive)
    await tracker.start()
    receive.mockClear()
    expect(tracker.status).toBe('running')
    expect(tracker.delegate).toBe('CPU')
    expect(getUserMedia).toHaveBeenCalledWith({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' } })
    const worker = FakeWorker.instances[0]
    videoCallback(0, { mediaTime: 1 })
    await Promise.resolve()
    videoCallback(0, { mediaTime: 2 })
    await Promise.resolve()
    expect(worker.postMessage.mock.calls.filter(([request]) => request.type === 'detect')).toHaveLength(1)
    worker.reply({ type: 'frame', frame: { hands: [], timestamp: 1, detectionMs: 4 } })
    expect(receive).toHaveBeenCalledWith({ hands: [], timestamp: 1, detectionMs: 4 })
    videoCallback(0, { mediaTime: 1 })
    await Promise.resolve()
    expect(worker.postMessage.mock.calls.filter(([request]) => request.type === 'detect')).toHaveLength(1)
    videoCallback(0, { mediaTime: 3 })
    await Promise.resolve()
    expect(worker.postMessage.mock.calls.filter(([request]) => request.type === 'detect')).toHaveLength(2)
    tracker.stop()
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(stopTrack).toHaveBeenCalledOnce()
    expect(video.srcObject).toBeNull()
    expect(video.cancelVideoFrameCallback).toHaveBeenCalled()
  })

  it('falls back to animation frames and checks video time', async () => {
    delete video.requestVideoFrameCallback
    let raf!: () => void
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => { raf = callback; return 42 })
    const cancel = vi.fn()
    vi.stubGlobal('cancelAnimationFrame', cancel)
    await tracker.start()
    const worker = FakeWorker.instances[0]
    raf()
    await Promise.resolve()
    worker.reply({ type: 'frame', frame: { hands: [], timestamp: 1, detectionMs: 4 } })
    raf()
    await Promise.resolve()
    expect(worker.postMessage.mock.calls.filter(([request]) => request.type === 'detect')).toHaveLength(1)
    tracker.stop()
    expect(cancel).toHaveBeenCalledWith(42)
  })

  it('closes in-flight bitmap captures after stop and unsubscribes frame listeners', async () => {
    let complete!: (bitmap: { close: ReturnType<typeof vi.fn> }) => void
    vi.stubGlobal('createImageBitmap', () => new Promise(resolve => { complete = resolve }))
    const receive = vi.fn()
    const unsubscribe = tracker.onFrame(receive)
    await tracker.start()
    unsubscribe()
    receive.mockClear()
    videoCallback(0, { mediaTime: 1 })
    tracker.stop()
    const bitmap = { close: vi.fn() }
    complete(bitmap)
    await Promise.resolve()
    expect(bitmap.close).toHaveBeenCalledOnce()
    expect(receive).not.toHaveBeenCalled()
    expect(FakeWorker.instances[0].postMessage.mock.calls.filter(([request]) => request.type === 'detect')).toHaveLength(0)
  })

  it('clears hands and releases the camera if worker inference fails', async () => {
    await tracker.start()
    const receive = vi.fn()
    tracker.onFrame(receive)
    FakeWorker.instances[0].reply({ type: 'error', message: 'Inference failed' })
    expect(tracker.status).toBe('error')
    expect(tracker.error?.code).toBe('detection-failed')
    expect(stopTrack).toHaveBeenCalledOnce()
    expect(receive).toHaveBeenCalledWith(expect.objectContaining({ hands: [] }))
  })
})
