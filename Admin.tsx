import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
import Support from './Support'
type Stats={customers:number;trials:number;active:number;mrr:number;cancelled:number;failed:number}
export default function Admin({client}:{client:SupabaseClient}){
  const [stats,set]=useState<Stats|null>(null),[message,status]=useState('Έλεγχος δικαιωμάτων…')
  const [growth,setGrowth]=useState<{month:string;businesses:number}[]>([])
  useEffect(()=>{
    let active=true
    client.rpc('stay_growth').then(({data})=>{if(active)setGrowth(data??[])})
    const sub=client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){active=false;set(null);status('Απαιτείται σύνδεση.')}})
    client.rpc('stay_admin_stats').then(({data,error})=>{if(active){if(error)status(error.code==='42501'?'403 — Δεν έχεις πρόσβαση.':'Τα στατιστικά δεν είναι διαθέσιμα.');else set(data)}})
    return ()=>{active=false;sub.data.subscription.unsubscribe()}
  },[client])
  return <section><h2>Διαχείριση StayProfit · Sandbox</h2>{!stats?<p>{message}</p>:<dl>{Object.entries({'Επιχειρήσεις':stats.customers,'Δοκιμές':stats.trials,'Ενεργές συνδρομές':stats.active,'MRR (€)':stats.mrr/100,'ARR (€)':stats.mrr*12/100,'Ακυρωμένες':stats.cancelled,'Σε καθυστέρηση':stats.failed}).map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v.toLocaleString('el-GR')}</dd></div>)}</dl>}{stats&&<><h3>Νέες επιχειρήσεις ανά μήνα</h3>{growth.map(g=><p key={g.month}>{g.month}: {g.businesses}</p>)}<Support client={client}/></>}</section>
}
