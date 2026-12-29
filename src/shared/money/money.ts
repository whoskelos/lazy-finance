/** Integer euro cents. Avoids floating-point errors when adding amounts. */
export type Cents = number

const euroFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
})
const inputFormatter = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  useGrouping: false,
})

export function formatEuros(cents: Cents): string {
  return euroFormatter.format(cents / 100)
}

/** Formats an amount for an editable field, without the currency symbol. */
export function formatEurosInput(cents: Cents): string {
  return inputFormatter.format(cents / 100)
}

/**
 * Reads an amount typed by the user, or returns null when it is not valid.
 * Accepts a comma or a dot for decimals; a dot before three digits groups thousands.
 */
export function parseEuros(text: string): Cents | null {
  const match = /^(-?)(\d{1,10}|\d{1,3}(?:\.\d{3}){1,3})(?:[.,](\d{1,2}))?$/.exec(
    text.replace(/[\s€]/g, ''),
  )
  if (!match) return null

  const [, sign, euros, decimals = ''] = match
  const cents = Number(euros.replaceAll('.', '')) * 100 + Number(decimals.padEnd(2, '0'))
  return sign && cents ? -cents : cents
}

/** The database stores euros as decimals. */
export function fromDecimal(euros: number): Cents {
  return Math.round(euros * 100)
}

export function toDecimal(cents: Cents): number {
  return cents / 100
}
