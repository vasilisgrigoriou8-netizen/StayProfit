export type BookingStatus = 'confirmed' | 'pending' | 'completed'

export type Property = {
  id: string
  name: string
  location: string
  color: string
  initials: string
  type: PropertyType
  country: string
  city: string
  address: string
  units: PropertyUnit[]
  baseNightlyRate: number
  cleaningCost: number
  bookingCommission: number
  airbnbCommission: number
  monthlyFixedCosts: number
  imageUrl: string
  description: string
  notes: string
  status: PropertyStatus
  createdAt: string
}

export type PropertyType = 'Villa' | 'Apartment' | 'Studio' | 'Hotel' | 'Rooms' | 'Other'
export type PropertyStatus = 'active' | 'inactive'
export type PropertyUnit = { id: string; name: string; maxGuests: number }

export type Booking = {
  cancelled?: boolean
  commission?: number
  cleaning?: number
  paid?: number
  rate?: number
  discount?: number
  unitId?: string
  id: string
  guest: string
  propertyId: string
  room: string
  checkIn: string
  checkOut: string
  amount: number
  status: BookingStatus
}

export type Expense = { month: string; amount: number }
