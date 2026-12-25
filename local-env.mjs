import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
try {
  const state=JSON.parse(execFileSync(process.platform==='win32'?'cmd.exe':'npx',process.platform==='win32'?['/d','/c','npx.cmd supabase status -o json']:['supabase','status','-o','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}))
  const url=new URL(state.API_URL)
  if(!['127.0.0.1','localhost'].includes(url.hostname)||!state.ANON_KEY)throw Error()
  writeFileSync('.env.local','VITE_SUPABASE_URL='+url.origin+'\nVITE_SUPABASE_ANON_KEY='+state.ANON_KEY+'\n',{flag:'wx'})
  console.log('Τοπική διαμόρφωση έτοιμη. Επανεκκίνησε το Vite.')
}catch{console.error('Δεν έγινε αλλαγή. Χρειάζεται ενεργό τοπικό Supabase και να μην υπάρχει ήδη .env.local.');process.exitCode=1}
