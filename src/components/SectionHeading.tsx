import { cx } from '../lib/cx'
import { Reveal } from './Reveal'

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'center',
  className,
}: {
  eyebrow?: string
  title?: string
  description?: string
  align?: 'center' | 'left'
  className?: string
}) {
  // A block with no heading and no eyebrow renders no heading at all rather
  // than an empty <h2>.
  if (!title && !eyebrow) {
    return description ? (
      <Reveal className={cx('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
        <p className="text-pretty text-[16px] leading-relaxed text-muted sm:text-[17px]">{description}</p>
      </Reveal>
    ) : null
  }

  return (
    <Reveal className={cx('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      {eyebrow && <p className="mb-3 text-[13px] font-medium text-accent">{eyebrow}</p>}
      {title && (
        <h2 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[40px]">{title}</h2>
      )}
      {description && <p className="mt-4 text-pretty text-[16px] leading-relaxed text-muted sm:text-[17px]">{description}</p>}
    </Reveal>
  )
}
