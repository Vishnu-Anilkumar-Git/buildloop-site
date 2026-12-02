import { useCallback, useEffect, useState } from 'react'

import { getToken, setToken } from './lib/api'
import { useApi } from './lib/hooks'
import { Audit } from './screens/Audit'
import { BrandTheme } from './screens/BrandTheme'
import { Dashboard } from './screens/Dashboard'
import { HomePage } from './screens/HomePage'
import { ChatLogs, Leads } from './screens/Inbox'
import { Login } from './screens/Login'
import { Floating, Forms, HeaderFooter, Seo } from './screens/Structure'

type RouteId =
  | 'dashboard'
  | 'home'
  | 'brand'
  | 'header-footer'
  | 'floating'
  | 'forms'
  | 'seo'
  | 'leads'
  | 'chat'
  | 'audit'

const ROUTES: { group: string; items: { id: RouteId; label: string }[] }[] = [
  {
    group: 'Content',
    items: [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'home', label: 'Home page' },
      { id: 'brand', label: 'Brand & theme' },
      { id: 'header-footer', label: 'Header & footer' },
      { id: 'floating', label: 'Floating buttons & chatbot' },
      { id: 'forms', label: 'Forms' },
      { id: 'seo', label: 'Page SEO' },
    ],
  },
  {
    group: 'Pipeline',
    items: [
      { id: 'leads', label: 'Leads' },
      { id: 'chat', label: 'Chat logs' },
    ],
  },
  { group: 'History', items: [{ id: 'audit', label: 'Audit log' }] },
]

function currentRoute(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const found = ROUTES.flatMap((group) => group.items).find((item) => item.id === raw)
  return found ? found.id : 'dashboard'
}

export function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()))
  const [route, setRoute] = useState<RouteId>(currentRoute)

  useEffect(() => {
    const onHash = () => setRoute(currentRoute())
    const onUnauthorized = () => setAuthed(false)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('admin:unauthorized', onUnauthorized)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('admin:unauthorized', onUnauthorized)
    }
  }, [])

  const go = useCallback((next: string) => {
    window.location.hash = `#/${next}`
    setRoute(next as RouteId)
  }, [])

  const schema = useApi<{ max_upload_mb: number }>(authed ? '/api/v1/admin/schema/' : null)
  const maxUploadMb = schema.data?.max_upload_mb ?? 2
  const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'http://127.0.0.1:5173'

  if (!authed) {
    return <Login onDone={() => setAuthed(true)} />
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          BuildLoop
          <small>Content admin</small>
        </div>
        {ROUTES.map((group) => (
          <div key={group.group}>
            <div className="navgroup">{group.group}</div>
            {group.items.map((item) => (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className="navlink"
                aria-current={route === item.id ? 'page' : undefined}
              >
                {item.label}
              </a>
            ))}
          </div>
        ))}
        <div style={{ marginTop: 'auto', padding: '14px 10px 0' }}>
          <a className="navlink" href={siteUrl} target="_blank" rel="noreferrer noopener">
            View live site ↗
          </a>
          <button
            type="button"
            className="navlink"
            onClick={() => {
              setToken(null)
              setAuthed(false)
            }}
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        {schema.error && <div className="banner error">{schema.error}</div>}
        {route === 'dashboard' && <Dashboard go={go} />}
        {route === 'home' && <HomePage maxUploadMb={maxUploadMb} siteUrl={siteUrl} />}
        {route === 'brand' && <BrandTheme maxUploadMb={maxUploadMb} />}
        {route === 'header-footer' && <HeaderFooter maxUploadMb={maxUploadMb} />}
        {route === 'floating' && <Floating maxUploadMb={maxUploadMb} />}
        {route === 'forms' && <Forms maxUploadMb={maxUploadMb} />}
        {route === 'seo' && <Seo maxUploadMb={maxUploadMb} />}
        {route === 'leads' && <Leads maxUploadMb={maxUploadMb} />}
        {route === 'chat' && <ChatLogs />}
        {route === 'audit' && <Audit />}
      </main>
    </div>
  )
}
