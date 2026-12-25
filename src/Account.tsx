import { useEffect, useState } from 'react'
import { createClient, type User } from '@supabase/supabase-js'
import PrivateWorkspace from './PrivateWorkspace'
import Recovery from './Recovery'
import Admin from './Admin'
import { annualCents, plans } from './plans'
import PasswordStrength, { isStrongPassword } from './PasswordStrength'
import { authErrorMessage } from './authErrors'

const currency = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' })
const endpoint = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
const localAuth = endpoint?.startsWith('http://127.0.0.1:54321') || endpoint?.startsWith('http://localhost:54321')
const client = endpoint && key ? createClient(endpoint, key, {
  auth: { flowType: 'pkce', storageKey: 'stayprofit-private-auth', persistSession: true, autoRefreshToken: true },
}) : null
type Workspace = { id:string; name: string; trial_end: string }

export default function Account({ path }: { path: string }) {
  const [message, setMessage] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const [pendingEmail, setPendingEmail] = useState('')
  const [password, setPassword] = useState('')
  const registering = path === '/register'
  const loginPage = path === '/login'
  const privatePage = path === '/app' || path === '/auth/callback'
  const authPage = privatePage || loginPage
  const params = new URLSearchParams(location.search)
  const selectedPlan = plans.find(plan => plan.name === params.get('plan')) ?? plans[0]
  const selectedPeriod = params.get('period') === 'annual' ? 'annual' : 'monthly'

  useEffect(() => {
    if (!client || !authPage) return
    let active = true
    const subscription = client.auth.onAuthStateChange((_event, session) => {
      if (!session) { setUser(null); setWorkspace(null) }
      if (loginPage && session?.user.email_confirmed_at) location.replace('/app')
    }).data.subscription
    async function load() {
      if (path === '/auth/callback') {
        const hash = new URLSearchParams(location.hash.slice(1))
        const tokenHash = hash.get('token_hash')
        if (tokenHash && hash.get('type') === 'signup') {
          const verification = await client!.auth.verifyOtp({ token_hash: tokenHash, type: 'signup' })
          if (!active) return
          if (verification.error || !verification.data.session) {
            setMessage('Ο σύνδεσμος επιβεβαίωσης έληξε ή έχει ήδη χρησιμοποιηθεί. Ζήτησε νέο σύνδεσμο.')
            setReady(true)
            return
          }
          history.replaceState(null, '', '/app')
        }
      }
      const { data, error } = await client!.auth.getUser()
      if (!active) return
      if (loginPage) {
        if (!error && data.user?.email_confirmed_at) {
          location.replace('/app')
          return
        }
        setReady(true)
        return
      }
      if (error || !data.user?.email_confirmed_at) {
        setMessage('Χρειάζεται σύνδεση με επιβεβαιωμένο email.')
        setReady(true)
        return
      }
      const result = await client!.from('workspaces').select('id,name,trial_end').order('id').limit(1).maybeSingle()
      if (!active) return
      if (result.error) setMessage('Δεν ήταν δυνατή η ανάγνωση της επιχείρησης.')
      else { setUser(data.user); setWorkspace(result.data) }
      setReady(true)
    }
    void load().catch(() => { if (active) { setReady(true); setMessage('Η υπηρεσία δεν απαντά.') } })
    return () => { active = false; subscription.unsubscribe() }
  }, [authPage, loginPage, path])

  async function resendConfirmation() {
    if (!client || !pendingEmail || busy) return
    setBusy(true)
    setMessage('')
    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: { emailRedirectTo: location.origin + '/auth/callback' },
      })
      if (error) throw error
      setMessage('Αν ο λογαριασμός χρειάζεται επιβεβαίωση, θα σταλεί νέο email.')
    } catch (error) {
      setMessage(authErrorMessage(error, true))
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!client) return
    const result = await client.auth.signOut({ scope: 'global' })
    if (result.error) { setMessage('Η αποσύνδεση απέτυχε.'); return }
    location.assign('/login')
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || busy) return
    const fields = new FormData(event.currentTarget)
    const value = (name: string) => String(fields.get(name) ?? '')
    setBusy(true); setMessage('')
    try {
      if (privatePage && user) {
        const result = await client.from('workspaces').insert({ owner_id: user.id, name: value('business').trim() }).select('id,name,trial_end').single()
        if (result.error) throw result.error
        setWorkspace(result.data)
      } else if (registering) {
        if (value('password') !== value('confirm')) { setMessage('Οι κωδικοί δεν συμφωνούν.'); return }
        if (!isStrongPassword(value('password'))) { setMessage('Ο κωδικός πρέπει να καλύπτει όλες τις απαιτήσεις ισχύος.'); return }
        const { data, error } = await client.auth.signUp({ email: value('email'), password: value('password'), options: {
          emailRedirectTo: location.origin + '/auth/callback', data: { name: value('name'), preferred_plan: selectedPlan.name, preferred_period: selectedPeriod },
        } })
        if (error) throw error
        if (data.session) location.assign('/app')
        else {
          setPendingEmail(value('email').trim())
          setMessage(localAuth
            ? 'Αν μπορεί να δημιουργηθεί νέος λογαριασμός, το email θα εμφανιστεί στο τοπικό inbox.'
            : 'Αν μπορεί να δημιουργηθεί νέος λογαριασμός, θα σταλεί σύνδεσμος επιβεβαίωσης. Έλεγξε και τα ανεπιθύμητα. Αν έχεις ήδη λογαριασμό, συνδέσου ή κάνε επαναφορά κωδικού.')
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email: value('email'), password: value('password') })
        if (error) throw error
        location.assign('/app')
      }
    } catch (error) { setMessage(authErrorMessage(error, registering)) }
    finally { setBusy(false) }
  }
  if (workspace && user && client) return <main className="private-app-page">
    <header className="private-app-header">
      <a className="private-app-brand" href="/"><span>S</span>StayProfit</a>
      <div className="private-app-user"><span>{user.email}</span><button className="secondary-button" onClick={() => void signOut()}>Αποσύνδεση</button></div>
    </header>
    <PrivateWorkspace key={workspace.id} client={client} id={workspace.id} name={workspace.name} trial={workspace.trial_end}
      initialPlan={plans.find(plan => plan.name === user.user_metadata?.preferred_plan)?.name ?? 'Starter'}
      initialPeriod={user.user_metadata?.preferred_period === 'annual' ? 'annual' : 'monthly'}/>
    <p role="status">{message}</p>
  </main>
  return <main className="page-wrap account-page"><a className="account-back-link" href="/">← StayProfit</a><section className="modal account-card mx-auto mt-8">
    <span className="section-eyebrow">{registering ? 'ΚΑΛΩΣ ΗΡΘΕΣ ΣΤΟ STAYPROFIT' : 'STAYPROFIT'}</span>
    <h1>{privatePage ? 'Η επιχείρησή μου' : registering ? 'Δημιούργησε τον λογαριασμό σου' : 'Σύνδεση'}</h1>
    {privatePage && path === '/auth/callback' && ready && user && !workspace && <p className="account-success" role="status">Το email επιβεβαιώθηκε. Συμπλήρωσε τα στοιχεία της επιχείρησής σου για να συνεχίσεις.</p>}
    {registering && <div className="account-plan-choice">
      <span>Επιλεγμένο πακέτο</span>
      <strong>{selectedPlan.name} · {currency.format((selectedPeriod === 'annual' ? annualCents(selectedPlan.monthlyCents) : selectedPlan.monthlyCents) / 100)} / {selectedPeriod === 'annual' ? 'έτος' : 'μήνα'}</strong>
      <small>Η πληρωμή ολοκληρώνεται μετά την εγγραφή μέσω Stripe Checkout.</small>
    </div>}
    {!client ? <p role="status">Δεν έχει ρυθμιστεί η υπηρεσία λογαριασμών Supabase. Δεν δημιουργήθηκε συνεδρία.</p>
      : path==='/admin' ? <Admin client={client}/>
      : ['/forgot-password','/reset-password'].includes(path) ? <Recovery client={client} reset={path==='/reset-password'}/>
      : authPage && !ready ? <p>Έλεγχος συνεδρίας…</p>
      : privatePage && !user ? <a href="/login">Σύνδεση</a>
      : workspace && user ? <PrivateWorkspace key={workspace.id} client={client} id={workspace.id} name={workspace.name} trial={workspace.trial_end}
        initialPlan={plans.find(plan => plan.name === user.user_metadata?.preferred_plan)?.name ?? 'Starter'}
        initialPeriod={user.user_metadata?.preferred_period === 'annual' ? 'annual' : 'monthly'}/>
      : <form className="account-form" onSubmit={submit}>{privatePage ? <label>Επωνυμία επιχείρησης<input name="business" required maxLength={150}/></label>
        : <>{registering && <label>Όνομα<input name="name" required/></label>}
          <label>Email<input name="email" type="email" autoComplete="username" required/></label>
          {registering && <small className="account-hint">Θα επιβεβαιώσεις ότι έχεις πρόσβαση στο email από τον σύνδεσμο που θα λάβεις.</small>}
          <label>Κωδικός<input name="password" type={visible ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 12 : 1} value={password} onChange={event => setPassword(event.target.value)} required/></label>
          {registering && <PasswordStrength value={password}/>}
          {registering && <label>Επιβεβαίωση κωδικού<input name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" minLength={12} required/></label>}
          <button type="button" className="secondary-button password-toggle" onClick={() => setVisible(!visible)}>{visible ? 'Απόκρυψη' : 'Εμφάνιση'} κωδικού</button></>}
        <button className="primary-button account-submit" disabled={busy}>{busy ? 'Παρακαλώ περίμενε…' : privatePage ? 'Δημιουργία επιχείρησης' : registering ? 'Δημιουργία λογαριασμού' : 'Σύνδεση'}</button>
      </form>}
    {registering && pendingEmail && <button type="button" className="secondary-button account-resend" disabled={busy} onClick={() => void resendConfirmation()}>
      {busy ? 'Αποστολή…' : 'Αποστολή ξανά email επιβεβαίωσης'}
    </button>}
    {registering && pendingEmail && localAuth && <a className="local-inbox-link" href="http://127.0.0.1:54324/" target="_blank" rel="noreferrer">Άνοιγμα τοπικού inbox (Mailpit)</a>}
    {registering && pendingEmail && <p className="account-existing">Έχεις ήδη λογαριασμό; <a href="/login">Σύνδεση</a> · <a href="/forgot-password">Επαναφορά κωδικού</a></p>}
    <p role="status">{message}</p>
    {path==='/login'&&<a href="/forgot-password">Ξέχασα τον κωδικό μου</a>}
    {user && <button onClick={() => void signOut()}>Αποσύνδεση από όλες τις συσκευές</button>}
  </section></main>
}
