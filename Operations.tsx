import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Property, Booking } from './types'
import { ledger, nights, type Movement } from './ledger'
import { plans, annualCents } from './plans'
import './operations.css'
import {exportTable} from './exportTable'
import Availability, {type Slot} from './Availability'

const money = (c: number | null) => c === null ? '—' : (c/100).toLocaleString('el-GR',{style:'currency',currency:'EUR'})
const iso = (date: Date) => date.toISOString().slice(0,10)
const today = iso(new Date())
function download(name:string, data:string, type='text/plain') {
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function useDemo<T,>(key:string, initial:T):[T,(next:T)=>void] {
  const storage='stayprofit-demo:'+key
  const [value,setValue]=useState<T>(()=>JSON.parse(localStorage.getItem(storage) ?? 'null') ?? initial)
  return [value,next=>{localStorage.setItem(storage,JSON.stringify(next));setValue(next)}]
}
type Props={page:string; properties:Property[]; bookings:Booking[]; change:(rows:Booking[])=>void; edit:(b:Booking)=>void; create:(slot?:Slot)=>void}
export default function Operations({page,properties,bookings,change,edit,create}:Props){
  const [property,setProperty]=useState('')
  const [month,setMonth]=useState(today.slice(0,7))
  const [search,setSearch]=useState('')
  const [moves,setMoves]=useDemo<Movement[]>('movements',[])
  const [done,setDone]=useDemo<string[]>('completed',[])
  const [tasks,setTasks]=useDemo<{id:string;name:string;date:string;person:string}[]>('tasks',[])
  const [read,setRead]=useDemo<string[]>('read',[])
  const [notes,setNotes]=useDemo<Record<string,string>>('guest-notes',{})
  const [tickets,setTickets]=useDemo<{id:string;message:string}[]>('support',[])
  const [profile,setProfile]=useDemo('profile',{name:'Γιώργος',business:'Κρήτη Collection'})
  const [annual,setAnnual]=useState(false)
  const [yearView,setYearView]=useState(false)
  const [rate,setRate]=useState(150)
  const [fill,setFill]=useState(60)
  const [investment,setInvestment]=useState(100000)
  const [theme,setTheme]=useDemo('theme','light')
  useEffect(()=>{document.documentElement.dataset.demoTheme=theme;return ()=>{delete document.documentElement.dataset.demoTheme}},[theme])
  const finance=['Επισκόπηση','Αναφορές','Έσοδα & Έξοδα'].includes(page)
  const yearly=finance && yearView
  const start=yearly?month.slice(0,4)+'-01-01':month+'-01'
  const end=yearly?(+month.slice(0,4)+1)+'-01-01':iso(new Date(Date.UTC(+month.slice(0,4),+month.slice(5),1)))
  const selected=properties.filter(p=>!property || property===p.id)
  const rows=bookings.filter(b=>!property || b.propertyId===property)
  const entries=moves.filter(m=>!property || m.propertyId===property)
  const capacity=selected.reduce((sum,p)=>sum+p.units.length,0)
  const totals=ledger(rows,entries,start,end,capacity)
  const visible=rows.filter(b=>b.checkIn<end && b.checkOut>start && b.guest.toLowerCase().includes(search.toLowerCase()))
  const stats=[['Έσοδα',money(totals.income)],['Έξοδα',money(totals.expenses)],['Λειτουργικό αποτέλεσμα',money(totals.profit)],['Προμήθειες',money(totals.commission)],['Πληρότητα',(totals.occupancy?.toFixed(2)??'—')+'%'],['ADR',money(totals.adr)],['RevPAR',money(totals.revpar)]]
  const performance=selected.map(p=>{const r=ledger(rows.filter(b=>b.propertyId===p.id),entries.filter(m=>m.propertyId===p.id),start,end,p.units.length); return {name:p.name,Έσοδα:r.income/100,Έξοδα:r.expenses/100,Αποτέλεσμα:r.profit/100}})
  const queue=[...tasks,...rows.filter(b=>!b.cancelled).map(b=>({id:'clean:'+b.id,name:'Καθαρισμός · '+b.room,date:b.checkOut,person:''}))]
  const alerts=[...rows.filter(b=>!b.cancelled && b.amount>(b.paid??0)).map(b=>({id:'due:'+b.id,text:b.guest+' · Υπόλοιπο '+money((b.amount-(b.paid??0))*100)})),...queue.filter(t=>!done.includes(t.id)).map(t=>({id:t.id,text:t.name+' · '+t.date}))]
  for(const b of bookings.filter(b=>!b.cancelled)){
    for(const [label,d] of [['Άφιξη',b.checkIn],['Αναχώρηση',b.checkOut]]){
      if(d>=today && nights(today,d)<=7)alerts.push({id:label+b.id+d,text:label+' · '+b.guest+' · '+d})
    }
  }
  const previous=iso(new Date(Date.UTC(+start.slice(0,4),+start.slice(5,7)-1-(yearly?12:1),1)))
  const prior=ledger(rows,entries,previous,start,capacity)
  const exportRows=page==='Κρατήσεις'?[['Επισκέπτης','Μονάδα','Άφιξη','Αναχώρηση','Ποσό EUR','Κατάσταση'],...visible.map(b=>[b.guest,b.room,b.checkIn,b.checkOut,b.amount,b.cancelled?'Ακυρωμένη':b.status])]:[['Δείκτης','Τιμή'],...stats]
  const chartMoney = (value: number) => value.toLocaleString('el-GR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 })
  const chartTick = (value: number) => value >= 1000 ? `${(value / 1000).toLocaleString('el-GR', { maximumFractionDigits: 1 })} χιλ. €` : `${value} €`
  const chart=<div className="finance-chart">
    <div className="finance-chart-legend"><span><i className="revenue"/>Έσοδα</span><span><i className="expense"/>Έξοδα</span><span><i className="profit"/>Αποτέλεσμα</span></div>
    <div className="finance-chart-canvas"><ResponsiveContainer width="100%" height="100%">
      <BarChart data={performance} margin={{top:8,right:8,left:8,bottom:4}} barGap={5}>
        <defs>
          <linearGradient id="financeIncome" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#18a878"/><stop offset="100%" stopColor="#75d2a7"/></linearGradient>
          <linearGradient id="financeExpense" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#efa84c"/><stop offset="100%" stopColor="#f8d598"/></linearGradient>
          <linearGradient id="financeProfit" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#638ce0"/><stop offset="100%" stopColor="#a6bdf0"/></linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#e9efec" strokeDasharray="4 5"/>
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill:'#75847d',fontSize:11}} interval={0} />
        <YAxis axisLine={false} tickLine={false} tick={{fill:'#8b9891',fontSize:10}} tickFormatter={chartTick} width={72}/>
        <Tooltip cursor={{fill:'#f4f8f6'}} formatter={(value, name) => [chartMoney(Number(value)), name]} contentStyle={{border:'1px solid #e4ebe8',borderRadius:10,boxShadow:'0 8px 24px #173b2e16',fontSize:12}} labelStyle={{color:'#203b31',fontWeight:700,marginBottom:4}} />
        <Bar dataKey="Έσοδα" fill="url(#financeIncome)" radius={[5,5,0,0]} maxBarSize={36}/>
        <Bar dataKey="Έξοδα" fill="url(#financeExpense)" radius={[5,5,0,0]} maxBarSize={36}/>
        <Bar dataKey="Αποτέλεσμα" fill="url(#financeProfit)" radius={[5,5,0,0]} maxBarSize={36}/>
      </BarChart>
    </ResponsiveContainer></div>
    <div className="finance-results">{performance.map(p=><div key={p.name}><span>{p.name}</span><strong className={p.Αποτέλεσμα<0?'negative':''}>{money(p.Αποτέλεσμα*100)}</strong></div>)}</div>
  </div>
  return <section className="page-wrap ops"><header className="welcome-row"><h1>{page}</h1>{['Επισκόπηση','Κρατήσεις','Ημερολόγιο'].includes(page)&&<button className="primary-button" onClick={()=>create()}>+ Νέα κράτηση</button>}</header>
    {page==='Ημερολόγιο'&&<Availability properties={selected} bookings={bookings} month={month} create={create} edit={edit} move={next=>change(bookings.map(b=>b.id===next.id?next:b))}/>}
    {page==='Ρυθμίσεις'&&<div className="panel"><label>Εμφάνιση <select value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Φωτεινή</option><option value="dark">Σκούρα</option></select></label><p>Η ασφάλεια του ιδιωτικού λογαριασμού είναι ανεξάρτητη από τα δεδομένα επίδειξης. <a href="/app">Άνοιγμα λογαριασμού</a></p></div>}
    {page==='Ανάλυση'&&<section className="panel"><label>Κεφάλαιο επένδυσης (€) <input type="number" min="0" value={investment} onChange={e=>setInvestment(Math.max(0,+e.target.value))}/></label>
      <p>Απόδοση κεφαλαίου περιόδου: {investment?(totals.profit/investment).toLocaleString('el-GR',{maximumFractionDigits:2})+'%':'—'}</p>
      <p>Απαιτούμενη πληρότητα για κάλυψη καταχωρισμένων εξόδων: {rate&&capacity?(totals.expenses/(rate*capacity*nights(start,end))).toLocaleString('el-GR',{maximumFractionDigits:2})+'%':'—'}</p>
      {selected.map(p=><p key={p.id}>{p.name} · Ανά νύχτα μετά την προμήθεια μόνο: απευθείας {money(rate*100)}, Airbnb {money(rate*(100-p.airbnbCommission))}, Booking {money(rate*(100-p.bookingCommission))}.</p>)}
      <p>Μεταβολή εξόδων από προηγούμενη περίοδο: {money(totals.expenses-prior.expenses)}</p></section>}
    {finance&&<div className="panel"><label><input type="checkbox" checked={yearView} onChange={e=>setYearView(e.target.checked)}/> Ολόκληρο το έτος</label><p>Μεταβολή αποτελέσματος έναντι {yearly?'προηγούμενου έτους':'προηγούμενου μήνα'}: {money(totals.profit-prior.profit)}</p></div>}
    {['Κρατήσεις','Αναφορές'].includes(page)&&<div className="panel"><button onClick={()=>exportTable(page,exportRows,true)}>Excel XML</button>{page==='Κρατήσεις'&&<button onClick={()=>exportTable(page,exportRows,false)}>CSV</button>}</div>}
    {(finance||['Κρατήσεις','Ημερολόγιο','Ανάλυση'].includes(page))&&<div className="panel filters"><label>Περίοδος <input type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)}/></label><select aria-label="Κατάλυμα" value={property} onChange={e=>setProperty(e.target.value)}><option value="">Όλα τα καταλύματα</option>{properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
    {finance&&<><div className="metric-grid">{stats.map(([label,value])=><div className="metric-card metric-copy" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="panel finance-panel"><div className="finance-panel-heading"><div><h2>Οικονομική απόδοση</h2><p>Έσοδα, έξοδα και καθαρό αποτέλεσμα ανά κατάλυμα</p></div><span className="finance-period-badge">{yearly?'ΕΤΗΣΙΑ':'ΜΗΝΙΑΙΑ'}</span></div>{chart}</div></>}
    {page==='Αναφορές'&&<div className="panel"><button onClick={()=>window.print()}>Εκτύπωση / αποθήκευση PDF</button><button onClick={()=>download('αναφορά.csv','\uFEFF'+stats.map(s=>s.join(';')).join('\r\n'),'text/csv')}>Εξαγωγή CSV</button></div>}
    {page==='Έσοδα & Έξοδα'&&<div className="panel"><h2>Χειροκίνητες κινήσεις</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setMoves([...moves,{id:crypto.randomUUID(),date:String(f.get('date')),kind:f.get('kind') as Movement['kind'],category:String(f.get('description')),propertyId:String(f.get('property')),cents:Math.round(Number(f.get('amount'))*100)}]);e.currentTarget.reset()}}>
      <select name="property" required>{properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select name="kind"><option value="expense">Έξοδο</option><option value="income">Έσοδο εκτός κρατήσεων</option></select><input name="description" placeholder="Κατηγορία / περιγραφή" required/><input name="date" type="date" required defaultValue={start}/><input aria-label="Ποσό" name="amount" type="number" step=".01" min=".01" required/><button>Καταχώριση</button></form>
      {entries.filter(m=>m.date>=start&&m.date<end).map(m=><p key={m.id}>{m.date} · {m.category} · {money(m.cents)} <button onClick={()=>confirm('Διαγραφή κίνησης;')&&setMoves(moves.filter(x=>x.id!==m.id))}>Διαγραφή</button></p>)}</div>}
    {['Επισκόπηση','Κρατήσεις','Ημερολόγιο'].includes(page)&&<div className="panel"><h2>{page==='Ημερολόγιο'?'Διαμονές ανά ημερομηνία':'Κρατήσεις περιόδου'}</h2><input placeholder="Αναζήτηση επισκέπτη" value={search} onChange={e=>setSearch(e.target.value)}/>{visible.length===0&&<p>Δεν υπάρχουν κρατήσεις.</p>}{visible.slice().sort((a,b)=>a.checkIn.localeCompare(b.checkIn)).map(b=><div className="ops-row" key={b.id}><strong>{b.guest}</strong> {b.room} · {b.checkIn} → {b.checkOut} · {nights(b.checkIn,b.checkOut)} νύχτες · {money(b.amount*100)} {b.cancelled?'Ακυρωμένη':''}<button onClick={()=>edit(b)}>Επεξεργασία</button>{!b.cancelled&&<button onClick={()=>confirm('Ακύρωση κράτησης;')&&change(bookings.map(x=>x.id===b.id?{...x,cancelled:true}:x))}>Ακύρωση</button>}</div>)}</div>}
    {page==='Επισκέπτες'&&<div className="panel"><input placeholder="Αναζήτηση" value={search} onChange={e=>setSearch(e.target.value)}/>{[...new Set(bookings.map(b=>b.guest))].filter(g=>g.toLowerCase().includes(search.toLowerCase())).map(g=>{const stays=bookings.filter(b=>b.guest===g);return <details key={g}><summary>{g} · {stays.length} κρατήσεις · {money(stays.reduce((s,b)=>s+(b.cancelled?0:b.amount*100),0))}</summary>{stays.map(b=><p key={b.id}>{b.room} · {b.checkIn} → {b.checkOut}</p>)}<label>Σημειώσεις <input value={notes[g]??''} onChange={e=>setNotes({...notes,[g]:e.target.value})}/></label></details>})}</div>}
    {page==='Εργασίες'&&<div className="panel"><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setTasks([...tasks,{id:crypto.randomUUID(),name:String(f.get('task')),date:String(f.get('date')),person:String(f.get('person'))}]);e.currentTarget.reset()}}><input name="task" placeholder="Νέα εργασία" required/><input name="person" placeholder="Συνεργάτης"/><input type="date" name="date" required/><button>Προσθήκη</button></form>{queue.map(t=><p key={t.id}><label><input type="checkbox" checked={done.includes(t.id)} onChange={()=>setDone(done.includes(t.id)?done.filter(x=>x!==t.id):[...done,t.id])}/> {t.name} · {t.date} {t.person}</label></p>)}</div>}
    {page==='Ειδοποιήσεις'&&<div className="panel"><h2>{alerts.filter(a=>!read.includes(a.id)).length} μη αναγνωσμένες</h2>{alerts.map(a=><p key={a.id}>{a.text} <button disabled={read.includes(a.id)} onClick={()=>setRead([...read,a.id])}>{read.includes(a.id)?'Αναγνωσμένη':'Ως αναγνωσμένη'}</button></p>)}</div>}
    {page==='Ανάλυση'&&<div className="panel"><h2>Σενάριο τιμής και πληρότητας</h2><label>Τιμή ανά νύχτα (€) <input type="number" min="0" value={rate} onChange={e=>setRate(Math.max(0,+e.target.value))}/></label><label>Πληρότητα {fill}% <input type="range" value={fill} onChange={e=>setFill(+e.target.value)}/></label><p>Πρόβλεψη εσόδων: {money(rate*capacity*nights(start,end)*fill)}</p><p>Με {capacity} διαθέσιμες μονάδες και τα καταχωρισμένα έξοδα της περιόδου, η ελάχιστη τιμή κάλυψης είναι {money(fill&&capacity?totals.expenses/(capacity*nights(start,end)*fill/100):null)} ανά πωλημένη νύχτα.</p></div>}
    {page==='Συνδρομή'&&<div className="panel"><p>Demo · Χωρίς ενεργή συνδρομή, χρεώσεις ή ιστορικό πληρωμών.</p><label><input type="checkbox" checked={annual} onChange={e=>setAnnual(e.target.checked)}/> Ετήσια πληρωμή −20%</label>{plans.map(p=><p key={p.name}><b>{p.name}</b> · {money(annual?annualCents(p.monthlyCents):p.monthlyCents)} / {annual?'έτος':'μήνα'} · {properties.length} / {p.limit??'∞'} καταλύματα · {p.features}</p>)}<p>Το Stripe Checkout δεν είναι συνδεδεμένο.</p></div>}
    {page==='Ρυθμίσεις'&&<div className="panel"><label>Όνομα demo <input value={profile.name} onChange={e=>setProfile({...profile,name:e.target.value})}/></label><label>Επιχείρηση <input value={profile.business} onChange={e=>setProfile({...profile,business:e.target.value})}/></label><button onClick={()=>download('stayprofit-demo.json',JSON.stringify({properties,bookings,moves,tasks,done,read,notes,tickets,profile},null,2),'application/json')}>Λήψη αντιγράφου demo</button></div>}
    {page==='Βοήθεια'&&<div className="panel"><details><summary>Πώς υπολογίζεται το αποτέλεσμα;</summary>Τα έσοδα κατανέμονται ανά διανυκτέρευση. Αφαιρούνται προμήθεια, καθαρισμός και καταχωρισμένα έξοδα.</details><h2>Τοπικό αίτημα υποστήριξης</h2><form onSubmit={e=>{e.preventDefault();setTickets([...tickets,{id:crypto.randomUUID(),message:String(new FormData(e.currentTarget).get('message'))}]);e.currentTarget.reset()}}><textarea required name="message" aria-label="Μήνυμα"/><button>Αποθήκευση στο demo</button></form>{tickets.map(t=><p key={t.id}>{t.id.slice(0,8)} · {t.message} · Δεν έχει αποσταλεί</p>)}</div>}
  </section>
}
