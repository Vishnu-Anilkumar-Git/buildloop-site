// Client-side mirror of backend/content/validators.py:validate_link.
// The server is authoritative; this only stops a bad value from being
// rendered as a live href if it ever reaches the browser.

const SUSPICIOUS = /^\s*(javascript|data|vbscript|file|blob)\s*:/i
const ANCHOR = /^#[A-Za-z0-9_-]{1,64}$/
const ROOT_PATH = /^\/[A-Za-z0-9._~\-/]*(#[A-Za-z0-9_-]{1,64})?$/

export function safeHref(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  const value = url.trim()
  if (!value || /[\u0000-\u001f\u007f]/.test(value) || /\s/.test(value)) return undefined
  if (SUSPICIOUS.test(value)) return undefined
  if (ANCHOR.test(value)) return value
  if (value.startsWith('/') && !value.startsWith('//')) return ROOT_PATH.test(value) ? value : undefined
  try {
    const parsed = new URL(value)
    if (!['https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return undefined
    if (parsed.protocol === 'https:' && !parsed.hostname) return undefined
    return value
  } catch {
    return undefined
  }
}

export function whatsappHref(number: string, message: string): string | undefined {
  const digits = number.replace(/[^0-9]/g, '')
  if (digits.length < 7) return undefined
  const text = message ? `?text=${encodeURIComponent(message)}` : ''
  return `https://wa.me/${digits}${text}`
}
