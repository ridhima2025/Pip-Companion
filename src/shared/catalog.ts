// The ratio is the artwork's width divided by its height. Size is its longest side.
export const characters = {
  gojo: { name: 'Gojo', ratio: 480 / 672 },
  jelly: { name: 'Jelly', ratio: 480 / 316 }
} as const

export const themes = {
  frost: 'Frost',
  lilac: 'Lilac',
  rose: 'Rose',
  mint: 'Mint'
} as const

export const errorMotions = {
  stay: 'Stay',
  glide: 'Glide',
  walk: 'Walk & point'
} as const

export type Character = keyof typeof characters
export type Theme = keyof typeof themes
export type ErrorMotion = keyof typeof errorMotions

export const limits = {
  size: { min: 80, max: 240 },
  opacity: { min: 30, max: 100 },
  motion: { min: 0, max: 100 },
  pauseMs: { min: 800, max: 6000 },
  glideMs: { min: 150, max: 1400 }
} as const

export interface Preferences {
  character: Character
  theme: Theme
  size: number
  opacity: number
  motion: number
  comments: boolean
  visible: boolean
  sleeping: boolean
  assistance: boolean
  pauseMs: number
  silent: boolean
  includeWarnings: boolean
  followErrors: boolean
  errorMotion: ErrorMotion
  glideMs: number
  chatTheme: 'light' | 'dark'
  aiModel: string
}

export const defaults: Preferences = {
  character: 'gojo',
  theme: 'frost',
  size: 144,
  opacity: 100,
  motion: 50,
  comments: true,
  visible: true,
  sleeping: false,
  assistance: true,
  pauseMs: 2000,
  silent: false,
  includeWarnings: false,
  followErrors: true,
  errorMotion: 'walk',
  glideMs: 450,
  chatTheme: 'light',
  aiModel: 'qwen2.5-coder:3b'
}

export function dimensions({ character, size }: Preferences) {
  const { ratio } = characters[character]
  return {
    width: Math.round(size * Math.min(1, ratio)),
    height: Math.round(size * Math.min(1, 1 / ratio))
  }
}
