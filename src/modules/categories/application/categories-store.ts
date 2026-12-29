import { defineStore } from 'pinia'
import { ref, type InjectionKey } from 'vue'
import { injectRequired } from '@/shared/vue/inject-required'
import type { Category, CategoryDraft, CategoryRepository, CategoryType } from '../domain/category'

export const categoryRepositoryKey: InjectionKey<CategoryRepository> = Symbol('CategoryRepository')

export const useCategoriesStore = defineStore('categories', () => {
  const repository = injectRequired(categoryRepositoryKey)

  const categories = ref<Category[]>([])

  const activeOf = (type: CategoryType) =>
    categories.value.filter((category) => category.type === type && !category.isArchived)
  const archivedOf = (type: CategoryType) =>
    categories.value.filter((category) => category.type === type && category.isArchived)

  function replace(updated: Category) {
    categories.value = categories.value.map((category) => category.id === updated.id ? updated : category)
  }

  async function load() {
    categories.value = await repository.list()
  }
  async function create(draft: CategoryDraft) {
    categories.value = [...categories.value, await repository.create(draft)]
  }
  async function update(id: string, draft: CategoryDraft) {
    replace(await repository.update(id, draft))
  }
  async function setArchived(id: string, isArchived: boolean) {
    replace(await repository.setArchived(id, isArchived))
  }

  return { categories, activeOf, archivedOf, load, create, update, setArchived }
})
