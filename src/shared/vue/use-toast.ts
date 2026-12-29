import { readonly, ref } from 'vue'

const VISIBLE_MS = 2500

const message = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

export function useToast() {
  function showToast(text: string) {
    message.value = text
    clearTimeout(timer)
    timer = setTimeout(() => { message.value = '' }, VISIBLE_MS)
  }

  return { message: readonly(message), showToast }
}
