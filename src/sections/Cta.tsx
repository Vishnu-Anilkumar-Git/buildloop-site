import { ArrowRight, Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Aurora } from '../components/Aurora'
import { ANCHORS, backgroundClass } from '../components/Block'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { cx } from '../lib/cx'
import { items, micro, type FormField, type Section, type SiteInfo } from '../lib/site'

type State = 'idle' | 'sending' | 'done' | 'error'

export function Cta({ section, site }: { section: Section; site: SiteInfo }) {
  const fields = items<FormField>(section)
  const [values, setValues] = useState<Record<string, string>>({})
  const [state, setState] = useState<State>('idle')
  const [message, setMessage] = useState('')

  const submitLabel = section.cta?.label || site.form.submit_label
  const sendingLabel = micro(section, 'sending_label', submitLabel)
  const successMessage = micro(section, 'success_message', site.form.success_message)
  const fallbackError = micro(section, 'error_message', site.form.error_message)
  const disclaimer = micro(section, 'disclaimer')
  const inputLabel = micro(section, 'input_label')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setState('sending')
    setMessage('')

    const payload: Record<string, string> = { website: '' }
    for (const field of fields) {
      payload[field.maps_to || field.key] = values[field.key] ?? ''
    }

    try {
      const response = await fetch('/api/v1/leads/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string }
      if (!response.ok) throw new Error(body.error ?? fallbackError)
      setState('done')
      setMessage(body.message ?? successMessage)
    } catch (error) {
      setState('error')
      setMessage(error instanceof Error ? error.message : fallbackError)
    }
  }

  const stacked = fields.length > 1

  return (
    <section id={ANCHORS.cta} className={cx('scroll-mt-24 py-12', backgroundClass(section.background))}>
      <Container>
        <Reveal>
          <div className="depth relative overflow-hidden rounded-[32px] bg-surface px-6 py-20 text-center shadow-glow sm:px-12 sm:py-28">
            <Aurora intensity={0.8} />
            <div aria-hidden className="grid-lines absolute inset-0" />
            <div aria-hidden className="noise pointer-events-none absolute inset-0" />
            <div className="relative mx-auto max-w-xl">
              {section.eyebrow && <p className="mb-3 text-[13px] font-medium text-accent">{section.eyebrow}</p>}
              {section.heading && (
                <h2 className="text-balance text-[36px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">
                  {section.heading}
                </h2>
              )}
              {section.subheading && <p className="mt-4 text-[16px] text-muted sm:text-[18px]">{section.subheading}</p>}

              {state === 'done' ? (
                <p className="depth relative mx-auto mt-8 inline-flex h-13 items-center gap-2 rounded-control-lg bg-accent-2/10 px-5 text-[15px] text-accent-2 [--depth-edge:rgb(255_181_71/0.35)]">
                  <Check className="size-4" />
                  {message}
                </p>
              ) : fields.length === 0 ? null : (
                <form
                  onSubmit={submit}
                  className={cx('mx-auto mt-8 flex max-w-md gap-2', stacked ? 'flex-col' : 'flex-col sm:flex-row')}
                >
                  {fields.map((field) => {
                    const shared = 'depth relative h-13 min-w-0 flex-1 rounded-control-lg bg-bg/60 px-5 text-[15px] text-fg placeholder:text-faint backdrop-blur focus:outline-none focus:[--depth-edge:rgb(255_122_69/0.7)]'
                    if (field.input_type === 'textarea') {
                      return (
                        <label key={field.id} className="text-left">
                          <span className="sr-only">{field.label}</span>
                          <textarea
                            required={field.required}
                            value={values[field.key] ?? ''}
                            onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                            placeholder={field.placeholder}
                            rows={4}
                            className={cx(shared, 'h-auto min-h-13 py-3')}
                          />
                        </label>
                      )
                    }
                    return (
                      <label key={field.id} className={field.id === fields[0].id && !stacked ? 'min-w-0 flex-1' : 'text-left'}>
                        <span className="sr-only">{field.label || inputLabel}</span>
                        <input
                          type={field.input_type}
                          required={field.required}
                          value={values[field.key] ?? ''}
                          onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                          placeholder={field.placeholder}
                          autoComplete={field.input_type === 'email' ? 'email' : field.input_type === 'tel' ? 'tel' : 'on'}
                          className={cx(shared, stacked && 'w-full')}
                        />
                      </label>
                    )
                  })}
                  <Button size="lg" type="submit" disabled={state === 'sending'}>
                    {state === 'sending' ? sendingLabel : submitLabel}
                    <ArrowRight />
                  </Button>
                </form>
              )}
              {disclaimer && <p className="mt-3 text-[13px] text-muted">{disclaimer}</p>}
              {state === 'error' && <p className="mt-3 text-[13px] text-accent-3">{message}</p>}
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
