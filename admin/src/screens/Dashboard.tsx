import { Banner, Button, Card, EmptyNote, Pill } from '../components/ui'
import { useApi } from '../lib/hooks'
import type { Health, Summary } from '../lib/types'

const SECTION_SCREENS: Record<string, string> = {
  hero: 'home',
  services: 'home',
  process: 'home',
  testimonials: 'home',
  pricing: 'home',
  clients: 'home',
  faq: 'home',
  showcase: 'home',
  metrics: 'home',
  cta: 'forms',
  footer: 'header-footer',
  images: 'home',
  brand: 'brand',
}

export function Dashboard({ go }: { go: (route: string) => void }) {
  const summary = useApi<Summary>('/api/v1/admin/summary/')
  const health = useApi<Health>('/api/v1/admin/health/')

  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Dashboard</h1>
          <p>What is live, what needs attention, and what arrived today.</p>
        </div>
      </div>

      {summary.error && <Banner tone="error">{summary.error}</Banner>}

      <div className="grid four">
        <Card title="Sections live">
          <strong style={{ fontSize: 26 }}>{summary.data?.sections.live ?? '—'}</strong>
          <div className="hint">of {summary.data?.sections.total ?? '—'} blocks</div>
        </Card>
        <Card title="New leads">
          <strong style={{ fontSize: 26 }}>{summary.data?.leads.new ?? '—'}</strong>
          <div className="hint">{summary.data?.leads.last_24h ?? 0} in the last 24h</div>
        </Card>
        <Card title="Testimonials live">
          <strong style={{ fontSize: 26 }}>{summary.data?.testimonials.published ?? '—'}</strong>
          <div className="hint">{summary.data?.testimonials.pending_permission ?? 0} awaiting permission</div>
        </Card>
        <Card title="Content health">
          <strong style={{ fontSize: 26 }}>{summary.data?.health.error ?? 0}</strong>
          <div className="hint">
            {summary.data?.health.warning ?? 0} warnings, {summary.data?.health.info ?? 0} notes
          </div>
        </Card>
      </div>

      <Card title="Content health" description="Checks run on every page load of this dashboard.">
        {health.loading && <EmptyNote>Checking…</EmptyNote>}
        {health.error && <Banner tone="error">{health.error}</Banner>}
        {health.data && health.data.issues.length === 0 && (
          <Banner tone="ok">Nothing to fix. Every enabled block has content.</Banner>
        )}
        <div className="stack">
          {health.data?.issues.map((issue, index) => (
            <div key={`${issue.code}-${index}`} className="row">
              <Pill tone={issue.severity}>{issue.severity}</Pill>
              <span style={{ flex: 1 }}>{issue.message}</span>
              <Button
                small
                variant="ghost"
                onClick={() => go(SECTION_SCREENS[issue.section ?? issue.screen ?? ''] ?? 'home')}
              >
                Open
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </>
  )
}
