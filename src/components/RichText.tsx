import { Fragment, type ReactNode } from 'react'

import { safeHref } from '../lib/links'

// Renders the tiny markdown subset the admin accepts: **bold**, *italic*,
// `code` and [label](https://link). React escapes every string, so a payload
// containing "<script>" renders as literal text.

const TOKEN = /(\*\*[^*]+\*\*)|(\*[^*]+\*)|(`[^`]+`)|(\[[^\]\n]{1,120}\]\([^)\s]{1,500}\))/g
const LINK = /^\[([^\]]+)\]\(([^)]+)\)$/

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let index = 0

  for (const match of text.matchAll(TOKEN)) {
    const start = match.index ?? 0
    if (start > lastIndex) nodes.push(text.slice(lastIndex, start))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`

    const link = LINK.exec(token)
    if (link) {
      const href = safeHref(link[2])
      nodes.push(
        href ? (
          <a key={key} href={href} rel="noopener noreferrer nofollow" className="underline decoration-white/30 underline-offset-2">
            {link[1]}
          </a>
        ) : (
          <Fragment key={key}>{link[1]}</Fragment>
        ),
      )
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded-[4px] bg-white/[0.08] px-1 py-0.5 text-[0.92em]">
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    lastIndex = start + token.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

export function RichText({ text }: { text: string }) {
  const paragraphs = text.split(/\n{2,}/)
  return (
    <>
      {paragraphs.map((paragraph, paragraphIndex) => (
        <Fragment key={paragraphIndex}>
          {paragraphIndex > 0 && <br />}
          {paragraph.split('\n').map((line, lineIndex) => (
            <Fragment key={lineIndex}>
              {lineIndex > 0 && <br />}
              {inline(line, `${paragraphIndex}-${lineIndex}`)}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </>
  )
}
