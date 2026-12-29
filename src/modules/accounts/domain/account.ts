import type { Cents } from '@/shared/money/money'

export type AccountType = 'savings' | 'investment' | 'cash' | 'leisure'

export interface AccountDraft {
  name: string
  type: AccountType
  initialBalance: Cents
}

export interface Account extends AccountDraft {
  id: string
  isArchived: boolean
}

export interface AccountRepository {
  list(): Promise<Account[]>
  create(draft: AccountDraft): Promise<Account>
  update(id: string, draft: AccountDraft): Promise<Account>
  setArchived(id: string, isArchived: boolean): Promise<Account>
}
