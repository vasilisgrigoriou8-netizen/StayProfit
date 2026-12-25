import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
import {plans,annualCents} from './plans'
import Support from './Support'

type Property={id:string;name:string}
type Unit=Property&{property_id:string}
type Stay={id:string;guest:string;unit_id:string;arrival:string;departure:string;nightly_cents:number;cancelled:boolean}
type Movement={id:string;day:string;description:string;cents:number}
type Cleaning={booking_id:string;due:string;unit_id:string;done:boolean}
type Snapshot={properties:Property[];units:Unit[];stays:Stay[];movements:Movement[];label:string;cleanings:Cleaning[];role:string}
const tabs=['Επισκόπηση','Καταλύματα','Κρατήσεις','Ημερολόγιο','Έσοδα και έξοδα','Αναφορές','Καθαρισμοί','Ειδοποιήσεις','Ρυθμίσεις','Συνδρομή','Υποστήριξη']
const euro=(c:number)=>(c/100).toLocaleString('el-GR',{style:'currency',currency:'EUR'})
export default function PrivateWorkspace({client,id,name,trial,initialPlan,initialPeriod}:{client:SupabaseClient;id:string;name:string;trial:string;initialPlan:typeof plans[number]['name'];initialPeriod:'monthly'|'annual'}){
  const [tab,setTab]=useState(tabs[0]),[data,setData]=useState<Snapshot|null>(null)
  const [revision,reload]=useState(0),[message,status]=useState(''),[busy,lock]=useState(false)
  const [period,setPeriod]=useState(initialPeriod),[plan,setPlan]=useState(initialPlan)
  const [invoices,setInvoices]=useState<{id:string;amount:number;status:string;url:string|null}[]>([])
  useEffect(()=>{
    let active=true
    async function read(){
      const request=(table:string,fields:string)=>client.from(table).select(fields).eq('workspace_id',id).throwOnError()
      const [p,u,b,m,s]=await Promise.all([request('stay_properties','id,name'),request('stay_units','id,property_id,name'),request('stay_bookings','id,guest,unit_id,arrival,departure,nightly_cents,cancelled'),request('stay_movements','id,day,cents,description'),request('stay_preferences','business_label')])
      const [role,tasks]=await Promise.all([client.rpc('stay_role',{w:id}).throwOnError(),request('stay_cleanings','booking_id,unit_id,due,done')])
      if(active){setData({properties:p.data,units:u.data,stays:b.data,movements:m.data,label:(s.data?.[0] as unknown as {business_label:string})?.business_label??name,role:role.data,cleanings:tasks.data} as unknown as Snapshot);if(role.data==='cleaner')setTab('Καθαρισμοί')}
    }
    read().catch(()=>{if(active){setData(null);status('Δεν ήταν δυνατή η ανάγνωση των δεδομένων. Έλεγξε τη σύνδεση και τις migrations.')}})
    return ()=>{active=false}
  },[client,id,name,revision])
  async function action(fn:()=>PromiseLike<unknown>){if(busy)return;lock(true);status('');try{await fn();reload(n=>n+1)}catch{status('Η ενέργεια απέτυχε. Έλεγξε δικαιώματα, περίοδο πρόσβασης και διαθεσιμότητα.')}finally{lock(false)}}
  function form(table:string,inputs:React.ReactNode,values:(f:FormData)=>object){
    return <form className="private-workspace-form" onSubmit={e=>{e.preventDefault();const node=e.currentTarget,fields=new FormData(node);void action(async()=>{
      const row={workspace_id:id,...values(fields)}
      await (table==='stay_preferences'?client.from(table).upsert(row):client.from(table).insert(row)).throwOnError()
      node.reset()
    })}}>{inputs}<button className="primary-button" disabled={busy}>Αποθήκευση</button></form>
  }
  async function billing(type:string){
    await action(async()=>{
      const r=await client.functions.invoke(type==='checkout'?'create-checkout-session':'customer-portal',{body:{action:type,workspace:id,plan,period}})
      if(r.error)throw r.error
      if(type==='history'){setInvoices(r.data.invoices);status(r.data.invoices.length?'Ιστορικό Stripe':'Δεν υπάρχουν τιμολόγια.');return}
      const url=new URL(r.data.url)
      if(url.protocol!=='https:'||!['checkout.stripe.com','billing.stripe.com'].includes(url.hostname))throw Error()
      location.assign(url.href)
    })
  }
  if(!data)return <p role="status">{message||'Φόρτωση επιχείρησης…'} <button onClick={()=>reload(n=>n+1)}>Επανάληψη</button></p>
  const stays=data.stays.filter(b=>!b.cancelled).sort((a,b)=>a.arrival.localeCompare(b.arrival))
  const revenue=stays.reduce((s,b)=>s+(Date.parse(b.departure)-Date.parse(b.arrival))/86400000*b.nightly_cents,0)
  const manual=data.movements.reduce((s,m)=>s+m.cents,0)
  const unitName=(id:string)=>data.units.find(u=>u.id===id)?.name??'—'
  const today=new Date().toISOString().slice(0,10)
  const allowed=tabs.filter(t=>data.role==='cleaner'?t==='Καθαρισμοί':t==='Συνδρομή'?data.role==='owner':true)
  return <section className="ops private-workspace">
    <header className="private-workspace-heading">
      <div><span className="section-eyebrow">ΧΩΡΟΣ ΕΡΓΑΣΙΑΣ</span><h2>{data.label}</h2><p>Η λειτουργική εικόνα της επιχείρησής σου</p></div>
      <span className="private-workspace-role">{data.role==='owner'?'Ιδιοκτήτης':data.role==='cleaner'?'Καθαριστής':'Συνεργάτης'}</span>
    </header>
    <nav aria-label="Ιδιωτική εφαρμογή" className="private-workspace-nav">{allowed.map(t=><button key={t} className={t===tab?'primary-button':'secondary-button'} onClick={()=>{setTab(t);status('')}}>{t}</button>)}</nav>
    <div className="private-workspace-content">
    <h3>{tab}</h3><p className="private-workspace-status" role="status">{message}</p>
    {tab==='Υποστήριξη'&&<Support client={client} workspace={id}/>}
    {tab==='Καθαρισμοί'&&<section>{!data.cleanings.length&&<p>Δεν υπάρχουν ανατεθειμένες εργασίες.</p>}{data.cleanings.map(t=><label key={t.booking_id}><input type="checkbox" checked={t.done} disabled={busy} onChange={()=>action(()=>client.from('stay_cleanings').update({done:!t.done}).eq('booking_id',t.booking_id).select().single().throwOnError())}/> {t.due} · {unitName(t.unit_id)}</label>)}</section>}
    {['Επισκόπηση','Αναφορές'].includes(tab)&&<>
      <div className="metric-grid private-workspace-metrics">
        <div className="metric-card metric-copy"><span>Καταλύματα</span><strong>{data.properties.length}</strong></div>
        <div className="metric-card metric-copy"><span>Μη ακυρωμένες κρατήσεις</span><strong>{stays.length}</strong></div>
        <div className="metric-card metric-copy"><span>Αξία διαμονών</span><strong>{euro(revenue)}</strong></div>
        <div className="metric-card metric-copy"><span>Πρόσθετες κινήσεις</span><strong>{euro(manual)}</strong></div>
      </div>
      <div className="panel private-workspace-panel"><h4>Οικονομική σύνοψη</h4><p>Καταχωρισμένο αποτέλεσμα: <strong>{euro(revenue+manual)}</strong></p><p>Τα στοιχεία υπολογίζονται από τις διαμονές και τις πρόσθετες κινήσεις σου.</p>{tab==='Αναφορές'&&<button className="secondary-button" onClick={()=>print()}>Εκτύπωση / αποθήκευση PDF</button>}</div>
    </>}
    {tab==='Καταλύματα'&&<><h4>Νέο κατάλυμα</h4>{form('stay_properties',<label>Όνομα<input name="name" required/></label>,f=>({name:f.get('name')}))}
      {data.properties.map(p=><article key={p.id}><strong>{p.name}</strong><p>{data.units.filter(u=>u.property_id===p.id).map(u=>u.name).join(', ')||'Δεν υπάρχουν μονάδες.'}</p>{form('stay_units',<label>Νέα μονάδα<input required name="unit"/></label>,f=>({property_id:p.id,name:f.get('unit')}))}</article>)}</>}
    {tab==='Κρατήσεις'&&form('stay_bookings',<><label>Επισκέπτης<input name="guest" required/></label><label>Μονάδα<select name="unit" required>{data.units.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label><label>Άφιξη<input type="date" name="start" required/></label><label>Αναχώρηση<input type="date" name="end" required/></label><label>Τιμή / νύχτα (€)<input type="number" step=".01" min="0" name="rate" required/></label></>,f=>({unit_id:f.get('unit'),guest:f.get('guest'),arrival:f.get('start'),departure:f.get('end'),nightly_cents:Math.round(Number(f.get('rate'))*100)}))}
    {['Κρατήσεις','Ημερολόγιο','Ειδοποιήσεις'].includes(tab)&&<div>{!stays.length&&<p>Δεν υπάρχουν διαμονές.</p>}{stays.filter(b=>tab!=='Ειδοποιήσεις'||b.departure>=today).map(b=><p key={b.id}>{unitName(b.unit_id)} · {tab==='Καθαρισμοί'?'Καθαρισμός: '+b.departure:b.guest+' · '+b.arrival+' → '+b.departure}
      {tab==='Κρατήσεις'&&<button disabled={busy} onClick={()=>confirm('Ακύρωση κράτησης;')&&action(()=>client.from('stay_bookings').update({cancelled:true}).eq('id',b.id).eq('workspace_id',id).select().single().throwOnError())}>Ακύρωση</button>}</p>)}</div>}
    {tab==='Έσοδα και έξοδα'&&<>{form('stay_movements',<><label>Περιγραφή<input name="description" required/></label><input aria-label="Ημερομηνία" type="date" name="day" required/><label>Ποσό (€), αρνητικό για έξοδο<input type="number" name="amount" step=".01" required/></label></>,f=>({description:f.get('description'),day:f.get('day'),cents:Math.round(Number(f.get('amount'))*100)}))}{data.movements.map(m=><p key={m.id}>{m.day} · {m.description} · {euro(m.cents)}</p>)}</>}
    {tab==='Ρυθμίσεις'&&form('stay_preferences',<label>Όνομα εμφάνισης επιχείρησης<input name="label" defaultValue={data.label} required/></label>,f=>({business_label:f.get('label')}))}
    {tab==='Συνδρομή'&&<div className="panel"><p>Δοκιμαστικές συναλλαγές Stripe · Αρχική λήξη δωρεάν δοκιμής: {new Date(trial).toLocaleDateString('el-GR')}</p>
      <select aria-label="Πακέτο" value={plan} onChange={e=>{const selected=plans.find(p=>p.name===e.target.value);if(selected)setPlan(selected.name)}}>{plans.map(p=><option key={p.name}>{p.name}</option>)}</select><select value={period} aria-label="Περίοδος" onChange={e=>setPeriod(e.target.value==='annual'?'annual':'monthly')}><option value="monthly">Μηνιαία</option><option value="annual">Ετήσια</option></select>
      <p>{euro(period==='monthly'?plans.find(p=>p.name===plan)!.monthlyCents:annualCents(plans.find(p=>p.name===plan)!.monthlyCents))} ανά {period==='monthly'?'μήνα':'έτος'}. Άμεση έναρξη στο sandbox, χωρίς δεύτερη δωρεάν περίοδο.</p>
      {['checkout','portal','history'].map((a,i)=><button disabled={busy} key={a} onClick={()=>billing(a)}>{['Συνέχεια σε Stripe Checkout','Διαχείριση συνδρομής','Ιστορικό πληρωμών'][i]}</button>)}{invoices.map(i=><p key={i.id}>{i.status} · {euro(i.amount)}</p>)}</div>}
    </div>
  </section>
}
