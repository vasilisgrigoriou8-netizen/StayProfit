export function authErrorMessage(error: unknown, emailRequest = false) {
  const status = typeof error === 'object' && error !== null && 'status' in error
    && typeof error.status === 'number' ? error.status : undefined

  if (status === 429) return 'Έγιναν πολλές προσπάθειες. Περίμενε λίγο και δοκίμασε ξανά.'
  if (emailRequest && status !== undefined && status >= 500) {
    return 'Η υπηρεσία email απέτυχε. Έλεγξε στο Supabase τα Auth Logs και τις ρυθμίσεις SMTP.'
  }
  return 'Η ενέργεια δεν ολοκληρώθηκε. Έλεγξε τα στοιχεία και τη σύνδεση με την υπηρεσία.'
}
