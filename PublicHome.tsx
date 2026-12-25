import { ArrowDown, ArrowRight, Check, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { annualCents, plans } from './plans'

const currency = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' })

export default function PublicHome() {
  const [annual, setAnnual] = useState(false)
  return <main className="page-wrap public-home">
    <div className="public-container">
      <header className="public-header">
        <a className="public-brand" href="/" aria-label="StayProfit αρχική σελίδα">
          <span className="public-brand-mark">S</span>
          <span>StayProfit</span>
        </a>
        <nav className="public-nav" aria-label="Κύρια πλοήγηση">
          <a className="public-nav-link" href="/demo">Demo</a>
          <a className="public-nav-link" href="/login">Σύνδεση</a>
          <a className="public-nav-cta" href="/register">Δωρεάν δοκιμή <ArrowRight size={16} /></a>
        </nav>
      </header>

      <section className="public-hero">
        <div className="hero-copy">
          <span className="hero-eyebrow"><Sparkles size={15} /> ΟΙΚΟΝΟΜΙΚΗ ΕΙΚΟΝΑ ΓΙΑ ΚΑΤΑΛΥΜΑΤΑ</span>
          <h1>Κάθε κράτηση.<br /><span>Πιο καθαρή εικόνα.</span></h1>
          <p>Δες πώς συνδέονται οι κρατήσεις με την πληρότητα και το λειτουργικό αποτέλεσμα, σε ένα απλό και οργανωμένο μέρος.</p>
          <div className="hero-actions">
            <a className="hero-primary" href="#subscriptions">Δες τα πακέτα <ArrowDown size={16} /></a>
            <a className="hero-secondary" href="/demo">Εξερεύνησε το demo <ArrowRight size={16} /></a>
          </div>
          <div className="hero-note"><Check size={15} /> Ξεκίνα με δωρεάν δοκιμή 14 ημερών</div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="visual-card">
            <div className="visual-card-top"><span>Οικονομική εικόνα</span><span className="visual-status"><i /> Παράδειγμα</span></div>
            <div className="visual-bars"><i /><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="visual-card-bottom"><span>Κρατήσεις</span><span>Πληρότητα</span><span>Έσοδα</span></div>
          </div>
          <div className="visual-badge"><span><Check size={15} /></span><div><b>Όλα σε μια εικόνα</b><small>Λιγότερη αναζήτηση, περισσότερη σαφήνεια</small></div></div>
        </div>
      </section>

      <section className="subscription-section" id="subscriptions">
        <div className="subscription-heading">
          <div>
            <span className="section-eyebrow">ΤΙΜΟΛΟΓΗΣΗ</span>
            <h2>Το πακέτο που σου ταιριάζει</h2>
            <p>Δοκιμαστικές τιμές · Δεν πραγματοποιείται πραγματική χρέωση.</p>
          </div>
          <label className="billing-toggle">
            <input type="checkbox" checked={annual} onChange={event => setAnnual(event.target.checked)} />
            <span className="toggle-track" aria-hidden="true"><i /></span>
            <span>Ετήσια πληρωμή</span>
            <b>−20%</b>
          </label>
        </div>
        <div className="subscription-grid">
          {plans.map(plan => {
            const query = new URLSearchParams({ plan: plan.name, period: annual ? 'annual' : 'monthly' })
            const price = annual ? annualCents(plan.monthlyCents) : plan.monthlyCents
            return <article key={plan.name} className={`subscription-card${plan.name === 'Professional' ? ' recommended' : ''}`}>
              {plan.name === 'Professional' && <span className="recommended-badge"><Sparkles size={13} /> ΔΗΜΟΦΙΛΕΣ</span>}
              <div className="subscription-card-heading">
                <h3>{plan.name}</h3>
                <span className="plan-limit">{plan.limit === null ? 'Απεριόριστα' : `Έως ${plan.limit}`} {plan.limit === 1 ? 'κατάλυμα' : 'καταλύματα'}</span>
              </div>
              <div className="plan-price">
                <strong>{currency.format(price / 100)}</strong><span> / {annual ? 'έτος' : 'μήνα'}</span>
              </div>
              {annual && <span className="annual-note">Εξοικονόμησε 20% με ετήσια πληρωμή</span>}
              <p className="plan-features">{plan.features}</p>
              <a className="subscription-cta" href={`/register?${query.toString()}`}>
                Αγορά πακέτου <ArrowRight size={16} />
              </a>
            </article>
          })}
        </div>
        <p className="checkout-note">Η επιλογή σε μεταφέρει στην εγγραφή. Η αγορά ολοκληρώνεται στη συνέχεια μέσω Stripe Checkout.</p>
      </section>
      <footer className="public-footer"><span>StayProfit · Η οικονομική εικόνα της φιλοξενίας, πιο απλά.</span><a href="/login">Έχεις ήδη λογαριασμό; Σύνδεση</a></footer>
    </div>
  </main>
}
