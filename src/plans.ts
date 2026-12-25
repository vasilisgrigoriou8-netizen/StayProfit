export const plans = [
  { name: 'Starter', monthlyCents: 990, limit: 1, features: 'Κρατήσεις, ημερολόγιο και βασικά οικονομικά' },
  { name: 'Professional', monthlyCents: 1990, limit: 5, features: 'Αναφορές, εξαγωγές και αναλύσεις' },
  { name: 'Business', monthlyCents: 3990, limit: 20, features: 'Συνεργάτες, εργασίες και προηγμένα στατιστικά' },
  { name: 'Premium', monthlyCents: 6990, limit: null, features: 'Προσαρμοσμένες αναφορές' },
] as const

export function annualCents(monthlyCents: number) {
  return Math.round(monthlyCents * 12 * 80 / 100)
}
