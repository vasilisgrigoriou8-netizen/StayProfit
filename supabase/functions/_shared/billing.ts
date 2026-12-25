import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (key:string) => Deno.env.get(key) ?? ''
const catalog = { Starter:990, Professional:1990, Business:3990, Premium:6990 }
const prices = Object.entries(catalog).flatMap(([plan,cents]) => ['monthly','annual'].map(period => ({
  plan, period, id:env('PRICE_'+plan.toUpperCase()+'_'+period.toUpperCase()),
  cents:period==='monthly'?cents:Math.round(cents*12*.8)
})))
function lookupKey(plan:string, period:string) {
  return 'stayprofit_'+plan.toLowerCase()+'_'+period+'_v1'
}

async function resolvePrice(stripe:Stripe, price:typeof prices[number]) {
  if(price.id)return price.id
  const key=lookupKey(price.plan,price.period)
  const existing=await stripe.prices.list({active:true,lookup_keys:[key],limit:1})
  if(existing.data[0])return existing.data[0].id
  const productId='stayprofit_'+price.plan.toLowerCase()
  try {
    await stripe.products.retrieve(productId)
  } catch(error) {
    if(!(error instanceof Stripe.errors.StripeInvalidRequestError)||error.code!=='resource_missing')throw error
    await stripe.products.create({id:productId,name:'StayProfit '+price.plan},{idempotencyKey:productId})
  }
  const created=await stripe.prices.create({product:productId,lookup_key:key,currency:'eur',
    unit_amount:price.cents,recurring:{interval:price.period==='annual'?'year':'month'}},{idempotencyKey:key})
  return created.id
}
const origin=env('APP_ORIGIN')
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors})
type Endpoint = 'legacy' | 'checkout' | 'webhook' | 'portal'
export function serveBilling(endpoint: Endpoint) {
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors})
  if(req.method!=='POST')return reply({},405)
  const secret=env('STRIPE_SECRET_KEY')
  if(!secret.startsWith('sk_test_')||!origin)return reply({error:'Billing sandbox not configured'},503)
  const stripe=new Stripe(secret,{httpClient:Stripe.createFetchHttpClient()})
  const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false}})
  async function syncSubscription(customer:string, subId:string) {
      const sub=await stripe.subscriptions.retrieve(subId,{expand:['latest_invoice']})
      const item=sub.items.data[0], price=prices.find(p=>p.id===item?.price.id || (!p.id && lookupKey(p.plan,p.period)===item?.price.lookup_key))
      if(sub.customer!==customer||sub.livemode||!price||item.price.currency!=='eur'||item.price.unit_amount!==price.cents||sub.items.data.length!==1)return false
      const invoice=sub.latest_invoice as Stripe.Invoice|null
      const paid=invoice?.paid && invoice.subscription===sub.id && invoice.customer===sub.customer && invoice.currency==='eur' &&
        invoice.lines.data.some(line=>line.price?.id===item.price.id && line.period.end===sub.current_period_end && line.amount>0)
      const update={subscription:sub.id,status:sub.status,price_id:item.price.id,monthly_cents:Math.round(price.cents/(price.period==='annual'?12:1)),
        ...(paid?{paid_until:new Date(sub.current_period_end*1000).toISOString()}:{})}
      const {error}=await db.from('stay_billing').update(update).eq('customer',customer).or('subscription.is.null,subscription.eq.'+sub.id)
      if(error)throw error
      return true
  }
  try{
    const signature=req.headers.get('stripe-signature')
    if(endpoint==='webhook'&&!signature)return reply({},400)
    if(signature && (endpoint==='webhook'||endpoint==='legacy')){
      let event:Stripe.Event
      try{event=await stripe.webhooks.constructEventAsync(await req.text(),signature,env('STRIPE_WEBHOOK_SECRET'),undefined,Stripe.createSubtleCryptoProvider())}catch{return reply({},400)}
      if(event.livemode)return reply({},400)
      const seen=await db.from('stay_stripe_events').select('id').eq('id',event.id).maybeSingle()
      if(seen.error)throw seen.error
      if(seen.data)return reply({received:true})
      const object=event.data.object as {customer?:string;subscription?:string;id:string}
      const subId=event.type.startsWith('customer.subscription.')?object.id:object.subscription
      if(!object.customer||!subId)return reply({ignored:true})
      if(!await syncSubscription(object.customer,subId))return reply({ignored:true})
      const recorded=await db.from('stay_stripe_events').upsert({id:event.id},{ignoreDuplicates:true})
      if(recorded.error)throw recorded.error
      return reply({received:true})
    }
    const token=req.headers.get('authorization')?.replace(/^Bearer /i,'')
    if(!token)return reply({},401)
    const {data:{user}}=await db.auth.getUser(token)
    if(!user?.email_confirmed_at)return reply({},401)
    const body=await req.json()
    if(endpoint==='checkout' && body.action!=='checkout')return reply({},400)
    if(endpoint==='portal' && !['history','portal'].includes(body.action))return reply({},400)
    const {data:w}=await db.from('workspaces').select('id').eq('id',body.workspace).eq('owner_id',user.id).maybeSingle()
    if(!w)return reply({},403)
    let {data:billing,error}=await db.from('stay_billing').select('*').eq('workspace_id',w.id).maybeSingle()
    if(error)throw error
    if(!billing){
      const customer=await stripe.customers.create({metadata:{workspace:w.id}},{idempotencyKey:'customer:'+w.id})
      const result=await db.from('stay_billing').upsert({workspace_id:w.id,customer:customer.id},{ignoreDuplicates:true})
      if(result.error)throw result.error
      const persisted=await db.from('stay_billing').select('*').eq('workspace_id',w.id).single()
      if(persisted.error)throw persisted.error
      billing=persisted.data
    }
    const customer=billing!.customer
    if(body.action==='history'){
      // Recover a paid subscription if its webhook has not reached this workspace yet.
      if(!billing?.subscription){
        const active=await stripe.subscriptions.list({customer,status:'active',limit:2})
        if(active.data.length===1)await syncSubscription(customer,active.data[0].id)
      }
      const invoices=await stripe.invoices.list({customer,limit:24})
      return reply({invoices:invoices.data.map(i=>({id:i.id,amount:i.amount_paid,status:i.status,url:i.hosted_invoice_url}))})
    }
    if(body.action==='portal'){
      const portal=await stripe.billingPortal.sessions.create({customer,return_url:origin+'/app'})
      return reply({url:portal.url})
    }
    const selected=prices.find(p=>p.plan===body.plan&&p.period===body.period)
    if(body.action!=='checkout'||!selected)return reply({},400)
    const price={...selected,id:await resolvePrice(stripe,selected)}
    const subscriptions=await stripe.subscriptions.list({customer,status:'all'})
    if(subscriptions.data.some(s=>!['canceled','incomplete_expired'].includes(s.status)))return reply({error:'Use portal'},409)
    const configured=await stripe.prices.retrieve(price.id)
    if(configured.livemode||configured.currency!=='eur'||configured.unit_amount!==price.cents||configured.recurring?.interval!==(price.period==='annual'?'year':'month')||configured.recurring.interval_count!==1)return reply({},503)
    const open=await stripe.checkout.sessions.list({customer,status:'open',limit:1})
    if(open.data.length)return open.data[0].metadata?.price===price.id?reply({url:open.data[0].url}):reply({error:'Checkout already open'},409)
    const attempt=await db.rpc('stay_checkout_nonce',{w:w.id,p:price.id})
    if(attempt.error)return reply({error:'Checkout unavailable'},409)
    const session=await stripe.checkout.sessions.create({mode:'subscription',customer,line_items:[{price:price.id,quantity:1}],metadata:{price:price.id},
      billing_address_collection:'required',tax_id_collection:{enabled:true},customer_update:{name:'auto',address:'auto'},
      success_url:origin+'/app?billing=pending',cancel_url:origin+'/app?billing=cancelled'},
      {idempotencyKey:'checkout:'+attempt.data})
    return reply({url:session.url})
  }catch{return reply({error:'Η ενέργεια δεν ολοκληρώθηκε.'},502)}
})
}
