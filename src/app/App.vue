<script setup lang="ts">
import { watch } from 'vue'
import { RouterView, useRouter } from 'vue-router'
import { useSessionStore } from '@/modules/auth/application/session-store'
import ToastMessage from '@/shared/ui/ToastMessage.vue'
import { useToast } from '@/shared/vue/use-toast'

const router = useRouter()
const session = useSessionStore()
const { dismissError } = useToast()

// Covers sign-in, sign-out and sessions that expire while the app is open.
watch(() => session.isSignedIn, (isSignedIn) => {
  if (!isSignedIn) {
    dismissError()
    router.replace({ name: 'login' })
  } else if (router.currentRoute.value.name === 'login') router.replace({ name: 'overview' })
})
</script>

<template>
  <RouterView />
  <ToastMessage />
</template>
