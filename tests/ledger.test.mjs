import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger} from '../src/ledger.ts'
const stay = {checkIn:'2026-12-10',checkOut:'2026-12-13',amount:450,commission:15,cleaning:35,paid:450}
const expense = {date:'2026-12-15',kind:'expense',cents:2000}
const december = b => ledger([b],[expense],'2026-12-01','2027-01-01',1)
test('three nights, paid in full, direct costs and manual expense',()=>{
  const r = december(stay)
  assert.deepEqual([r.sold,r.income,r.commission,r.expenses,r.profit,r.adr,Math.round(r.revpar),r.occupancy.toFixed(2)],[3,45000,6750,12250,32750,15000,1452,'9.68'])
})
test('editing and cancelling releases income and direct costs',()=>{
  assert.equal(december({...stay,amount:600}).profit,45500)
  assert.equal(december({...stay,cancelled:true}).profit,-2000)
})
test('month boundary excludes checkout night',()=>{
  const b={...stay,checkIn:'2026-12-30',checkOut:'2027-01-02'}
  assert.equal(december(b).income,30000)
  assert.equal(ledger([b],[],'2027-01-01','2027-02-01',1).income,15000)
})
