<script setup lang="ts">
import { useToast } from '../vue/use-toast'

const { message } = useToast()
</script>

<template>
  <!-- Always rendered, so screen readers announce every change. -->
  <div class="toast" :class="{ 'toast--visible': message }" role="status">{{ message }}</div>
</template>

<style scoped>
.toast {
  position: fixed;
  bottom: calc(112px + env(safe-area-inset-bottom));
  inset-inline: var(--page-gutter);
  width: fit-content;
  margin-inline: auto;
  padding: 10px 16px;
  border-radius: 12px;
  background: var(--color-text);
  color: var(--color-background);
  font-weight: 600;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s;
}

.toast--visible {
  opacity: 1;
}
</style>
