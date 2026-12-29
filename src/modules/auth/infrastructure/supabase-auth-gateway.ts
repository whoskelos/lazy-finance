import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthGateway } from '../domain/auth-gateway'

export function createSupabaseAuthGateway({ auth }: SupabaseClient): AuthGateway {
  return {
    onSessionChange(listener) {
      auth.onAuthStateChange((_event, session) => listener(session !== null))
    },

    async signIn(credentials) {
      const { error } = await auth.signInWithPassword(credentials)

      if (!error) return 'signed-in'
      if (error.code === 'invalid_credentials') return 'invalid-credentials'
      if (error.status === 429) return 'too-many-attempts'
      return 'unavailable'
    },

    async signOut() {
      // The local session is removed even if the request that revokes it fails.
      await auth.signOut({ scope: 'local' })
    },
  }
}
