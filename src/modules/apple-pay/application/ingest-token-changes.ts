import { defineStore } from 'pinia'
import { ref } from 'vue'

/** Outlives the screen, so leaving it cannot start a second change. Holds no token. */
export const useIngestTokenChanges = defineStore('ingest-token-changes', () => {
  const isPending = ref(false)

  async function run(change: () => Promise<void>) {
    if (isPending.value) return

    isPending.value = true
    try {
      await change()
    } finally {
      isPending.value = false
    }
  }

  return { isPending, run }
})
