import type { AccountType } from '../domain/account'

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  leisure: 'Ocio',
  savings: 'Ahorro',
  investment: 'Inversión',
  cash: 'Efectivo',
}
