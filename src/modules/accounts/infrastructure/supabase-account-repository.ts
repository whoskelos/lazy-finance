import type { SupabaseClient } from '@supabase/supabase-js'
import { fromDecimal, toDecimal } from '@/shared/money/money'
import type { Account, AccountDraft, AccountRepository, AccountType } from '../domain/account'

interface AccountRow {
  id: string
  name: string
  type: AccountType
  initial_balance: number
  archived_at: string | null
  resets_monthly: boolean
  created_at: string
}

const COLUMNS = 'id, name, type, initial_balance, archived_at, resets_monthly, created_at'

const toAccount = (row: AccountRow): Account => ({
  id: row.id,
  name: row.name,
  type: row.type,
  initialBalance: fromDecimal(row.initial_balance),
  isArchived: row.archived_at !== null,
  resetsMonthly: row.resets_monthly,
  createdAt: new Date(row.created_at),
})

const toRow = ({ name, type, initialBalance, resetsMonthly }: AccountDraft) => ({
  name,
  type,
  initial_balance: toDecimal(initialBalance),
  resets_monthly: resetsMonthly,
})

export function createSupabaseAccountRepository(client: SupabaseClient): AccountRepository {
  const table = () => client.from('accounts')

  async function change(id: string, changes: object) {
    const { data } = await table().update(changes).eq('id', id)
      .select(COLUMNS).single<AccountRow>().throwOnError()
    return toAccount(data)
  }

  return {
    async list() {
      const { data } = await table().select(COLUMNS).order('created_at')
        .overrideTypes<AccountRow[], { merge: false }>().throwOnError()
      return data.map(toAccount)
    },
    async create(draft) {
      const { data } = await table().insert(toRow(draft))
        .select(COLUMNS).single<AccountRow>().throwOnError()
      return toAccount(data)
    },
    update: (id, draft) => change(id, toRow(draft)),
    setArchived: (id, isArchived) =>
      change(id, { archived_at: isArchived ? new Date().toISOString() : null }),
  }
}
