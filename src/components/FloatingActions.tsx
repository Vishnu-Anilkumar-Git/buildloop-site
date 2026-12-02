import { MessageCircle, Send, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { cx } from '../lib/cx'
import { whatsappHref } from '../lib/links'
import type { SiteInfo } from '../lib/site'

// Both floating surfaces are opt-in from the admin. When disabled they render
// nothing at all, which is why the template looks unchanged by default.
// UI-only strings: the accessible labels on the buttons below.
export function FloatingActions({ site }: { site: SiteInfo }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<{ role: 'visitor' | 'reply'; text: string }[]>([])
  const [sending, setSending] = useState(false)
  const [nearForm, setNearForm] = useState(false)

  const wa = site.whatsapp.enabled ? whatsappHref(site.whatsapp.number, site.whatsapp.message) : undefined
  const chatEnabled = site.chat.enabled
  const enabled = Boolean(wa || chatEnabled)

  // Never sit on top of the closing form or the footer. If IntersectionObserver
  // is unavailable the buttons simply stay visible.
  useEffect(() => {
    if (!enabled || !('IntersectionObserver' in window)) return
    const targets = [document.getElementById('cta'), document.querySelector('footer')].filter(
      (node): node is HTMLElement => Boolean(node),
    )
    if (targets.length === 0) return
    const visible = new Set<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target)
          else visible.delete(entry.target)
        }
        setNearForm(visible.size > 0)
      },
      { rootMargin: '0px 0px -20% 0px', threshold: 0 },
    )
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [enabled])

  if (!enabled) return null

  async function send(event: FormEvent) {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    setMessages((current) => [...current, { role: 'visitor', text }])
    setMessage('')
    setSending(true)
    try {
      const response = await fetch('/api/v1/chat/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, session_id: `web-${Date.now().toString(36)}` }),
      })
      const body = (await response.json().catch(() => ({}))) as { reply?: string }
      setMessages((current) => [...current, { role: 'reply', text: body.reply || site.chat.greeting }])
    } catch {
      setMessages((current) => [...current, { role: 'reply', text: site.chat.greeting }])
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className={cx(
        'fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 transition-[opacity,transform] duration-200',
        nearForm && !open && 'pointer-events-none translate-y-4 opacity-0',
      )}
      aria-hidden={nearForm && !open}
    >
      {open && chatEnabled && (
        <div className="depth relative w-[320px] max-w-[calc(100vw-40px)] overflow-hidden rounded-card bg-surface shadow-glow">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-[14px] font-medium">{site.chat.title}</span>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="grid size-11 place-items-center rounded-[8px] text-muted hover:bg-white/[0.06] hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex max-h-[320px] flex-col gap-2 overflow-y-auto p-4" role="log" aria-live="polite">
            {site.chat.greeting && (
              <p className="rounded-[12px] bg-white/[0.04] px-3 py-2 text-[13px] text-muted">{site.chat.greeting}</p>
            )}
            {messages.map((entry, index) => (
              <p
                key={index}
                className={
                  entry.role === 'visitor'
                    ? 'ml-auto rounded-[12px] bg-accent/15 px-3 py-2 text-[13px] text-fg'
                    : 'rounded-[12px] bg-white/[0.04] px-3 py-2 text-[13px] text-muted'
                }
              >
                {entry.text}
              </p>
            ))}
            {site.chat.questions.length > 0 && messages.length === 0 && (
              <div className="flex flex-wrap gap-1.5">
                {site.chat.questions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => setMessage(question)}
                    className="min-h-9 rounded-[8px] border border-line px-2.5 text-[12px] text-muted hover:text-fg"
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
          </div>
          <form onSubmit={send} className="flex items-center gap-2 border-t border-line p-3">
            <label className="sr-only" htmlFor="chat-message">
              Message
            </label>
            <input
              id="chat-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={site.chat.title}
              className="h-11 min-w-0 flex-1 rounded-control bg-bg/60 px-3 text-[13px] text-fg placeholder:text-faint"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={sending}
              className="grid size-11 place-items-center rounded-control bg-fg text-bg disabled:opacity-50"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}

      <div className="flex items-center gap-2">
        {chatEnabled && !open && (
          <button
            type="button"
            aria-label="Open chat"
            onClick={() => setOpen(true)}
            className="depth relative grid size-12 place-items-center rounded-full bg-surface text-fg shadow-glow"
          >
            <MessageCircle className="size-5" />
          </button>
        )}
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            className="depth relative grid size-12 place-items-center rounded-full bg-accent text-bg shadow-glow"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.8 14.09c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.02.24-3.44-.72-2.92-1.15-4.75-4.17-4.9-4.36-.14-.19-1.15-1.53-1.15-2.92s.72-2.07.98-2.35c.26-.29.56-.36.75-.36h.54c.17 0 .41-.07.63.48.24.58.8 2 .87 2.15.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.58.17.29.75 1.24 1.61 2.01 1.11.99 2.05 1.3 2.34 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.63-.14.24.1 1.55.73 1.81.87.26.14.44.22.5.34.06.13.06.75-.18 1.42z" />
            </svg>
          </a>
        )}
      </div>
    </div>
  )
}
