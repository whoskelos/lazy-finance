import type { Cents } from '@/shared/money/money'

export type AccountType = 'savings' | 'investment' | 'cash' | 'leisure'

export interface AccountDraft {
  name: string
  type: AccountType
  initialBalance: Cents
  /** Starts every month from zero; the initial balance only counts in the month it was created. */
  resetsMonthly: boolean
}

export interface Account extends AccountDraft {
  id: string
  isArchived: boolean
  createdAt: Date
}

export interface AccountRepository {
  list(): Promise<Account[]>
  create(draft: AccountDraft): Promise<Account>
  update(id: string, draft: AccountDraft): Promise<Account>
  setArchived(id: string, isArchived: boolean): Promise<Account>
}
