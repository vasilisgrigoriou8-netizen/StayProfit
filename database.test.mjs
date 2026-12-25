import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
import {btree_gist} from '@electric-sql/pglite/contrib/btree_gist'

test('isolated PostgreSQL: migrations, two owners, four roles, half-open availability and billing',async()=>{
 const db=new PGlite({extensions:{btree_gist}})
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema extensions;create schema auth;create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   grant usage on schema auth to authenticated;`)
  for(const name of (await readdir('supabase/migrations')).sort())await db.exec(await readFile('supabase/migrations/'+name,'utf8'))
  const [a,b,manager,accountant,cleaner]=Array.from({length:5},()=>crypto.randomUUID())
  for(const id of [a,b,manager,accountant,cleaner])await db.query('insert into auth.users values($1)',[id])
  const login=async id=>{await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id])}
  const insertId=async(sql,params)=>(await db.query(sql+' returning id',params)).rows[0].id
  await login(a)
  const w=await insertId('insert into workspaces(owner_id,name) values($1,$2)',[a,'A'])
  const p=await insertId('insert into stay_properties(workspace_id,name) values($1,$2)',[w,'Villa'])
  const u=await insertId('insert into stay_units(workspace_id,property_id,name) values($1,$2,$3)',[w,p,'Room'])
  const book=(start,end)=>insertId('insert into stay_bookings(workspace_id,unit_id,arrival,departure,guest,nightly_cents) values($1,$2,$3,$4,$5,$6)',[w,u,start,end,'Guest',15000])
  const booking=await book('2026-12-10','2026-12-13')
  const ticket=await insertId('insert into stay_support(workspace_id,subject,message) values($1,$2,$3)',[w,'Δοκιμή','Βοήθεια'])
  assert.equal((await db.query("update stay_support set status='closed' returning id")).rows.length,0)
  await assert.rejects(book('2026-12-12','2026-12-14'))
  await book('2026-12-13','2026-12-14')
  await login(b)
  await insertId('insert into workspaces(owner_id,name) values($1,$2)',[b,'B'])
  assert.equal((await db.query('select * from stay_bookings')).rows.length,0)
  assert.equal((await db.query('delete from stay_properties where id=$1 returning id',[p])).rows.length,0)
  await assert.rejects(book('2027-01-01','2027-01-02'))
  await assert.rejects(db.query('select stay_admin_stats()'))
  assert.equal((await db.query('select * from stay_support')).rows.length,0)
  await assert.rejects(db.query('select stay_growth()'))
  await db.exec('reset role')
  const operator=crypto.randomUUID()
  await db.query('insert into auth.users values($1)',[operator])
  await db.query('insert into stay_admins values($1)',[operator])
  await login(operator)
  assert.equal((await db.query('select stay_admin_stats() as stats')).rows[0].stats.customers,2)
  assert.equal(Number((await db.query('select * from stay_growth()')).rows[0].businesses),2)
  assert.equal((await db.query("update stay_support set reply='Ελέγχθηκε',status='closed' where id=$1 returning id",[ticket])).rows.length,1)
  assert.equal((await db.query('select guest from stay_bookings')).rows.length,0)
  await db.exec('reset role')
  for(const [id,role] of [[manager,'manager'],[accountant,'accountant'],[cleaner,'cleaner']])await db.query('insert into workspace_members values($1,$2,$3)',[w,id,role])
  await db.query('update stay_cleanings set assignee=$1 where booking_id=$2',[cleaner,booking])
  await login(cleaner)
  assert.equal((await db.query('select * from stay_bookings')).rows.length,0)
  assert.equal((await db.query('update stay_cleanings set done=true returning booking_id')).rows.length,1)
  await login(accountant)
  await assert.rejects(book('2027-01-01','2027-01-02'))
  assert.equal((await db.query('select * from stay_bookings')).rows.length,2)
  await login(manager)
  await book('2027-01-01','2027-01-02')
  await assert.rejects(db.query('select stay_checkout_nonce($1,$2)',[w,'test']))
  await login(a)
  assert.deepEqual((await db.query('select name from workspaces')).rows,[{name:'A'}])
  await db.exec('reset role')
  await db.query("update workspaces set trial_end=now()-interval '1 day' where id=$1",[w])
  await login(a)
  await assert.rejects(book('2027-02-01','2027-02-02'))
  assert.equal((await db.query('select * from stay_bookings')).rows.length,3)
 }finally{await db.close()}
})
