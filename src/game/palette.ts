import type { Pose } from '../gestures/poses'

export const POSE_COLORS: Record<Pose, number> = {
  fist: 0xff873c, open_palm: 0x64e5f5, victory: 0xffde6d,
  rock: 0x9eae65, point: 0xf4f1ff, pinch: 0xbb83ff,
  thumbs_up: 0x73e4aa, none: 0x8582a0,
}

export const POSE_NAMES: Record<Pose, string> = {
  open_palm: 'Ice', fist: 'Fire', point: 'Focus', victory: 'Lightning',
  pinch: 'Arcane', thumbs_up: 'Vitality', rock: 'Earth', none: 'Rest',
}
