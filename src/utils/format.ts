export function formatCurrency(amount: number, currency: 'PHP' | 'USD' = 'PHP'): string {
  return new Intl.NumberFormat(currency === 'PHP' ? 'en-PH' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatSignedCurrency(amount: number, type: 'credit' | 'debit'): string {
  const formatted = formatCurrency(Math.abs(amount))
  return type === 'credit' ? `+ ${formatted}` : `- ${formatted}`
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  const first = parts[0] ?? ''
  const last = parts[parts.length - 1] ?? first
  if (parts.length === 1) return first.charAt(0).toUpperCase()
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
}

export function firstName(name: string): string {
  const value = name.trim().split(/\s+/)[0]
  return value || 'there'
}

export function fullNameFromParts(first: string, last: string): string {
  return [first, last]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ')
}

export function formatDateTime24(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day} ${hours}:${minutes}`
}

export function formatReferenceNo(id: string | number, prefix = 'NTF'): string {
  const numeric = String(id).replace(/\D/g, '')
  if (!numeric) return `${prefix}-${id}`
  return `${prefix}-${numeric.padStart(6, '0')}`
}
