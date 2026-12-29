<script setup lang="ts">
import { onMounted, useId, useTemplateRef } from 'vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const dialog = useTemplateRef('dialog')

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="sheet" :aria-labelledby="titleId" @close="emit('close')">
    <header class="sheet__header">
      <h2 :id="titleId" class="sheet__title">{{ title }}</h2>
      <button class="link-button" type="button" @click="dialog?.close()">Cerrar</button>
    </header>
    <slot />
  </dialog>
</template>

<style scoped>
.sheet {
  width: 100%;
  max-width: var(--app-max-width);
  max-height: 92dvh;
  margin: auto auto 0;
  padding: 16px var(--page-gutter) max(22px, env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 0;
  border-radius: 24px 24px 0 0;
  background: var(--color-surface);
  color: var(--color-text);
}

.sheet[open] {
  animation: sheet-in 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
}

.sheet::backdrop {
  background: rgb(7 20 26 / 80%);
}

.sheet__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.sheet__title {
  margin: 0;
  font-size: 1.25rem;
  overflow-wrap: anywhere;
}
</style>
