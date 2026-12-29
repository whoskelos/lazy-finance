import { SAVE_ERROR } from '@/shared/vue/use-submission'
import { DuplicateCategoryError } from '../domain/category'

export const describeCategoryError = (error: unknown) =>
  error instanceof DuplicateCategoryError ? 'Ya tienes una categoría con ese nombre.' : SAVE_ERROR
