import { ref } from 'vue'

/** Loads data right away and lets the user retry after a failure. */
export function useLoader(action: () => Promise<unknown>) {
  const state = ref<'loading' | 'ready' | 'failed'>('loading')

  async function load() {
    state.value = 'loading'
    try {
      await action()
      state.value = 'ready'
    } catch {
      state.value = 'failed'
    }
  }

  load()
  return { state, load }
}
