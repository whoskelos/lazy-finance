import { expect, it } from 'vitest'
import { fakeSupabase } from '@/app/testing/fake-supabase'
import { createSupabaseCardRepository } from './supabase-card-repository'

const repository = (body: unknown, status?: number) => {
  const { client, requests } = fakeSupabase(body, status)
  return { cards: createSupabaseCardRepository(client), requests }
}

it('lists the linked cards', async () => {
  const { cards } = repository([{ id: 'c1', name: 'Visa', account_id: 'a1' }])

  expect(await cards.list()).toEqual([{ id: 'c1', name: 'Visa', accountId: 'a1' }])
})

it('lists each card seen in a payment once', async () => {
  const { cards, requests } = repository([{ card_name: 'Visa' }, { card_name: 'Trade' }, { card_name: 'Visa' }])

  expect(await cards.seenNames()).toEqual(['Visa', 'Trade'])
  expect(requests[0].url.searchParams.get('card_name')).toBe('not.is.null')
})

it('links a card in a single request, so the database can move its payments with it', async () => {
  const { cards, requests } = repository({ id: 'c1', name: 'Visa', account_id: 'a1' })

  expect(await cards.link('Visa', 'a1')).toEqual({ id: 'c1', name: 'Visa', accountId: 'a1' })
  expect(requests).toHaveLength(1)
  expect(requests[0].url.searchParams.get('on_conflict')).toBe('user_id,name')
  expect(requests[0].body).toEqual({ name: 'Visa', account_id: 'a1' })
})

it('unlinks a card', async () => {
  const { cards, requests } = repository(null)
  await cards.unlink('c1')

  expect(requests[0].method).toBe('DELETE')
  expect(requests[0].url.searchParams.get('id')).toBe('eq.c1')
})
