import { cp, mkdir } from 'node:fs/promises'

const source = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url)
const destination = new URL('../public/mediapipe/', import.meta.url)
await mkdir(destination, { recursive: true })
await cp(source, destination, { recursive: true })
console.log('MediaPipe WASM copied to public/mediapipe/')
