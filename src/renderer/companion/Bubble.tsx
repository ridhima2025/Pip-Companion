import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ArrowUpRight, BookOpen, ChevronUp, Maximize2, MessageCircle, Minimize2, Moon, Send, Sparkles, Sun, Terminal, Trash2, X } from 'lucide-react'
import type { EditorView } from '../../shared/assistance'
import type { ChatState } from '../../shared/bridge'
import { describeHint } from './hintMessages'
import './bubble.css'

interface BubbleProps {
  message?: string
  editor?: EditorView
  chat?: ChatState
  chatTheme?: 'light' | 'dark'
  center?: number
  edge?: number
  below?: boolean
}

function renderInline(text: string) {
  const parts = text.split(/(`[^`\n]+`)/g)
  return parts.map((part, i) =>
    part.startsWith('`') && part.endsWith('`') && part.length > 2
      ? <code key={i} className="chat-inline-code">{part.slice(1, -1)}</code>
      : part
  )
}

function FormattedMessage({ text }: { text: string }) {
  const blocks = text.split(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g)
  return (
    <>
      {blocks.map((block, i) =>
        i % 2 === 1
          ? <pre key={i} className="chat-code"><code>{block.trim()}</code></pre>
          : block ? <span key={i}>{renderInline(block)}</span> : null
      )}
    </>
  )
}

export function Bubble({ message, editor, chat, chatTheme = 'light', center, edge, below }: BubbleProps) {
  const style = {
    '--center': center === undefined ? '50cqw' : center + 'px',
    '--available': edge === undefined ? '100vh' : below ? `calc(100vh - ${edge}px)` : edge + 'px',
    top: edge
  } as CSSProperties
  const [draft, setDraft] = useState('')
  const threadRef = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const hint = editor?.hint
  const terminal = editor?.terminal
  const details = hint ? describeHint(hint, editor.file) : null

  useEffect(() => {
    const thread = threadRef.current
    const latest = thread?.lastElementChild
    // A long explanation should open on its first step, not its last line.
    if (thread && latest instanceof HTMLElement) thread.scrollTop = latest.offsetTop
  }, [chat?.messages.length, chat?.messages.at(-1)?.text, chat?.busy, chat?.open, chat?.expanded])

  useEffect(() => {
    if (chat?.open) input.current?.focus()
  }, [chat?.open])

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text || chat?.busy) return
    setDraft('')
    window.pip.ask(text)
    input.current?.focus()
  }

  return (
    <div className="speech" data-below={below} role="status" style={style}>
      {chat?.open ? (
        <div className="chat-card painted" data-expanded={chat.expanded} data-chat-theme={chatTheme}>
          <div className="hint-head">
            <Sparkles size={13} className="chat-icon" />
            <span className="hint-meta">
              Pip · {chat.mode === 'ollama' ? 'Local AI' : 'Offline'}
            </span>
            <button type="button" className="hint-close painted"
              aria-label={chatTheme === 'dark' ? 'Switch to light chat' : 'Switch to dark chat'}
              onClick={() => window.pip.change({ chatTheme: chatTheme === 'dark' ? 'light' : 'dark' })}>
              {chatTheme === 'dark' ? <Sun size={12} /> : <Moon size={12} />}
            </button>
            <button type="button" className="hint-close painted"
              aria-label={chat.expanded ? 'Compact chat' : 'Expand chat'}
              onClick={() => window.pip.toggleChatSize()}>
              {chat.expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            </button>
            {chat.messages.length > 0 && (
              <button type="button" className="hint-close painted" aria-label="Clear chat" title="Clear chat and keep saved memories"
                onClick={() => window.pip.clearChat()}>
                <Trash2 size={12} />
              </button>
            )}
            <button type="button" className="hint-close painted" aria-label="Close chat"
              onClick={() => window.pip.toggleChat(false)}>
              <X size={13} />
            </button>
          </div>
          <div className="chat-thread painted" ref={threadRef}>
            {chat.messages.length === 0 ? (
              <p className="chat-empty">
                {terminal
                  ? 'Want to work through the last terminal error together?'
                  : hint
                    ? `Want a hand with line ${hint.line}?`
                    : editor?.file
                      ? `We can talk through ${editor.file.name} or anything else on your mind.`
                      : 'What’s on your mind? You can also tell me what to call you or what you’re learning.'}
              </p>
            ) : (
              chat.messages.map((m, i) => (
                <div key={i} className="chat-msg" data-role={m.role}>
                  {m.role === 'pip' ? <FormattedMessage text={m.text} /> : m.text}
                </div>
              ))
            )}
            {chat.busy && <div className="chat-msg" data-role="pip">Thinking…</div>}
          </div>
          <div className="chat-chips">
            {editor?.file && <>
              <button type="button" className="painted" disabled={chat.busy}
                onClick={() => window.pip.ask(hint ? `What’s wrong on line ${hint.line}?` : 'Can you check my code?')}>
                {hint ? 'Explain error' : 'Check code'}
              </button>
              {!terminal && <button type="button" className="painted" disabled={chat.busy}
                onClick={() => window.pip.ask('Is there a simpler way to write this code?')}>
                Alternatives
              </button>}
            </>}
            {terminal && (
              <button type="button" className="painted" disabled={chat.busy}
                onClick={() => window.pip.ask('Why did my terminal command fail and how do I fix it?')}>
                Fix terminal
              </button>
            )}
            <button type="button" className="painted" disabled={chat.busy}
              title="See what Pip remembers on this device"
              onClick={() => window.pip.ask('What do you remember about me?')}>
              Memory
            </button>
          </div>
          <form className="chat-form" onSubmit={submit}>
            <textarea
              ref={input}
              maxLength={1000}
              rows={1}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }}
              className="painted"
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder="Message Pip…"
              title="Enter to send, Shift+Enter for a new line"
              aria-label="Message Pip"
            />
            <button type="submit" className="painted" disabled={chat.busy || !draft.trim()} aria-label="Send">
              <Send size={13} />
            </button>
          </form>
        </div>
      ) : hint && details ? (
        <div className="hint-card painted" data-severity={hint.severity}>
          <div className="hint-head">
            <span className="hint-dot" aria-hidden="true" />
            <span className="hint-meta">{details.location}</span>
            <button type="button" className="hint-close painted" aria-label="Ignore hint"
              onClick={() => window.pip.hint('dismiss', hint.id)}>
              <X size={13} />
            </button>
          </div>
          <p className="hint-summary">{details.summary}</p>
          {editor.expanded && <p className="hint-explain">{details.explain}</p>}
          <div className="hint-actions">
            <button type="button" className="painted"
              onClick={() => window.pip.hint(editor.expanded ? 'collapse' : 'expand', hint.id)}>
              {editor.expanded ? <ChevronUp size={13} /> : <BookOpen size={13} />}
              {editor.expanded ? 'Less' : 'Explain'}
            </button>
            <button type="button" className="painted"
              onClick={() => window.pip.hint('navigate', hint.id)}>
              <ArrowUpRight size={13} />
              Go to line
            </button>
            <button type="button" className="painted"
              onClick={() => window.pip.toggleChat(true)}>
              <MessageCircle size={13} />
              Ask Pip
            </button>
            <button type="button" className="painted"
              onClick={() => window.pip.hint('dismiss', hint.id)}>
              Ignore
            </button>
          </div>
        </div>
      ) : terminal ? (
        <div className="hint-card painted" data-severity="error">
          <div className="hint-head">
            <Terminal size={13} className="chat-icon" />
            <span className="hint-meta">Terminal · exit {terminal.exitCode}</span>
            <button type="button" className="hint-close painted" aria-label="Dismiss terminal notice"
              onClick={() => window.pip.clearChat()}>
              <X size={13} />
            </button>
          </div>
          <p className="hint-summary">Your last command hit an error.</p>
          <div className="hint-actions">
            <button type="button" className="painted"
              onClick={() => window.pip.ask('Why did my terminal command fail and how do I fix it?')}>
              <Sparkles size={13} />
              Explain error
            </button>
            <button type="button" className="painted"
              onClick={() => window.pip.toggleChat(true)}>
              <MessageCircle size={13} />
              Ask Pip
            </button>
            <button type="button" className="painted"
              onClick={() => window.pip.clearChat()}>
              Ignore
            </button>
          </div>
        </div>
      ) : (
        message && <span key={message}>{message}</span>
      )}
    </div>
  )
}
