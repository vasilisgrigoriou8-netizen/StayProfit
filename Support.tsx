import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
type Ticket={id:string;subject:string;message:string;reply:string;status:string}
export default function Support({client,workspace}:{client:SupabaseClient;workspace?:string}){
  const [tickets,setTickets]=useState<Ticket[]>([]),[revision,reload]=useState(0)
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{
    let active=true
    const query=client.from('stay_support').select('id,subject,message,reply,status').order('created_at',{ascending:false})
    ;(workspace?query.eq('workspace_id',workspace):query).then(({data,error})=>{
      if(active){setTickets(data??[]);if(error)setMessage('Δεν φορτώθηκαν τα αιτήματα.')}
    })
    return ()=>{active=false}
  },[client,workspace,revision])
  async function submit(event:React.FormEvent<HTMLFormElement>,ticket?:Ticket){
    event.preventDefault()
    if(busy)return
    const form=event.currentTarget,f=new FormData(form)
    setBusy(true)
    try {
      const request=ticket?client.from('stay_support').update({reply:f.get('reply'),status:f.get('status')}).eq('id',ticket.id)
        :client.from('stay_support').insert({workspace_id:workspace,subject:f.get('subject'),message:f.get('message')})
      const {data}=await request.select('id').single().throwOnError()
      setMessage('Αποθηκεύτηκε: '+data.id);form.reset();reload(n=>n+1)
    }catch{setMessage('Δεν αποθηκεύτηκε το αίτημα.')}finally{setBusy(false)}
  }
  return <section><h3>Αιτήματα υποστήριξης</h3>{workspace&&<form onSubmit={submit}><label>Θέμα<input required maxLength={120} name="subject"/></label><label>Μήνυμα<textarea required maxLength={3000} name="message"/></label><button disabled={busy}>Καταχώριση αιτήματος</button></form>}
    <p role="status">{message}</p>{tickets.map(t=><details key={t.id}><summary>{t.subject} · {t.status==='open'?'Ανοιχτό':'Κλειστό'}</summary><p>{t.message}</p><p>{t.reply}</p>
      {!workspace&&<form onSubmit={e=>submit(e,t)}><label>Απάντηση<textarea required name="reply" defaultValue={t.reply}/></label><select name="status" defaultValue={t.status}><option value="open">Ανοιχτό</option><option value="closed">Κλειστό</option></select><button disabled={busy}>Αποθήκευση</button></form>}
    </details>)}</section>
}
