import type { SupabaseClient } from '@supabase/supabase-js'
import { fromDecimal, toDecimal } from '@/shared/money/money'
import type {
  ConfirmedTransaction,
  PendingTransaction,
  Transaction,
  TransactionRepository,
} from '../domain/transaction'

interface TransactionRowBase {
  id: string
  type: Transaction['type']
  amount: number
  merchant: string | null
  note: string | null
  source: Transaction['source']
  occurred_at: string
}
interface PendingRow extends TransactionRowBase {
  status: 'pending'
  account_id: string | null
  suggested_category_id: string | null
}
interface ConfirmedRow extends TransactionRowBase {
  status: 'confirmed'
  account_id: string
  category_id: string
}

const COLUMNS =
  'id, status, type, amount, account_id, category_id, suggested_category_id, merchant, note, source, occurred_at'

const PAGE_SIZE = 1000

const toBase = (row: TransactionRowBase) => ({
  id: row.id,
  type: row.type,
  amount: fromDecimal(row.amount),
  merchant: row.merchant,
  note: row.note,
  source: row.source,
  occurredAt: new Date(row.occurred_at),
})

const toPending = (row: PendingRow): PendingTransaction => ({
  ...toBase(row),
  status: 'pending',
  accountId: row.account_id,
  suggestedCategoryId: row.suggested_category_id,
})

const toConfirmed = (row: ConfirmedRow): ConfirmedTransaction => ({
  ...toBase(row),
  status: 'confirmed',
  accountId: row.account_id,
  categoryId: row.category_id,
})

export function createSupabaseTransactionRepository(client: SupabaseClient): TransactionRepository {
  return {
    async netSince(from) {
      const rows: { account_id: string | null, type: Transaction['type'], amount: number }[] = []
      // The API caps the rows of one response, so read until a page comes short.
      for (;;) {
        const { data } = await client.from('transactions').select('account_id, type, amount')
          .gte('occurred_at', from.toISOString()).order('id')
          .range(rows.length, rows.length + PAGE_SIZE - 1)
          .overrideTypes<typeof rows, { merge: false }>().throwOnError()
        rows.push(...data)
        if (data.length < PAGE_SIZE) break
      }
      return rows.map((row) => ({
        accountId: row.account_id,
        balance: fromDecimal(row.type === 'income' ? row.amount : -row.amount),
      }))
    },

    async balances() {
      const { data } = await client.rpc('account_balances').throwOnError()
      return (data as { account_id: string | null, balance: number }[]).map((row) => ({ accountId: row.account_id, balance: fromDecimal(row.balance) }))
    },

    async listBetween(from, to) {
      const { data } = await client.from('transactions').select(COLUMNS)
        .gte('occurred_at', from.toISOString()).lt('occurred_at', to.toISOString())
        .order('occurred_at', { ascending: false })
        .overrideTypes<(PendingRow | ConfirmedRow)[], { merge: false }>().throwOnError()
      return data.map((row) => row.status === 'pending' ? toPending(row) : toConfirmed(row))
    },

    async listPending() {
      const { data } = await client.from('transactions').select(COLUMNS)
        .eq('status', 'pending').order('occurred_at', { ascending: true })
        .overrideTypes<PendingRow[], { merge: false }>().throwOnError()
      return data.map(toPending)
    },

    async addManual({ type, amount, accountId, categoryId, note, occurredAt }) {
      const { data } = await client.from('transactions').insert({
        status: 'confirmed',
        source: 'manual',
        type,
        amount: toDecimal(amount),
        account_id: accountId,
        category_id: categoryId,
        note,
        occurred_at: occurredAt.toISOString(),
      }).select(COLUMNS).single<ConfirmedRow>().throwOnError()
      return toConfirmed(data)
    },

    async confirm(pending, { amount, accountId, categoryId, note }) {
      // Saved first, even when empty, so a retry replaces what a failed try left.
      await client.from('transactions').update({ note }).eq('id', pending.id).throwOnError()
      // The function also remembers the category of the merchant.
      await client.rpc('confirm_transaction', {
        p_id: pending.id, p_amount: toDecimal(amount), p_account_id: accountId, p_category_id: categoryId,
      }).throwOnError()
      const { id, type, merchant, source, occurredAt } = pending
      return { id, type, merchant, source, occurredAt, status: 'confirmed', amount, accountId, categoryId, note }
    },

    async update(id, { amount, accountId, categoryId, note, occurredAt }) {
      const { data } = await client.from('transactions').update({
        amount: toDecimal(amount),
        account_id: accountId,
        category_id: categoryId,
        note,
        occurred_at: occurredAt.toISOString(),
      }).eq('id', id).select(COLUMNS).single<ConfirmedRow>().throwOnError()
      return toConfirmed(data)
    },

    async remove(id) {
      await client.from('transactions').delete().eq('id', id).throwOnError()
    },
  }
}
