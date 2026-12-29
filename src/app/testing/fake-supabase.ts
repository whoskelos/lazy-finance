import { createClient } from '@supabase/supabase-js'

/** A real Supabase client whose requests are recorded and answered locally. */
export function fakeSupabase(body: unknown, status = 200) {
  const requests: { method: string, url: URL, body: unknown }[] = []
  const client = createClient('https://example.supabase.co', 'publishable-key', {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() },
    global: {
      async fetch(input, init) {
        requests.push({
          method: init?.method ?? 'GET',
          url: new URL(String(input)),
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        })
        return Response.json(body, { status })
      },
    },
  })
  return { client, requests }
}
