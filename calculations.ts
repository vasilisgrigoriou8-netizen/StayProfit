import type { Booking, Property } from './types'
import { monthlyExpenses } from './data'

const monthLabels = ['Ιούλ', 'Αύγ', 'Σεπ', 'Οκτ', 'Νοέ', 'Δεκ']
const monthKeys = ['07', '08', '09', '10', '11', '12']

export const calculateMetrics = (bookings: Booking[], properties: Property[]) => {
  const totalRevenue = bookings.reduce((sum, booking) => sum + booking.amount, 0)
  const totalExpenses = monthlyExpenses[monthlyExpenses.length - 1].amount
  const nightsBooked = bookings.reduce((sum, booking) => sum + Math.max(1, (new Date(booking.checkOut).getTime() - new Date(booking.checkIn).getTime()) / 86_400_000), 0)
  const roomNights = properties.length * 31
  return { totalRevenue, totalExpenses, result: totalRevenue - totalExpenses, occupancy: Math.round((nightsBooked / roomNights) * 100) }
}

export const buildChartData = (bookings: Booking[]) => monthLabels.map((month, index) => ({
  month,
  έσοδα: bookings.filter((booking) => booking.checkIn.slice(5, 7) === monthKeys[index]).reduce((sum, booking) => sum + booking.amount, 0),
  έξοδα: monthlyExpenses[index].amount,
}))

export const propertyPerformance = (bookings: Booking[], properties: Property[]) => properties.map((property) => ({
  ...property,
  revenue: bookings.filter((booking) => booking.propertyId === property.id).reduce((sum, booking) => sum + booking.amount, 0),
})).sort((a, b) => b.revenue - a.revenue)

export const hasOverlap = (candidate: Booking, bookings: Booking[]) => bookings.some((booking) => booking.id !== candidate.id && booking.propertyId === candidate.propertyId && booking.room === candidate.room && candidate.checkIn < booking.checkOut && candidate.checkOut > booking.checkIn)
