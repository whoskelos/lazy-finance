import { expect, it } from 'vitest'
import { fakeSupabase } from '@/app/testing/fake-supabase'
import { DuplicateCategoryError } from '../domain/category'
import { createSupabaseCategoryRepository } from './supabase-category-repository'

const draft = { name: 'Coche', type: 'expense', icon: 'car', color: '#6FA8DC' } as const

it('creates a category', async () => {
  const { client, requests } = fakeSupabase({ id: 'c1', ...draft, archived_at: null })

  expect(await createSupabaseCategoryRepository(client).create(draft))
    .toEqual({ id: 'c1', ...draft, isArchived: false })
  expect(requests[0].body).toEqual(draft)
})

it('recognises a repeated name', async () => {
  const { client } = fakeSupabase({ code: '23505', message: 'duplicate key' }, 409)

  await expect(createSupabaseCategoryRepository(client).create(draft))
    .rejects.toBeInstanceOf(DuplicateCategoryError)
})
