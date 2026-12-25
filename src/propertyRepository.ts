import { properties as seedProperties } from './data'
import type { Property } from './types'

const STORAGE_KEY = 'stayprofit-properties'

export const propertyRepository = {
  getAll(): Property[] {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return seedProperties
    try { return JSON.parse(saved) as Property[] } catch { return seedProperties }
  },
  saveAll(properties: Property[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(properties)) },
}
