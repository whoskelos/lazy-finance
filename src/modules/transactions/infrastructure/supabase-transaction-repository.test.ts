import { expect, it } from 'vitest'
import { fakeSupabase } from '@/app/testing/fake-supabase'
import { createSupabaseTransactionRepository } from './supabase-transaction-repository'

const occurredAt = new Date('2026-12-29T11:00:00.000Z')
const row = {
  id: 't1', status: 'confirmed', type: 'expense', amount: 12.5, account_id: 'a1', category_id: 'c1',
  suggested_category_id: null, merchant: null, note: null, source: 'manual',
  occurred_at: '2026-12-29T11:00:00+00:00',
}

it('stores a manual movement as confirmed', async () => {
  const { client, requests } = fakeSupabase(row)
  const transaction = await createSupabaseTransactionRepository(client)
    .addManual({
      type: 'expense', amount: 1250, accountId: 'a1', categoryId: 'c1', note: 'Regalo', occurredAt,
    })

  expect(requests[0].body).toEqual({
    status: 'confirmed', source: 'manual', type: 'expense', amount: 12.5,
    account_id: 'a1', category_id: 'c1', note: 'Regalo', occurred_at: '2026-12-29T11:00:00.000Z',
  })
  expect(transaction).toMatchObject({ id: 't1', status: 'confirmed', amount: 1250, categoryId: 'c1', occurredAt })
})

it('lists a period, newest first, including pending payments without an account', async () => {
  const { client, requests } = fakeSupabase([
    { ...row, status: 'pending', account_id: null, category_id: null, suggested_category_id: 'c1' },
  ])
  const [pending] = await createSupabaseTransactionRepository(client)
    .listBetween(new Date('2026-12-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z'))

  const query = requests[0].url.searchParams
  expect(query.getAll('occurred_at')).toEqual(['gte.2026-12-01T00:00:00.000Z', 'lt.2027-01-01T00:00:00.000Z'])
  expect(query.get('order')).toBe('occurred_at.desc')
  expect(pending).toMatchObject({ status: 'pending', accountId: null, suggestedCategoryId: 'c1' })
})

it('updates only the editable fields of one movement', async () => {
  const { client, requests } = fakeSupabase({ ...row, amount: 25 })
  const updated = await createSupabaseTransactionRepository(client).update('t1', {
    type: 'expense', amount: 2500, accountId: 'a1', categoryId: 'c1', note: null, occurredAt,
  })

  expect(requests[0].method).toBe('PATCH')
  expect(requests[0].url.searchParams.get('id')).toBe('eq.t1')
  expect(requests[0].body).toEqual({
    amount: 25, account_id: 'a1', category_id: 'c1', note: null, occurred_at: '2026-12-29T11:00:00.000Z',
  })
  expect(updated.amount).toBe(2500)
})

it('removes one movement', async () => {
  const { client, requests } = fakeSupabase(null)
  await createSupabaseTransactionRepository(client).remove('t1')

  expect(requests[0].method).toBe('DELETE')
  expect(requests[0].url.searchParams.get('id')).toBe('eq.t1')
})

it('reads the balance of each account', async () => {
  const { client, requests } = fakeSupabase([{ account_id: 'a1', balance: 747.12 }])
  const balances = await createSupabaseTransactionRepository(client).balances()

  expect(requests[0].url.pathname).toBe('/rest/v1/rpc/account_balances')
  expect(balances).toEqual([{ accountId: 'a1', balance: 74712 }])
})

it('reads the movements since a date as signed amounts', async () => {
  const { client, requests } = fakeSupabase([
    { account_id: 'a1', type: 'expense', amount: 10 },
    { account_id: null, type: 'income', amount: 2.5 },
  ])
  const net = await createSupabaseTransactionRepository(client).netSince(new Date('2026-12-01T00:00:00Z'))

  expect(requests).toHaveLength(1)
  expect(requests[0].url.searchParams.get('occurred_at')).toBe('gte.2026-12-01T00:00:00.000Z')
  expect(net).toEqual([{ accountId: 'a1', balance: -1000 }, { accountId: null, balance: 250 }])
})

it('confirms through the database function, so the merchant is remembered', async () => {
  const { client, requests } = fakeSupabase(null)
  const pending = {
    id: 'p1', status: 'pending', type: 'expense', amount: 0, accountId: null, suggestedCategoryId: null,
    merchant: 'Panadería', note: null, source: 'applepay', occurredAt: new Date(),
  } as const

  const confirmed = await createSupabaseTransactionRepository(client)
    .confirm(pending, { amount: 135, accountId: 'a1', categoryId: 'c1', note: null })

  // An empty concept is written too: an earlier failed try may have saved one.
  expect(requests[0].body).toEqual({ note: null })
  expect(requests[1].url.pathname).toBe('/rest/v1/rpc/confirm_transaction')
  expect(requests[1].body).toEqual({ p_id: 'p1', p_amount: 1.35, p_account_id: 'a1', p_category_id: 'c1' })
  expect(confirmed).toMatchObject({ status: 'confirmed', amount: 135, accountId: 'a1', categoryId: 'c1' })
})

it('saves the concept before confirming', async () => {
  const { client, requests } = fakeSupabase(null)

  await createSupabaseTransactionRepository(client).confirm({
    id: 'p1', status: 'pending', type: 'expense', amount: 135, accountId: null, suggestedCategoryId: null,
    merchant: null, note: null, source: 'applepay', occurredAt: new Date(),
  }, { amount: 135, accountId: 'a1', categoryId: 'c1', note: 'Pan' })

  expect(requests.map(({ method }) => method)).toEqual(['PATCH', 'POST'])
  expect(requests[0].body).toEqual({ note: 'Pan' })
})

it('lists every unconfirmed payment, oldest first, whatever its month', async () => {
  const { client, requests } = fakeSupabase([])

  await createSupabaseTransactionRepository(client).listPending()

  expect(requests[0].url.searchParams.get('status')).toBe('eq.pending')
  expect(requests[0].url.searchParams.get('order')).toBe('occurred_at.asc')
  expect(requests[0].url.searchParams.get('occurred_at')).toBeNull()
})

it('stores a refund as an expense that gives money back', async () => {
  const row = {
    id: 'r1', status: 'confirmed', type: 'expense', is_refund: true, amount: 5, account_id: 'a1',
    category_id: 'c1', merchant: null, note: null, source: 'manual', occurred_at: '2026-12-01T10:00:00Z',
  }
  const { client, requests } = fakeSupabase(row)

  const added = await createSupabaseTransactionRepository(client).addManual({
    type: 'expense', isRefund: true, amount: 500, accountId: 'a1', categoryId: 'c1', note: null,
    occurredAt: new Date('2026-12-01T10:00:00Z'),
  })

  expect(requests[0].body).toMatchObject({ type: 'expense', is_refund: true })
  expect(requests[0].url.searchParams.get('select')).toContain('is_refund')
  expect(added.isRefund).toBe(true)
})

it('counts a later refund as money in when reading what changed since a month', async () => {
  const { client, requests } = fakeSupabase([{ account_id: 'a1', type: 'expense', is_refund: true, amount: 5 }])

  const net = await createSupabaseTransactionRepository(client).netSince(new Date('2026-12-01T00:00:00Z'))

  expect(requests[0].url.searchParams.get('select')).toContain('is_refund')
  expect(net).toEqual([{ accountId: 'a1', balance: 500 }])
})

it('asks the server whether a payment was confirmed', async () => {
  const { client, requests } = fakeSupabase([])

  await expect(createSupabaseTransactionRepository(client).isConfirmed('p1')).resolves.toBe(false)

  expect(requests[0].url.searchParams.get('id')).toBe('eq.p1')
  expect(requests[0].url.searchParams.get('status')).toBe('eq.confirmed')
})
