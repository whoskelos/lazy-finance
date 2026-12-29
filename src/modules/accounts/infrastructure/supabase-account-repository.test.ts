import { expect, it } from 'vitest'
import { fakeSupabase } from '@/app/testing/fake-supabase'
import { createSupabaseAccountRepository } from './supabase-account-repository'

const row = { id: 'a1', name: 'Ocio', type: 'leisure', initial_balance: 10.15, archived_at: null,
  resets_monthly: true, created_at: '2026-12-29T10:00:00+00:00' }

it('converts amounts between cents and decimals', async () => {
  const { client, requests } = fakeSupabase(row)
  const account = await createSupabaseAccountRepository(client)
    .create({ name: 'Ocio', type: 'leisure', initialBalance: 1015, resetsMonthly: true })

  expect(requests[0].body).toEqual({ name: 'Ocio', type: 'leisure', initial_balance: 10.15, resets_monthly: true })
  expect(account).toEqual({
    id: 'a1', name: 'Ocio', type: 'leisure', initialBalance: 1015, isArchived: false,
    resetsMonthly: true, createdAt: new Date('2026-12-29T10:00:00Z'),
  })
})

it('archives only the requested account', async () => {
  const { client, requests } = fakeSupabase({ ...row, archived_at: '2026-12-29T10:00:00Z' })
  const account = await createSupabaseAccountRepository(client).setArchived('a1', true)

  expect(requests[0].method).toBe('PATCH')
  expect(requests[0].url.searchParams.get('id')).toBe('eq.a1')
  expect(account.isArchived).toBe(true)
})

it('throws when the request fails', async () => {
  const { client } = fakeSupabase({ message: 'Denied' }, 403)

  await expect(createSupabaseAccountRepository(client).list()).rejects.toMatchObject({ message: 'Denied' })
})
