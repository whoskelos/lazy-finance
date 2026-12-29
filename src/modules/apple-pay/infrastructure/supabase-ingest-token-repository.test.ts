import { expect, it } from 'vitest'
import { fakeSupabase } from '@/app/testing/fake-supabase'
import { createSupabaseIngestTokenRepository } from './supabase-ingest-token-repository'

const repository = (body: unknown, status?: number) => {
  const { client, requests } = fakeSupabase(body, status)
  return { tokens: createSupabaseIngestTokenRepository(client, 'https://example.supabase.co'), requests }
}

it('reads the active token without asking for its hash', async () => {
  const { tokens, requests } = repository([{ created_at: '2026-12-29T10:00:00Z', last_used_at: null }])

  expect(await tokens.active()).toEqual({ createdAt: new Date('2026-12-29T10:00:00Z'), lastUsedAt: null })
  expect(requests[0].url.searchParams.get('select')).toBe('created_at,last_used_at')
  expect(requests[0].url.searchParams.get('revoked_at')).toBe('is.null')
})

it('reports that there is no active token', async () => {
  expect(await repository([]).tokens.active()).toBeNull()
})

it('creates a token through the database function', async () => {
  const { tokens, requests } = repository('abc123')

  expect(await tokens.create()).toBe('abc123')
  expect(requests[0].url.pathname).toBe('/rest/v1/rpc/create_ingest_token')
})

it('revokes only the active token', async () => {
  const { tokens, requests } = repository(null)
  await tokens.revoke()

  expect(requests[0]).toMatchObject({ method: 'PATCH', body: { revoked_at: expect.any(String) } })
  expect(requests[0].url.searchParams.get('revoked_at')).toBe('is.null')
})

it('fails when the database refuses', async () => {
  await expect(repository({ message: 'denied' }, 403).tokens.create()).rejects.toBeTruthy()
})

it('points the shortcut at the payment function', () => {
  expect(repository(null).tokens.endpoint).toBe('https://example.supabase.co/functions/v1/ingest-payment')
})
