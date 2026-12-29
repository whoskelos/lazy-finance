<script setup lang="ts">
import { useToast } from '../vue/use-toast'

const { message, error, dismissError } = useToast()
</script>

<template>
  <div class="toasts">
    <div v-if="error" class="toast toast--error toast--visible" role="alert">
      <span>{{ error }}</span>
      <button class="link-button toast__dismiss" type="button" aria-label="Cerrar aviso" @click="dismissError">
        Cerrar
      </button>
    </div>
    <!-- Always rendered, so screen readers announce every change. -->
    <div class="toast" :class="{ 'toast--visible': message }" role="status">{{ message }}</div>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  z-index: 2;
  bottom: calc(112px + env(safe-area-inset-bottom));
  inset-inline: var(--page-gutter);
  display: grid;
  justify-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  max-width: var(--app-max-width);
  padding: 10px 16px;
  border-radius: 12px;
  background: var(--color-text);
  color: var(--color-background);
  font-weight: 600;
  opacity: 0;
  transition: opacity 0.2s;
}

.toast--visible {
  opacity: 1;
}

.toast--error {
  display: flex;
  align-items: center;
  gap: 12px;
  border-left: 6px solid var(--color-error);
  pointer-events: auto;
}

.toast__dismiss {
  color: var(--color-background);
}
</style>
