import type { Booking, Expense, Property } from './types'

export const properties: Property[] = [
  { id: 'villa-ariadne', name: 'Villa Ariadne', location: 'Ηράκλειο, Κρήτη', color: '#0f9f6e', initials: 'VA', type: 'Villa', country: 'Ελλάδα', city: 'Ηράκλειο', address: 'Αγίου Τίτου 18', units: [{ id: 'unit-villa-1', name: 'Villa', maxGuests: 8 }], baseNightlyRate: 230, cleaningCost: 65, bookingCommission: 15, airbnbCommission: 3, monthlyFixedCosts: 820, imageUrl: '', description: 'Ιδιωτική βίλα με πισίνα και θέα στην πόλη.', notes: 'Check-in μετά τις 15:00.', status: 'active', createdAt: '2026-01-15' },
  { id: 'sea-breeze', name: 'Sea Breeze Suites', location: 'Αμμουδάρα, Κρήτη', color: '#3b82f6', initials: 'SB', type: 'Rooms', country: 'Ελλάδα', city: 'Αμμουδάρα', address: 'Παπανδρέου 42', units: [{ id: 'unit-sea-1', name: 'Suite 1', maxGuests: 3 }, { id: 'unit-sea-2', name: 'Suite 2', maxGuests: 3 }], baseNightlyRate: 170, cleaningCost: 35, bookingCommission: 15, airbnbCommission: 3, monthlyFixedCosts: 540, imageUrl: '', description: 'Φωτεινές σουίτες κοντά στη θάλασσα.', notes: '', status: 'active', createdAt: '2026-02-04' },
  { id: 'old-town', name: 'Old Town Loft', location: 'Κέντρο Ηρακλείου', color: '#f59e0b', initials: 'OT', type: 'Apartment', country: 'Ελλάδα', city: 'Ηράκλειο', address: '1866 7', units: [{ id: 'unit-old-1', name: 'Loft', maxGuests: 4 }], baseNightlyRate: 135, cleaningCost: 28, bookingCommission: 15, airbnbCommission: 3, monthlyFixedCosts: 390, imageUrl: '', description: 'Minimal loft στην καρδιά της παλιάς πόλης.', notes: 'Self check-in με κωδικό.', status: 'active', createdAt: '2026-03-10' },
]

export const demoBookings: Booking[] = [
  { id: 'b-1', guest: 'Ελένη Παπαδοπούλου', propertyId: 'villa-ariadne', room: 'Villa', checkIn: '2026-12-05', checkOut: '2026-12-09', amount: 920, status: 'completed' },
  { id: 'b-2', guest: 'James Wilson', propertyId: 'sea-breeze', room: 'Suite 2', checkIn: '2026-12-14', checkOut: '2026-12-18', amount: 680, status: 'confirmed' },
  { id: 'b-3', guest: 'Sofia Martinez', propertyId: 'old-town', room: 'Loft', checkIn: '2026-12-17', checkOut: '2026-12-21', amount: 540, status: 'confirmed' },
  { id: 'b-4', guest: 'Νίκος Αντωνίου', propertyId: 'villa-ariadne', room: 'Villa', checkIn: '2026-12-22', checkOut: '2026-12-27', amount: 1_150, status: 'pending' },
  { id: 'b-5', guest: 'Olivia Brown', propertyId: 'sea-breeze', room: 'Suite 1', checkIn: '2026-12-02', checkOut: '2026-12-06', amount: 560, status: 'completed' },
  { id: 'b-6', guest: 'Γιώργος Κωνσταντίνου', propertyId: 'old-town', room: 'Loft', checkIn: '2026-11-28', checkOut: '2026-12-02', amount: 470, status: 'completed' },
]

export const monthlyExpenses: Expense[] = [
  { month: 'Ιούλ', amount: 2200 }, { month: 'Αύγ', amount: 2500 }, { month: 'Σεπ', amount: 2050 },
  { month: 'Οκτ', amount: 1840 }, { month: 'Νοέ', amount: 1620 }, { month: 'Δεκ', amount: 1780 },
]
