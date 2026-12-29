<script setup lang="ts" generic="Item extends { id: string, name: string }">
import { ChevronRight, Plus } from '@lucide/vue'
import { useSubmission } from '../vue/use-submission'
import { useToast } from '../vue/use-toast'

/** Editable items, with the archived ones folded below. */
const props = defineProps<{
  title: string
  addLabel: string
  emptyText: string
  active: Item[]
  archived: Item[]
  restore: (id: string) => Promise<void>
  describeError?: (error: unknown) => string
}>()
const emit = defineEmits<{ add: [], edit: [item: Item] }>()
defineSlots<{ default(props: { item: Item }): unknown }>()

const { errorMessage, isSubmitting, submit } = useSubmission(props.describeError)
const { showToast } = useToast()

const restoreItem = (item: Item) => submit(async () => {
  await props.restore(item.id)
  showToast(`Restaurado: ${item.name}`)
})
</script>

<template>
  <section class="items">
    <h2 class="items__title">{{ title }}</h2>
    <p v-if="!active.length" class="items__empty">{{ emptyText }}</p>
    <ul v-else class="items__list">
      <li v-for="item in active" :key="item.id">
        <button class="items__row" type="button" :aria-label="`Editar ${item.name}`" @click="emit('edit', item)">
          <span class="items__content"><slot :item="item" /></span>
          <ChevronRight class="items__chevron" :size="20" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <button class="items__add" type="button" @click="emit('add')">
      <Plus :size="20" aria-hidden="true" />{{ addLabel }}
    </button>

    <details v-if="archived.length">
      <summary class="items__summary">Archivadas ({{ archived.length }})</summary>
      <ul class="items__list">
        <li v-for="item in archived" :key="item.id" class="items__archived">
          <span>{{ item.name }}</span>
          <button
            class="link-button" type="button" :aria-label="`Restaurar ${item.name}`"
            :disabled="isSubmitting" @click="restoreItem(item)"
          >Restaurar</button>
        </li>
      </ul>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
    </details>
  </section>
</template>

<style scoped>
.items {
  margin-top: 32px;
}

.items__title {
  margin: 0 0 8px;
  font-size: 1.25rem;
}

.items__empty {
  margin: 0 0 12px;
  color: var(--color-text-muted);
}

.items__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.items__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 0;
  border: 0;
  border-top: 1px solid var(--color-border);
  background: none;
  text-align: left;
}

.items__content {
  display: grid;
  min-width: 0;
}

.items__chevron {
  flex: none;
  color: var(--color-text-muted);
}

/* Closes the list it adds to, so it shares the rows' rhythm. */
.items__add {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 0;
  border: 0;
  border-top: 1px solid var(--color-border);
  background: none;
  color: var(--color-accent);
  font-weight: 600;
  text-align: left;
}

.items__summary {
  min-height: 44px;
  color: var(--color-text-muted);
  line-height: 44px;
}

.items__archived {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--color-text-muted);
}
</style>
