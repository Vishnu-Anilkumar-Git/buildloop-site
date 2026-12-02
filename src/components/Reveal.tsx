import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'

import { canAnimateOnMount } from '../lib/motion'

// Fade-and-rise on scroll. Wrap any block; stagger siblings with `delay`.
// When animation cannot run (reduced motion, missing IntersectionObserver, a
// hidden tab) the content is rendered visible instead of waiting at opacity 0.
export function RevealLi({
  children,
  delay = 0,
  className,
  y = 18,
}: {
  children: ReactNode
  delay?: number
  className?: string
  y?: number
}) {
  const [animate] = useState(canAnimateOnMount)
  if (!animate) return <li className={className}>{children}</li>
  return (
    <motion.li
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.li>
  )
}

export function Reveal({
  children,
  delay = 0,
  className,
  y = 18,
  once = true,
}: {
  children: ReactNode
  delay?: number
  className?: string
  y?: number
  once?: boolean
}) {
  const [animate] = useState(canAnimateOnMount)

  if (!animate) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
