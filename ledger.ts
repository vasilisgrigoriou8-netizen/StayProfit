import type { Booking } from './types'

export type Movement = { id: string; propertyId: string; date: string; category: string; cents: number; kind: 'income' | 'expense' }
export const nights = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 86400000
export function ledger(bookings: Booking[], movements: Movement[], start: string, end: string, units: number) {
  let revenue = 0, commission = 0, cleaning = 0, sold = 0
  for (const b of bookings) {
    if (b.cancelled || b.checkIn >= end || b.checkOut <= start) continue
    const duration = nights(b.checkIn, b.checkOut)
    if (!(duration > 0)) continue
    const from = Math.max(0, nights(b.checkIn, start))
    const to = Math.min(duration, nights(b.checkIn, end))
    const share = (cents: number) => Math.round(cents * to / duration) - Math.round(cents * from / duration)
    sold += to - from
    revenue += share(Math.round(b.amount * 100))
    commission += share(Math.round(b.amount * (b.commission ?? 0)))
    if (to === duration) cleaning += Math.round((b.cleaning ?? 0) * 100)
  }
  const rows = movements.filter(m => m.date >= start && m.date < end)
  const total = (kind: Movement['kind']) => rows.filter(m => m.kind === kind).reduce((s,m) => s + m.cents,0)
  const expenses = commission + cleaning + total('expense')
  const capacity = units * nights(start,end)
  const income = revenue + total('income')
  return { revenue, income, expenses, commission, cleaning, profit: income - expenses, sold,
    occupancy: capacity ? sold / capacity * 100 : null, adr: sold ? revenue / sold : null,
    revpar: capacity ? revenue / capacity : null }
}
