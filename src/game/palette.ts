import type { Element } from '../gestures/controls'

export const ELEMENT_STYLE: Record<Element, { color: number; name: string; icon: string }> = {
  fire: { color: 0xff792f, name: 'Fire', icon: '🔥' },
  ice: { color: 0x66e9ff, name: 'Ice', icon: '❄' },
  lightning: { color: 0xffe354, name: 'Lightning', icon: '⚡' },
  earth: { color: 0xb58a59, name: 'Earth', icon: '◆' },
}
