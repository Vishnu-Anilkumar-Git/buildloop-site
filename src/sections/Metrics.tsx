import { animate, useInView } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import { ANCHORS, backgroundClass } from '../components/Block'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { cx } from '../lib/cx'
import { canAnimateOnMount } from '../lib/motion'
import { items, type Section, type Stat } from '../lib/site'

function format(value: number, decimals: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function CountUp({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  // If animation is not reliable on this device, start at the final value.
  const [animateOnMount] = useState(canAnimateOnMount)
  const inView = useInView(ref, { once: true, margin: '-10% 0px' })
  // Start at the real value so a counter that is never observed (or is far
  // below the fold) can never show 0. It only counts up once it enters view.
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (!animateOnMount) {
      setDisplay(value)
      return
    }
    if (!inView) return
    const controls = animate(0, value, {
      duration: 1.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (next) => setDisplay(next),
    })
    return () => controls.stop()
  }, [animateOnMount, inView, value])

  return (
    <span ref={ref} className="tabular-nums">
      {format(display, decimals)}
      {suffix}
    </span>
  )
}

export function Metrics({ section }: { section: Section }) {
  const stats = items<Stat>(section)
  if (stats.length === 0) return null

  return (
    <section id={ANCHORS.metrics} className={cx('border-t border-line py-20', backgroundClass(section.background))}>
      <Container>
        {section.heading && (
          <Reveal>
            <h2 className="mb-10 text-center text-[24px] font-semibold tracking-tight sm:text-[28px]">
              {section.heading}
            </h2>
          </Reveal>
        )}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
          {stats.map((stat, i) => (
            <Reveal key={stat.id} delay={i * 0.08}>
              <div className="flex flex-col gap-2 md:items-center md:text-center">
                <dd className="order-1 text-[40px] font-semibold leading-none tracking-[-0.03em] sm:text-[48px]">
                  <CountUp value={stat.value} decimals={stat.decimals} suffix={stat.suffix} />
                </dd>
                <dt className="order-2 text-[14px] text-muted">{stat.label}</dt>
              </div>
            </Reveal>
          ))}
        </dl>
      </Container>
    </section>
  )
}
