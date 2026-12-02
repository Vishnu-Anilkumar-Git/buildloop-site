import { Banner, Card, EmptyNote, Pill } from '../components/ui'
import { useApi } from '../lib/hooks'

type AuditRow = {
  id: number
  actor_label: string
  action: string
  model_label: string
  object_id: string
  object_repr: string
  changes: Record<string, { from: unknown; to: unknown }>
  created_at: string
}

function summarise(changes: Record<string, { from: unknown; to: unknown }>): string {
  const keys = Object.keys(changes)
  if (keys.length === 0) return '—'
  return keys.slice(0, 4).join(', ') + (keys.length > 4 ? ` +${keys.length - 4} more` : '')
}

export function Audit() {
  const { data, error, loading } = useApi<AuditRow[]>('/api/v1/admin/audit/?limit=100')

  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Audit log</h1>
          <p>Who changed what, and when. Every content save is recorded, including deletes.</p>
        </div>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      <Card title="Latest 100 changes">
        {loading && <EmptyNote>Loading…</EmptyNote>}
        {data && data.length === 0 && <EmptyNote>Nothing recorded yet.</EmptyNote>}
        {data && data.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Record</th>
                <th>Fields</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td className="mono faint">{row.created_at.replace('T', ' ').slice(0, 19)}</td>
                  <td>{row.actor_label}</td>
                  <td>
                    <Pill tone={row.action === 'deleted' ? 'error' : undefined}>{row.action}</Pill>
                  </td>
                  <td>
                    <div>{row.object_repr || `#${row.object_id}`}</div>
                    <div className="faint mono">{row.model_label}</div>
                  </td>
                  <td className="faint">{summarise(row.changes ?? {})}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
