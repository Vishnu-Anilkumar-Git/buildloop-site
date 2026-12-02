// Mirrors backend/content/validators.py so the admin can show ratios while
// typing. The server is still the authority: it rejects unreadable pairs.

const HEX = /^#[0-9a-fA-F]{6}$/

export const PAGE_BACKGROUND = '#0b0908'
export const MIN_RATIO = 4.5

function channel(value: number): number {
  const srgb = value / 255
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const value = hex.replace('#', '')
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(background: string, foreground: string): number {
  const a = luminance(background)
  const b = luminance(foreground)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100
}

export function problemsFor(primary: string, accent: string): string[] {
  const problems: string[] = []
  for (const [label, colour] of [
    ['Primary', primary],
    ['Accent', accent],
  ] as const) {
    if (!HEX.test(colour)) {
      problems.push(`${label} colour must be a six-digit hex value such as #ff7a45.`)
      continue
    }
    const ratio = contrastRatio(PAGE_BACKGROUND, colour)
    if (ratio < MIN_RATIO) {
      problems.push(
        `${label} ${colour} only reaches ${ratio}:1 against ${PAGE_BACKGROUND}; WCAG AA needs ${MIN_RATIO}:1.`,
      )
    }
  }
  if (primary.toLowerCase() === accent.toLowerCase()) problems.push('Primary and accent must differ.')
  return problems
}
