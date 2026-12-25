import { useEffect, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Bell, CalendarDays, Check, ChevronDown, CircleDollarSign, ClipboardList, Home, Landmark, LayoutDashboard, Menu, Pencil, Plus, Receipt, Settings, Trash2, TrendingUp, UserRound, X } from 'lucide-react'
import { buildChartData, calculateMetrics, hasOverlap, propertyPerformance } from './calculations'
import { demoBookings, properties as seedProperties } from './data'
import Operations from './Operations'
import {loadBlocks,conflicts} from './blocks'
import { nights } from './ledger'
import PropertiesPage from './PropertiesPage'
import { propertyRepository } from './propertyRepository'
import type { Booking, BookingStatus, Property } from './types'

const euro = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const navItems = [
  ['Επισκόπηση', LayoutDashboard], ['Καταλύματα', Home], ['Κρατήσεις', ClipboardList], ['Ημερολόγιο', CalendarDays],
  ['Έσοδα & Έξοδα', CircleDollarSign], ['Αναφορές', TrendingUp], ['Ανάλυση', TrendingUp], ['Επισκέπτες', UserRound], ['Εργασίες', ClipboardList], ['Ειδοποιήσεις', Bell], ['Βοήθεια', Home], ['Συνδρομή', Landmark], ['Ρυθμίσεις', Settings],
] as const

const initialForm = { guest: '', propertyId: seedProperties[0].id, room: 'Villa', checkIn: '2026-12-28', checkOut: '2027-01-02', rate: '150', commission: '0', cleaning: '0', paid:'0', discount:'0', amount: '650', status: 'confirmed' as BookingStatus }

function App() {
  const [bookings, setBookings] = useState<Booking[]>(() => { const saved = localStorage.getItem('stayprofit-bookings'); return saved ? JSON.parse(saved) : demoBookings })
  const [propertyList, setPropertyList] = useState<Property[]>(() => propertyRepository.getAll())
  const [menu,setMenu] = useState(false)
  const [active, setActive] = useState('Επισκόπηση')
  const [modal, setModal] = useState<'create' | Booking | null>(null)
  const [form, setForm] = useState(initialForm)
  const [notice, setNotice] = useState('')
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)

  useEffect(() => localStorage.setItem('stayprofit-bookings', JSON.stringify(bookings)), [bookings])
  useEffect(() => propertyRepository.saveAll(propertyList), [propertyList])
  const metrics = useMemo(() => calculateMetrics(bookings, propertyList), [bookings, propertyList])
  const chartData = useMemo(() => buildChartData(bookings), [bookings])
  const performers = useMemo(() => propertyPerformance(bookings, propertyList), [bookings, propertyList])

  const openCreate = (slot?:import("./Availability").Slot) => { const p=propertyList.find(p=>p.status==='active' && (!slot || p.id===slot.propertyId)); if(!p){notify('Πρόσθεσε πρώτα ενεργό κατάλυμα.','error');return} setNotice('');setForm({...initialForm,propertyId:p.id,room:p.units[0].name,rate:String(p.baseNightlyRate),cleaning:String(p.cleaningCost),commission:String(p.bookingCommission),...slot}); setModal('create') }
  const openEdit = (booking: Booking) => { setNotice('');setForm({ ...booking, rate:String(booking.rate??booking.amount/nights(booking.checkIn,booking.checkOut)),commission:String(booking.commission??0),cleaning:String(booking.cleaning??0),paid:String(booking.paid??0),discount:String(booking.discount??0),amount:String(booking.amount) }); setModal(booking) }
  const saveBooking = (event: React.FormEvent) => {
    event.preventDefault()
    const booking: Booking = { id: modal !== 'create' && modal ? modal.id : `b-${Date.now()}`, ...form, cancelled:typeof modal==='object' && !!modal?.cancelled,unitId:propertyList.find(p=>p.id===form.propertyId)?.units.find(u=>u.name===form.room)?.id,rate:+form.rate,commission:+form.commission,cleaning:+form.cleaning,paid:+form.paid,discount:+form.discount,amount:Math.round((+form.rate*nights(form.checkIn,form.checkOut)-Number(form.discount))*100)/100 }
    if (!booking.guest.trim() || booking.amount <= 0 || booking.checkOut <= booking.checkIn) { setNotice('Συμπλήρωσε σωστά όλα τα πεδία.'); return }
    if(!booking.cancelled && loadBlocks().some(b=>conflicts(b,booking))){setNotice('Η μονάδα είναι δεσμευμένη.');return}
    if (!booking.cancelled && hasOverlap(booking, bookings.filter(b=>!b.cancelled))) { setNotice('Υπάρχει ήδη κράτηση για το ίδιο δωμάτιο σε αυτές τις ημερομηνίες.'); return }
    setBookings((current) => modal === 'create' ? [booking, ...current] : current.map((item) => item.id === booking.id ? booking : item))
    setModal(null); setNotice('Η κράτηση αποθηκεύτηκε επιτυχώς.')
    window.setTimeout(() => setNotice(''), 3500)
  }
  const removeBooking = (id: string) => { if (window.confirm('Να διαγραφεί η κράτηση;')) setBookings((current) => current.filter((booking) => booking.id !== id)) }
  const propertyName = (id: string) => propertyList.find((property) => property.id === id)?.name ?? ''
  const notify = (message: string, tone: 'success' | 'error' = 'success') => { setToast({ message, tone }); window.setTimeout(() => setToast(null), 3200) }
  const saveProperty = (property: Property) => setPropertyList((current) => current.some((item) => item.id === property.id) ? current.map((item) => item.id === property.id ? property : item) : [property, ...current])
  const deleteProperty = (id: string) => setPropertyList((current) => current.filter((property) => property.id !== id))
  const toggleProperty = (id: string) => setPropertyList((current) => current.map((property) => property.id === id ? { ...property, status: property.status === 'active' ? 'inactive' : 'active' } : property))

  return <div className="app-shell">
    <aside className={menu?"sidebar menu-open":"sidebar"}>
      <div className="brand"><div className="brand-mark">S</div><div><strong>StayProfit</strong><span>Host finance, simplified</span></div></div>
      <div className="workspace"><div className="workspace-avatar">Κ</div><div><small>Χώρος εργασίας</small><b>Κρήτη Collection</b></div><ChevronDown size={16} /></div>
      <nav>{navItems.map(([label, Icon]) => <button key={label} className={active === label ? 'nav-item active' : 'nav-item'} onClick={() => {setActive(label);setMenu(false)}}><Icon size={18} /><span>{label}</span>{label === 'Αναφορές' && <em>Νέο</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">?</div><b>Χρειάζεσαι βοήθεια;</b><p>Δες τον οδηγό του StayProfit.</p><button onClick={()=>setActive("Βοήθεια")}>Κέντρο βοήθειας →</button></div><div className="profile"><div className="profile-avatar">ΓΚ</div><div><b>Γιώργος Κ.</b><span>Owner account</span></div><ChevronDown size={15} /></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><button className="mobile-menu" aria-label="Μενού" onClick={()=>setMenu(!menu)}><Menu size={21} /></button><div className="breadcrumbs"><span>Κρήτη Collection</span><b>/</b><strong>{active}</strong></div><div className="top-actions"><button className="icon-button" aria-label="Ειδοποιήσεις" onClick={()=>setActive("Ειδοποιήσεις")}><Bell size={18} /><i /></button><div className="top-user"><div className="profile-avatar small">ΓΚ</div><span>Γιώργος</span><ChevronDown size={15} /></div></div></header>
      {active === 'Καταλύματα' ? <PropertiesPage properties={propertyList} bookings={bookings} onSave={saveProperty} onDelete={deleteProperty} onToggle={toggleProperty} notify={notify} /> : <Operations page={active} properties={propertyList} bookings={bookings} change={setBookings} edit={openEdit} create={openCreate} />}
    </main>
    {toast && <div className={`toast ${toast.tone}`}><CheckToast /> {toast.message}</div>}
    {modal && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setModal(null)}><form className="modal" onSubmit={saveBooking}><div className="modal-header"><div><h2>{modal === 'create' ? 'Νέα κράτηση' : 'Επεξεργασία κράτησης'}</h2><p>Συμπλήρωσε τα στοιχεία της διαμονής.</p></div><button type="button" className="close-button" onClick={() => setModal(null)}><X size={19} /></button></div><label>Όνομα επισκέπτη<input autoFocus value={form.guest} onChange={(e) => setForm({ ...form, guest: e.target.value })} placeholder="π.χ. Μαρία Νικολάου" /></label><div className="form-grid"><label>Κατάλυμα<select value={form.propertyId} onChange={(e) => setForm({ ...form, propertyId: e.target.value, room: propertyList.find(p=>p.id===e.target.value)?.units[0]?.name??'' })}>{propertyList.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}</select></label><label>Δωμάτιο<select value={form.room} onChange={e=>setForm({...form,room:e.target.value})}>{[...new Set([form.room,...(propertyList.find(p=>p.id===form.propertyId)?.units.map(u=>u.name)??[])])].map(r=><option key={r}>{r}</option>)}</select></label></div><div className="form-grid"><label>Check-in<input type="date" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} /></label><label>Check-out<input type="date" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} /></label></div><div className="form-grid">{([['rate','Τιμή / νύχτα (€)'],['commission','Προμήθεια (%)'],['cleaning','Καθαρισμός (€)'],['paid','Καθαρή είσπραξη (€)'],['discount','Έκπτωση (€)']] as const).map(([key,label])=><label key={key}>{label}<input required type="number" step="any" min="0" max={key==='commission'?100:undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}<p>Σύνολο: {euro.format(+form.rate*nights(form.checkIn,form.checkOut)-Number(form.discount))}</p><label>Κατάσταση<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as BookingStatus })}><option value="confirmed">Επιβεβαιωμένη</option><option value="pending">Σε αναμονή</option><option value="completed">Ολοκληρωμένη</option></select></label></div>{notice && <div className="form-notice">{notice}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)}>Ακύρωση</button><button className="primary-button" type="submit">Αποθήκευση κράτησης</button></div></form></div>}
  </div>
}

function MetricCard({ label, value, change, icon, tone, negative = false }: { label: string; value: string; change: string; icon: React.ReactNode; tone: string; negative?: boolean }) { return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-copy"><span>{label}</span><strong>{value}</strong><small className={negative ? 'down' : ''}><TrendingUp size={13} /> {change} <em>από τον προηγ. μήνα</em></small></div></div> }
function BookingTable({ bookings, propertyName, onEdit, onDelete }: { bookings: Booking[]; propertyName: (id: string) => string; onEdit: (booking: Booking) => void; onDelete: (id: string) => void }) { return <div className="table-wrap"><table><thead><tr><th>Επισκέπτης</th><th>Κατάλυμα</th><th>Διαμονή</th><th>Ποσό</th><th>Κατάσταση</th><th /></tr></thead><tbody>{bookings.map((booking) => <tr key={booking.id}><td><div className="guest-cell"><div className="guest-avatar">{booking.guest.split(' ').map((word) => word[0]).slice(0, 2).join('')}</div><b>{booking.guest}</b></div></td><td><span className="muted">{propertyName(booking.propertyId)}</span><small>{booking.room}</small></td><td><span className="muted">{new Date(booking.checkIn).toLocaleDateString('el-GR', { day: '2-digit', month: 'short' })} —</span><small>{new Date(booking.checkOut).toLocaleDateString('el-GR', { day: '2-digit', month: 'short' })}</small></td><td><b>{euro.format(booking.amount)}</b></td><td><span className={`status ${booking.status}`}>{booking.status === 'confirmed' ? 'Επιβεβαιωμένη' : booking.status === 'pending' ? 'Σε αναμονή' : 'Ολοκληρωμένη'}</span></td><td><div className="row-actions"><button onClick={() => onEdit(booking)} title="Επεξεργασία"><Pencil size={15} /></button><button onClick={() => onDelete(booking.id)} title="Διαγραφή"><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div> }

function CheckToast() { return <span className="toast-check"><Check size={14} /></span> }

export default App
