import { useState } from 'react'
import type { Booking, Property } from './types'
import { nights } from './ledger'
import {loadBlocks,saveBlocks,conflicts,readCalendar,type Block} from './blocks'

export type Slot = { propertyId:string; room:string; checkIn:string; checkOut:string }
export function offset(date:string, days:number) {
  return new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
}
type Props = { month:string; properties:Property[]; bookings:Booking[]; create:(slot:Slot)=>void; edit:(b:Booking)=>void; move:(b:Booking)=>void }
export default function Availability({month,properties,bookings,create,edit,move}:Props) {
  const [mode,setMode]=useState('month')
  const [day,setDay]=useState(1)
  const [message,setMessage]=useState('')
  const [blocks,setBlocks]=useState(loadBlocks)
  const [blockMode,setBlockMode]=useState(false)
  const [unit,setUnit]=useState('')
  const inventory=properties.flatMap(p=>p.units.map(u=>({id:u.id,propertyId:p.id,room:u.name})))
  const target=inventory.find(u=>u.id===unit)??inventory[0]
  function persist(next:Block[]){saveBlocks(next);setBlocks(next)}
  const length=new Date(+month.slice(0,4),+month.slice(5),0).getDate()
  const first=mode==='month'?1:Math.min(day,length)
  const dates=Array.from({length:Math.min(length-first+1,mode==='month'?length:mode==='week'?7:1)},(_,i)=>offset(month+'-01',first+i-1))
  const live=bookings.filter(b=>!b.cancelled)
  return <section className="panel"><h2>Διαθεσιμότητα μονάδων</h2><select aria-label="Προβολή ημερολογίου" value={mode} onChange={e=>setMode(e.target.value)}><option value="month">Μήνας</option><option value="week">Εβδομάδα</option><option value="day">Ημέρα</option></select>
    {mode!=='month'&&<label>Από ημέρα <input type="number" min="1" max={length} value={first} onChange={e=>setDay(Math.max(1,Math.min(length,+e.target.value)))}/></label>}
    <label><input type="checkbox" checked={blockMode} onChange={e=>setBlockMode(e.target.checked)}/> Κλικ για συντήρηση μίας ημέρας</label>
    <details><summary>Αρχεία διαθεσιμότητας ICS</summary><select aria-label="Μονάδα ICS" value={target?.id??''} onChange={e=>setUnit(e.target.value)}>{inventory.map(u=><option key={u.id} value={u.id}>{properties.find(p=>p.id===u.propertyId)?.name} · {u.room}</option>)}</select>
      <input type="file" accept=".ics" aria-label="Εισαγωγή ολοήμερων δεσμεύσεων" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value='';if(!file||!target)return
        try{const imported=readCalendar(await file.text(),{...target,checkIn:'',checkOut:''})
          const next=[...blocks]
          for(const row of imported){
            if(next.some(b=>b.id===row.id))continue
            if([...next,...live].some(b=>conflicts(b,row)))throw Error()
            next.push(row)
          }
          persist(next);setMessage('Νέες δεσμεύσεις: '+(next.length-blocks.length))
        }catch{setMessage('Μη έγκυρο αρχείο ή σύγκρουση ημερομηνιών. Δεν έγινε εισαγωγή.')}
      }}/>
      <button onClick={()=>{if(!target)return;const events=[...live,...blocks].filter(x=>x.propertyId===target.propertyId&&x.room===target.room).map(x=>['BEGIN:VEVENT','UID:'+encodeURIComponent(x.id)+'@stayprofit','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;VALUE=DATE:'+x.checkIn.replaceAll('-',''),'DTEND;VALUE=DATE:'+x.checkOut.replaceAll('-',''),'SUMMARY:Unavailable','END:VEVENT'].join('\r\n'));const url=URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//StayProfit//Calendar//EL',...events,'END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}));const a=document.createElement('a');a.href=url;a.download='availability.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Εξαγωγή ICS</button></details>
    <div className="table-wrap"><table><thead><tr><th>Μονάδα</th>{dates.map(d=><th key={d}>{d.slice(-2)}</th>)}</tr></thead><tbody>
      {properties.flatMap(p=>p.units.map(u=><tr key={u.id}><th>{p.name} · {u.name}</th>{dates.map(date=>{
        const stay=live.find(b=>b.propertyId===p.id&&b.room===u.name&&b.checkIn<=date&&date<b.checkOut)
        const slot={propertyId:p.id,room:u.name,checkIn:date,checkOut:offset(date,1)}
        const block=blocks.find(b=>conflicts(b,slot))
        return <td key={date} onDragOver={e=>e.preventDefault()} onDrop={e=>{
          e.preventDefault(); const b=live.find(x=>x.id===e.dataTransfer.getData('text/plain'))
          if(!b)return
          const next={...b,...slot,unitId:u.id,checkOut:offset(date,nights(b.checkIn,b.checkOut))}
          if(blocks.some(x=>conflicts(x,next))){setMessage('Υπάρχει δέσμευση.');return}
          if(live.some(x=>x.id!==b.id&&x.propertyId===p.id&&x.room===u.name&&x.checkIn<next.checkOut&&next.checkIn<x.checkOut)){setMessage('Η μονάδα δεν είναι διαθέσιμη.');return}
          move(next);setMessage('Η κράτηση μεταφέρθηκε.')
        }}><button draggable={!!stay} onDragStart={e=>stay&&e.dataTransfer.setData('text/plain',stay.id)} title={date+' · '+(stay?.guest??block?.reason??'Διαθέσιμο')} onClick={()=>{
          if(stay)edit(stay)
          else if(block){if(confirm('Άρση δέσμευσης;'))persist(blocks.filter(b=>b.id!==block.id))}
          else if(blockMode)persist([...blocks,{...slot,id:crypto.randomUUID(),reason:'Συντήρηση'}])
          else create(slot)
        }} style={{background:stay?'#d1fae5':block?'#ffebc4':'#fff'}}>{stay?.guest??block?.reason??'+'}</button></td>
      })}</tr>))}
    </tbody></table></div><p role="status">{message}</p></section>
}
