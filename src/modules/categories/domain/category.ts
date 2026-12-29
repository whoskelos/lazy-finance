export type CategoryType = 'expense' | 'income'

export interface CategoryDraft {
  name: string
  type: CategoryType
  icon: string | null
  color: string | null
}

export interface Category extends CategoryDraft {
  id: string
  isArchived: boolean
}

/** Two active categories of the same type cannot share a name. */
export class DuplicateCategoryError extends Error {}

export interface CategoryRepository {
  list(): Promise<Category[]>
  create(draft: CategoryDraft): Promise<Category>
  update(id: string, draft: CategoryDraft): Promise<Category>
  setArchived(id: string, isArchived: boolean): Promise<Category>
}
