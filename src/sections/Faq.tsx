import { AnimatePresence, motion } from 'motion/react'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { RichText } from '../components/RichText'
import { SectionHeading } from '../components/SectionHeading'
import { cx } from '../lib/cx'
import { canAnimateOnMount } from '../lib/motion'
import { items, type FaqItem, type Section } from '../lib/site'

export function Faq({ section }: { section: Section }) {
  const faqs = items<FaqItem>(section)
  const [open, setOpen] = useState<number | null>(faqs[0]?.id ?? null)
  const animate = canAnimateOnMount()
  if (faqs.length === 0) return null

  return (
    <section id={ANCHORS.faq} className={cx('border-t border-line py-24 sm:py-32', backgroundClass(section.background))}>
      <Container className="max-w-[760px]">
        <SectionHeading eyebrow={section.eyebrow} title={section.heading} description={section.subheading} />
        <Reveal className="mt-12">
          <ul className="depth relative divide-y divide-line rounded-card bg-surface shadow-glow">
            {faqs.map((item) => {
              const isOpen = open === item.id
              const panelId = `faq-panel-${item.id}`
              const buttonId = `faq-button-${item.id}`
              return (
                <li key={item.id}>
                  <h3>
                    <button
                      type="button"
                      id={buttonId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpen(isOpen ? null : item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape' && isOpen) {
                          setOpen(null)
                          event.currentTarget.focus()
                        }
                      }}
                      className="flex min-h-14 w-full items-center justify-between gap-6 px-6 py-5 text-left transition-colors hover:bg-white/[0.02]"
                    >
                      <span className="text-[16px] font-medium">{item.question}</span>
                      <span
                        aria-hidden
                        className={cx(
                          'depth relative grid size-9 shrink-0 place-items-center rounded-[9px] text-muted transition-transform duration-300',
                          isOpen && 'rotate-45 text-fg',
                        )}
                      >
                        <Plus className="size-4" />
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="body"
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={animate ? { height: 0, opacity: 0 } : false}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-6 text-[15px] leading-relaxed text-muted">
                          <RichText text={item.answer} />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </Reveal>
      </Container>
    </section>
  )
}
