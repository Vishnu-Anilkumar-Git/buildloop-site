import { ResourcePage } from '../components/ResourcePage'
import { Banner, Card, EmptyNote, Pill } from '../components/ui'
import { useApi } from '../lib/hooks'
import { ITEM_CONFIGS } from '../lib/resources'

type ChatRow = {
  id: number
  session_id: string
  role: string
  message: string
  created_at: string
}

export function Leads({ maxUploadMb }: { maxUploadMb: number }) {
  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Leads</h1>
          <p>Every submission from the closing form. Move a lead through the pipeline, add private notes.</p>
        </div>
      </div>
      <ResourcePage config={{ ...ITEM_CONFIGS['leads'], maxUploadMb }} />
      <Card title="Where leads come from">
        <p className="muted" style={{ margin: 0 }}>
          The public form posts to <span className="mono">/api/v1/leads/</span>. Submissions are rate
          limited, honeypot checked and rejected from foreign origins. Fields marked “Required” on the Forms
          screen are enforced before a lead is created.
        </p>
      </Card>
    </>
  )
}

export function ChatLogs() {
  const { data, error, loading } = useApi<ChatRow[]>('/api/v1/admin/chat-logs/')
  return (
    <>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: 20 }}>Chat logs</h1>
          <p>Messages from the chat widget. There is no bot: the greeting is what visitors see.</p>
        </div>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      <Card title="Messages">
        {loading && <EmptyNote>Loading…</EmptyNote>}
        {data && data.length === 0 && <EmptyNote>No messages yet.</EmptyNote>}
        {data && data.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>When</th>
                <th>Session</th>
                <th>Role</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td className="mono faint">{row.created_at.replace('T', ' ').slice(0, 19)}</td>
                  <td className="mono">{row.session_id}</td>
                  <td>
                    <Pill>{row.role}</Pill>
                  </td>
                  <td>{row.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
