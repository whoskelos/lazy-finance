import { getCurrentScope, onScopeDispose, ref } from 'vue'
import { useToast } from './use-toast'

export const SAVE_ERROR = 'No se pudo guardar. Comprueba tu conexión y vuelve a probar.'

/** Runs one save at a time and exposes a message when it fails. */
export function useSubmission(describeError: (error: unknown) => string = () => SAVE_ERROR) {
  const isSubmitting = ref(false)
  const errorMessage = ref('')
  const { showError } = useToast()

  // Once the screen is gone, its message can only be shown as a toast.
  let isGone = false
  if (getCurrentScope()) onScopeDispose(() => { isGone = true })

  async function submit(action: () => Promise<void>) {
    if (isSubmitting.value) return

    isSubmitting.value = true
    errorMessage.value = ''
    try {
      await action()
    } catch (error) {
      errorMessage.value = describeError(error)
      if (isGone) showError(errorMessage.value)
    } finally {
      isSubmitting.value = false
    }
  }

  return { errorMessage, isSubmitting, submit }
}
