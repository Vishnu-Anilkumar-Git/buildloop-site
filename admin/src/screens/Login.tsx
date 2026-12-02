import { useState, type FormEvent } from 'react'

import { login } from '../lib/api'
import { Banner, Button, Card, TextField } from '../components/ui'

export function Login({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
      onDone()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form onSubmit={submit} className="stack">
        <h1 style={{ fontSize: 20 }}>BuildLoop content admin</h1>
        <p className="muted" style={{ marginTop: 0 }}>
          Staff sign-in. Sessions end when the tab closes.
        </p>
        <Card>
          <div className="stack">
            <TextField label="Username" value={username} onChange={setUsername} maxLength={150} />
            <TextField
              label="Password"
              value={password}
              onChange={setPassword}
              type="password"
              maxLength={128}
            />
            {error && <Banner tone="error">{error}</Banner>}
            <Button variant="primary" type="submit" disabled={busy || !username || !password}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  )
}
