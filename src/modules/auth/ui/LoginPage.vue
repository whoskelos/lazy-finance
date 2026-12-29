<script setup lang="ts">
import { ref } from 'vue'
import { useSessionStore } from '../application/session-store'
import type { SignInResult } from '../domain/auth-gateway'

const ERROR_MESSAGES: Record<Exclude<SignInResult, 'signed-in'>, string> = {
  'invalid-credentials': 'El correo o la contraseña no son correctos.',
  'too-many-attempts': 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
  unavailable: 'No se pudo conectar. Comprueba tu conexión y vuelve a probar.',
}

const session = useSessionStore()
const email = ref('')
const password = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)

async function submit() {
  if (isSubmitting.value) return

  isSubmitting.value = true
  errorMessage.value = ''
  try {
    const result = await session.signIn({ email: email.value, password: password.value })
    // The router leaves this page when the session changes.
    if (result !== 'signed-in') errorMessage.value = ERROR_MESSAGES[result]
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <main class="login">
    <h1 class="login__title">Lazy Finance</h1>
    <form class="form" @submit.prevent="submit">
      <label class="field">
        Correo
        <input
          v-model="email" class="field__control" type="email" name="email"
          autocomplete="username" autocapitalize="none" required
        >
      </label>
      <label class="field">
        Contraseña
        <input
          v-model="password" class="field__control" type="password" name="password"
          autocomplete="current-password" required
        >
      </label>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
      <button class="primary-button" :disabled="isSubmitting">
        {{ isSubmitting ? 'Entrando…' : 'Entrar' }}
      </button>
    </form>
  </main>
</template>

<style scoped>
.login {
  display: grid;
  align-content: center;
  gap: 32px;
  max-width: var(--app-max-width);
  min-height: 100dvh;
  margin-inline: auto;
  padding: max(24px, env(safe-area-inset-top)) var(--page-gutter)
    max(24px, env(safe-area-inset-bottom));
}

.login__title {
  margin: 0;
  font-size: 2.25rem;
  font-stretch: var(--font-stretch-amount);
  font-weight: 650;
  line-height: 1.1;
}
</style>
