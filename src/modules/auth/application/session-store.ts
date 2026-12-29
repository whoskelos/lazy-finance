import { defineStore } from 'pinia'
import { ref, type InjectionKey } from 'vue'
import { injectRequired } from '@/shared/vue/inject-required'
import type { AuthGateway } from '../domain/auth-gateway'

export const authGatewayKey: InjectionKey<AuthGateway> = Symbol('AuthGateway')

export const useSessionStore = defineStore('session', () => {
  const gateway = injectRequired(authGatewayKey)

  const isSignedIn = ref(false)

  /** Resolves once the stored session has been read. */
  const ready = new Promise<void>((resolve) => {
    gateway.onSessionChange((value) => {
      isSignedIn.value = value
      resolve()
    })
  })

  return { isSignedIn, ready, signIn: gateway.signIn, signOut: gateway.signOut }
})
