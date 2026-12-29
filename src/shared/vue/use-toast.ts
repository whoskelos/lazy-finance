import { readonly, ref } from 'vue'

const VISIBLE_MS = 2500

const message = ref('')
const error = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

export function useToast() {
  function showToast(text: string) {
    message.value = text
    clearTimeout(timer)
    timer = setTimeout(() => { message.value = '' }, VISIBLE_MS)
  }

  /** Stays until dismissed, so a failure cannot go unnoticed. */
  function showError(text: string) {
    error.value = text
  }

  function dismissError() {
    error.value = ''
  }

  return { message: readonly(message), error: readonly(error), showToast, showError, dismissError }
}
