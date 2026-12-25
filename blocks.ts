import type {Slot} from './Availability'
export type Block = Slot & {id:string; reason:string}
const key='stayprofit-demo:blocks'
export const loadBlocks=():Block[]=>JSON.parse(localStorage.getItem(key)??'[]')
export const saveBlocks=(rows:Block[])=>localStorage.setItem(key,JSON.stringify(rows))
export const conflicts=(a:Slot,b:Slot)=>a.propertyId===b.propertyId&&a.room===b.room&&a.checkIn<b.checkOut&&a.checkOut>b.checkIn
export function readCalendar(text:string,slot:Slot):Block[] {
  const events=text.replace(/\r?\n[ \t]/g,'').split('BEGIN:VEVENT').slice(1)
  if(!events.length) throw Error()
  return events.map(event=>{
    const date=(key:string)=>{
      const m=event.match(new RegExp('^'+key+'(?:;VALUE=DATE)?:([0-9]{4})([0-9]{2})([0-9]{2})\\r?$','m'))
      if(!m)throw Error()
      const value=m[1]+'-'+m[2]+'-'+m[3]
      if(new Date(value).toISOString().slice(0,10)!==value)throw Error()
      return value
    }
    const checkIn=date('DTSTART'),checkOut=date('DTEND'),uid=event.match(/^UID:(.+)$/m)?.[1].trim()
    if(!uid||checkOut<=checkIn)throw Error()
    return {...slot,checkIn,checkOut,id:'ics:'+slot.propertyId+':'+slot.room+':'+uid,reason:'Δέσμευση ICS'}
  })
}
