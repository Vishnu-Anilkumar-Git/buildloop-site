import { Component, type ErrorInfo, type ReactNode } from 'react'

import { cx } from '../lib/cx'
import type { Section } from '../lib/site'
import { Container } from './Container'

// Section backdrops. "dark" is the template default and adds nothing, so the
// original markup is untouched unless the editor picks another variant.
export function backgroundClass(background: Section['background']): string {
  switch (background) {
    case 'tint':
      return 'block-bg-tint'
    case 'raised':
      return 'block-bg-raised'
    case 'brand':
      return 'block-bg-brand'
    default:
      return ''
  }
}

export const ANCHORS: Record<string, string> = {
  hero: 'top',
  clients: 'clients',
  services: 'features',
  work: 'work',
  process: 'process',
  security: 'security',
  showcase: 'showcase',
  metrics: 'metrics',
  testimonials: 'testimonials',
  pricing: 'pricing',
  faq: 'faq',
  cta: 'cta',
}

// A block that throws should not blank the page. It is replaced by a quiet
// placeholder with the block's own label, and the rest keeps rendering.
export class BlockBoundary extends Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Block "${this.props.label}" failed to render`, error, info.componentStack)
  }

  render() {
    if (this.state.failed) {
      return (
        <section className="border-t border-line py-16">
          <Container>
            <p className="text-center text-[14px] text-faint">
              This block could not be displayed. The rest of the page is unaffected.
            </p>
          </Container>
        </section>
      )
    }
    return this.props.children
  }
}

export function BlockSkeleton({ tall }: { tall?: boolean }) {
  return (
    <section className={cx('border-t border-line', tall ? 'py-32' : 'py-20')} aria-hidden>
      <Container>
        <div className="mx-auto max-w-2xl animate-pulse">
          <div className="mx-auto h-3 w-24 rounded-[4px] bg-white/[0.06]" />
          <div className="mx-auto mt-4 h-8 w-2/3 rounded-[8px] bg-white/[0.07]" />
          <div className="mx-auto mt-3 h-3 w-1/2 rounded-[4px] bg-white/[0.05]" />
        </div>
      </Container>
    </section>
  )
}
