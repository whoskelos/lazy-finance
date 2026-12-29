import type { SupabaseClient } from '@supabase/supabase-js'
import type { IngestTokenRepository } from '../domain/ingest-token'

interface TokenRow {
  created_at: string
  last_used_at: string | null
}

export function createSupabaseIngestTokenRepository(
  client: SupabaseClient, supabaseUrl: string,
): IngestTokenRepository {
  const table = () => client.from('ingest_tokens')

  return {
    endpoint: `${supabaseUrl}/functions/v1/ingest-payment`,
    async active() {
      // The hash column is not readable by clients, so the columns are explicit.
      const { data } = await table().select('created_at,last_used_at').is('revoked_at', null)
        .overrideTypes<TokenRow[], { merge: false }>().throwOnError()
      const row = data[0]
      return row
        ? { createdAt: new Date(row.created_at), lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : null }
        : null
    },
    async create() {
      const { data } = await client.rpc('create_ingest_token').throwOnError()
      return data as string
    },
    async revoke() {
      await table().update({ revoked_at: new Date().toISOString() }).is('revoked_at', null).throwOnError()
    },
  }
}
