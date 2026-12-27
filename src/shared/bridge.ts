import type { Preferences } from './catalog'
import type { ChatMessage, EditorView, HintAction } from './assistance'

export interface Point { x: number; y: number }

// The window reports where it is on the trip. The renderer chooses the pose.
export interface Approach {
  phase: 'moving' | 'arrived'
  direction: 'left' | 'right'
}

export interface Layout {
  left: number
  top: number
  bubbleBelow: boolean
  bubbleGap: number
}

export interface ChatState {
  open: boolean
  expanded: boolean
  busy: boolean
  mode: 'ollama' | 'offline'
  messages: ChatMessage[]
}

export interface Snapshot {
  preferences: Preferences
  layout: Layout
  approach: Approach | null
  idle: boolean
  saveFailed: boolean
  editor: EditorView
  chat: ChatState
}

export type WindowRole = 'companion' | 'settings'
export type DragPhase = 'start' | 'move' | 'end' | 'cancel'

export interface PipBridge {
  read: () => Promise<Snapshot>
  subscribe: (receive: (snapshot: Snapshot) => void) => () => void
  change: (changes: Partial<Preferences>) => void
  sayHello: () => void
  onHello: (receive: () => void) => () => void
  onFixed: (receive: () => void) => () => void
  hint: (action: HintAction, id: string) => void
  ask: (prompt: string) => void
  toggleChat: (open?: boolean) => void
  toggleChatSize: (expanded?: boolean) => void
  clearChat: () => void
  hit: (overBody: boolean) => void
  drag: (phase: DragPhase, screenPoint: Point) => void
  menu: () => void
  closeSettings: () => void
  restoreDefaults: () => void
}
