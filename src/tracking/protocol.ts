import type { HandFrame } from './types'

export type WorkerRequest =
  | { type: 'init'; baseUrl: string }
  | { type: 'detect'; bitmap: ImageBitmap; timestamp: number }

export type WorkerReply =
  | { type: 'ready'; delegate: 'GPU' | 'CPU' }
  | { type: 'frame'; frame: HandFrame }
  | { type: 'error'; message: string }
