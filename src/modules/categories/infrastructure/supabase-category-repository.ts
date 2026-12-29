import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DuplicateCategoryError,
  type Category,
  type CategoryDraft,
  type CategoryRepository,
} from '../domain/category'

interface CategoryRow extends CategoryDraft {
  id: string
  archived_at: string | null
}

const COLUMNS = 'id, name, type, icon, color, archived_at'
const UNIQUE_VIOLATION = '23505'

const toCategory = ({ archived_at, ...row }: CategoryRow): Category =>
  ({ ...row, isArchived: archived_at !== null })

export function createSupabaseCategoryRepository(client: SupabaseClient): CategoryRepository {
  const table = () => client.from('categories')

  async function change(id: string, changes: object) {
    const { data, error } = await table().update(changes).eq('id', id).select(COLUMNS).single<CategoryRow>()
    if (error) throw translate(error)
    return toCategory(data)
  }

  return {
    async list() {
      const { data } = await table().select(COLUMNS).order('created_at').order('name')
        .overrideTypes<CategoryRow[], { merge: false }>().throwOnError()
      return data.map(toCategory)
    },
    async create({ name, type, icon, color }) {
      const { data, error } = await table().insert({ name, type, icon, color })
        .select(COLUMNS).single<CategoryRow>()
      if (error) throw translate(error)
      return toCategory(data)
    },
    // The type never changes: existing movements depend on it.
    update: (id, { name, icon, color }) => change(id, { name, icon, color }),
    setArchived: (id, isArchived) =>
      change(id, { archived_at: isArchived ? new Date().toISOString() : null }),
  }
}

function translate(error: { code: string }) {
  return error.code === UNIQUE_VIOLATION ? new DuplicateCategoryError() : error
}
