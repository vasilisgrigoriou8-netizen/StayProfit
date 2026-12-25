import {useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
import PasswordStrength, {isStrongPassword} from './PasswordStrength'
import {authErrorMessage} from './authErrors'
export default function Recovery({client,reset}:{client:SupabaseClient;reset:boolean}){
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false)
  const [verified,setVerified]=useState(false)
  const [password,setPassword]=useState('')
  return <section><h2>{reset?'Νέος κωδικός':'Ανάκτηση κωδικού'}</h2><form onSubmit={async e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true)
    try{
      if(!reset){
        const r=await client.auth.resetPasswordForEmail(String(f.get('email')),{redirectTo:location.origin+'/auth/callback'})
        if(r.error&&r.error.status!==400)throw r.error
        setMessage('Αν υπάρχει λογαριασμός, θα λάβεις οδηγίες στο email σου.')
      }else if(!verified){
        const hash=new URLSearchParams(location.hash.slice(1)).get('token_hash')
        if(!hash)throw Error()
        const r=await client.auth.verifyOtp({token_hash:hash,type:'recovery'})
        history.replaceState(null,'','/reset-password')
        if(r.error||!r.data.session)throw Error()
        setVerified(true);setMessage('')
      }else{
        if(f.get('password')!==f.get('confirm')){setMessage('Οι κωδικοί δεν συμφωνούν.');return}
        if(!isStrongPassword(String(f.get('password')))){setMessage('Ο κωδικός πρέπει να καλύπτει όλες τις απαιτήσεις ισχύος.');return}
        const r=await client.auth.updateUser({password:String(f.get('password'))})
        if(r.error)throw r.error
        const out=await client.auth.signOut()
        if(out.error)throw out.error
        location.replace('/login')
      }
    }catch(error){setMessage(!reset?authErrorMessage(error,true):'Η ενέργεια δεν ολοκληρώθηκε. Αν ο σύνδεσμος έληξε ή χρησιμοποιήθηκε, ζήτησε νέο.')}
    finally{setBusy(false)}
  }}>{!reset?<label>Email<input type="email" name="email" autoComplete="email" required/></label>:verified?<><label>Νέος κωδικός<input type="password" name="password" autoComplete="new-password" minLength={12} value={password} onChange={e=>setPassword(e.target.value)} required/></label><PasswordStrength value={password}/><label>Επιβεβαίωση<input type="password" name="confirm" autoComplete="new-password" minLength={12} required/></label></>:null}
  <button className="primary-button" disabled={busy}>{!reset?'Αποστολή οδηγιών':verified?'Αλλαγή κωδικού':'Έλεγχος συνδέσμου ανάκτησης'}</button></form><p role="status">{message}</p><a href="/forgot-password">Νέος σύνδεσμος</a></section>
}
