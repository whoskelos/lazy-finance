const EURO_MARKERS = /€|EUR/gi
const PLAIN_AMOUNT = /^\d+(?:[.,]\d{1,2})?$/
const GROUPED_AMOUNT = /^\d{1,3}(?:(?:\.\d{3})+,\d{1,2}|(?:,\d{3})+\.\d{1,2})$/

/**
 * Parses the localized amount sent by Shortcuts, such as "1.234,56 €".
 * Returns null when it is ambiguous or not in euros, so the user can review it.
 */
export function parseAmount(input: unknown): number | null {
  if (typeof input !== 'string' && typeof input !== 'number') return null

  const text = String(input).replace(EURO_MARKERS, '').replace(/\s/g, '')
  if (!PLAIN_AMOUNT.test(text) && !GROUPED_AMOUNT.test(text)) return null

  const [, integerPart, decimals = '0'] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(text)!
  const amount = Number(`${integerPart.replace(/[.,]/g, '')}.${decimals}`)
  return amount > 0 ? amount : null
}
