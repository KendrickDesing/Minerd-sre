export const SCHOOL_TIME_ZONE = 'America/Santo_Domingo'

export function today(now = new Date(), timeZone = SCHOOL_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function formatDate(value, locale = 'es-DO', timeZone = SCHOOL_TIME_ZONE) {
  if (!value) return '—'

  const isDateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  const date = new Date(isDateOnly ? `${value}T00:00:00.000Z` : value)
  if (Number.isNaN(date.getTime())) return String(value)

  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: isDateOnly ? 'UTC' : timeZone,
  }).format(date)
}
