import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './globals.css'
import { downloadGuest, readGuest, saveGuest } from './guest'
import { current, example } from './model'
import type { Store } from './schema'
import Workspace from './workspace'

export type StorageAdapter = ReturnType<typeof import('./cloud').accountStorage>
const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const enabled = Boolean(url && key)
const local: StorageAdapter = {
  read: async () => {
    const today = current()
    return (await readGuest()) ?? { version: 0, today, data: example(today) }
  },
  save: saveGuest,
  download: downloadGuest,
}
type Ready = { user: string | null; store: Store; storage: StorageAdapter }

function SignIn({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState(''),
    [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { client } = await import('./cloud')
      const result = await client.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin + '/' },
      })
      if (result.error) throw result.error
      setSent(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send the link. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="sign-title" onCancel={close}>
      <div className="dialog-content">
        <div className="section-heading">
          <h2 id="sign-title">Personal workspace</h2>
          <button aria-label="Close" className="icon-btn" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {sent ? (
          <div className="stack">
            <p>Check {email} for your sign-in link. Guest changes stay in this browser.</p>
            <button className="btn" onClick={close}>
              Continue as guest
            </button>
          </div>
        ) : (
          <form className="stack" onSubmit={submit}>
            <p>
              Use an email link to access a separate workspace across devices. Your guest projects stay
              in this browser.
            </p>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            {error && (
              <div role="alert" className="error">
                {error}
              </div>
            )}
            <button className="btn primary" disabled={busy}>
              {busy ? 'Sending…' : 'Email me a sign-in link'}
            </button>
          </form>
        )}
      </div>
    </dialog>
  )
}
function App() {
  const [ready, setReady] = useState<Ready | null>(null)
  const [error, setError] = useState('')
  const [signin, setSignin] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true,
      step = 0,
      unsubscribe = () => {}
    let previous: string | null | undefined
    function fail(e: unknown) {
      if (active) setError(e instanceof Error ? e.message : 'Unable to open this workspace.')
    }
    async function change(user: string | null, storage: StorageAdapter) {
      if (!active || user === previous) return
      const ticket = ++step
      previous = user
      setReady(null)
      setSignin(false)
      setError('')
      try {
        const store = await storage.read()
        if (active && ticket === step) setReady({ user, storage, store })
      } catch (e) {
        if (ticket === step) fail(e)
      }
    }
    if (!enabled) void change(null, local)
    else
      import('./cloud')
        .then(({ client, accountStorage }) => {
          if (!active) return
          const { data } = client.auth.onAuthStateChange((_, session) => {
            const user = session?.user.id ?? null
            // Wait for Supabase to release its authentication lock before loading data.
            setTimeout(() => {
              void change(user, user ? accountStorage(user) : local)
            }, 0)
          })
          unsubscribe = () => data.subscription.unsubscribe()
        })
        .catch(fail)
    return () => {
      active = false
      unsubscribe()
    }
  }, [attempt])
  async function signOut() {
    try {
      const { client } = await import('./cloud')
      const result = await client.auth.signOut({ scope: 'local' })
      if (result.error) throw result.error
    } catch {
      setError('Sign-out did not complete. Please reconnect and try again.')
    }
  }
  if (error)
    return (
      <main className="signin">
        <h1>ProPulse</h1>
        <p className="error" role="alert">
          {error}
        </p>
        <button
          className="btn"
          onClick={() => {
            setError('')
            retry((n) => n + 1)
          }}
        >
          Try again
        </button>
        {enabled && (
          <button className="btn" onClick={signOut}>
            Sign out
          </button>
        )}
      </main>
    )
  if (!ready)
    return (
      <main className="signin" role="status">
        Opening ProPulse…
      </main>
    )
  const action = enabled ? (ready.user ? signOut : () => setSignin(true)) : undefined
  return (
    <>
      <Workspace
        key={ready.user || 'guest'}
        initial={ready.store}
        storage={ready.storage}
        guest={!ready.user}
        accountAction={action}
      />
      {signin && <SignIn close={() => setSignin(false)} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
