import type { SupabaseClient } from '@supabase/supabase-js'
import type { Card, CardRepository } from '../domain/card'

interface CardRow {
  id: string
  name: string
  account_id: string
}

const COLUMNS = 'id, name, account_id'

const toCard = ({ account_id, ...row }: CardRow): Card => ({ ...row, accountId: account_id })

export function createSupabaseCardRepository(client: SupabaseClient): CardRepository {
  const cards = () => client.from('cards')

  return {
    async list() {
      const { data } = await cards().select(COLUMNS).order('name')
        .overrideTypes<CardRow[], { merge: false }>().throwOnError()
      return data.map(toCard)
    },
    async seenNames() {
      // The newest payments are enough to find the cards in use.
      const { data } = await client.from('transactions').select('card_name')
        .not('card_name', 'is', null).order('created_at', { ascending: false }).limit(1000)
        .overrideTypes<{ card_name: string }[], { merge: false }>().throwOnError()
      return [...new Set(data.map((row) => row.card_name))]
    },
    async link(name, accountId) {
      // A database trigger moves the unconfirmed payments of the card.
      const { data } = await cards().upsert({ name, account_id: accountId }, { onConflict: 'user_id,name' })
        .select(COLUMNS).single<CardRow>().throwOnError()
      return toCard(data)
    },
    async unlink(id) {
      await cards().delete().eq('id', id).throwOnError()
    },
  }
}
