import { ref } from 'vue'

export const SAVE_ERROR = 'No se pudo guardar. Comprueba tu conexión y vuelve a probar.'

/** Runs one save at a time and exposes a message when it fails. */
export function useSubmission(describeError: (error: unknown) => string = () => SAVE_ERROR) {
  const isSubmitting = ref(false)
  const errorMessage = ref('')

  async function submit(action: () => Promise<void>) {
    if (isSubmitting.value) return

    isSubmitting.value = true
    errorMessage.value = ''
    try {
      await action()
    } catch (error) {
      errorMessage.value = describeError(error)
    } finally {
      isSubmitting.value = false
    }
  }

  return { errorMessage, isSubmitting, submit }
}
