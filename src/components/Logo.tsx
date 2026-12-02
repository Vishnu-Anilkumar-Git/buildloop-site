import { cx } from '../lib/cx'
import type { Image } from '../lib/site'

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'depth relative grid size-8 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-surface-2 to-raised',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="url(#logo-g)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff9a6b" />
            <stop offset="1" stopColor="#ffc46b" />
          </linearGradient>
        </defs>
        <path d="M6 16 12 6l6 10" />
        <circle cx="12" cy="18.5" r="1.2" fill="url(#logo-g)" stroke="none" />
      </svg>
    </span>
  )
}

export function Logo({
  name,
  image,
  className,
}: {
  name: string
  image: Image
  className?: string
}) {
  return (
    <a
      href="/"
      className={cx('inline-flex min-h-11 items-center gap-2.5 text-[15px] font-semibold tracking-tight text-fg', className)}
    >
      {image.url ? (
        <img
          src={image.url}
          alt={image.alt}
          className="size-8 shrink-0 rounded-[11px] object-cover"
          width={32}
          height={32}
          decoding="async"
        />
      ) : (
        <LogoMark />
      )}
      {name}
    </a>
  )
}
