import { createClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { createSupabaseAuthGateway } from './supabase-auth-gateway'

const credentials = { email: 'ana@example.com', password: 'secret' }

function gatewayAnswering(fetch: typeof globalThis.fetch) {
  const client = createClient('https://example.supabase.co', 'publishable-key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  })
  return createSupabaseAuthGateway(client)
}

// Without the version header, the client ignores the error code.
const reply = (status: number, body: object) => async () =>
  Response.json(body, { status, headers: { 'X-Supabase-Api-Version': '2024-01-01' } })

it('reports the initial session, sign-in and sign-out', async () => {
  const fetch = vi.fn(async (url: RequestInfo | URL) => String(url).includes('/logout')
    ? new Response(null, { status: 204 })
    : Response.json({
        access_token: 'header.eyJleHAiOjk5OTk5OTk5OTl9.signature',
        refresh_token: 'refresh',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'user-1' },
      }))
  const gateway = gatewayAnswering(fetch)
  const changes: boolean[] = []
  gateway.onSessionChange((isSignedIn) => changes.push(isSignedIn))
  await expect.poll(() => changes).toEqual([false])

  expect(await gateway.signIn(credentials)).toBe('signed-in')
  expect(changes.at(-1)).toBe(true)

  await gateway.signOut()
  expect(changes.at(-1)).toBe(false)
  expect(String(fetch.mock.lastCall?.[0])).toContain('/logout?scope=local')
})

it.each([
  [400, { code: 'invalid_credentials', message: 'Invalid login credentials' }, 'invalid-credentials'],
  [429, { code: 'over_request_rate_limit', message: 'Too many requests' }, 'too-many-attempts'],
  [500, { code: 'unexpected_failure', message: 'Failure' }, 'unavailable'],
])('maps a %i response', async (status, body, expected) => {
  expect(await gatewayAnswering(reply(status, body)).signIn(credentials)).toBe(expected)
})

it('reports a network failure as unavailable', async () => {
  const gateway = gatewayAnswering(async () => { throw new TypeError('Failed to fetch') })

  expect(await gateway.signIn(credentials)).toBe('unavailable')
})
