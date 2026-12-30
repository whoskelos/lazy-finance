<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { computed } from 'vue'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import CategoryIcon from '@/modules/categories/ui/CategoryIcon.vue'
import {
  groupByCategory,
  type Transaction,
} from '@/modules/transactions/domain/transaction'
import TransactionList from '@/modules/transactions/ui/TransactionList.vue'
import { formatEuros } from '@/shared/money/money'

const { transactions } = defineProps<{ transactions: Transaction[] }>()
const emit = defineEmits<{ edit: [transaction: Transaction] }>()

const categories = useCategoriesStore()

const groups = computed(() => groupByCategory(transactions).map((group) => {
  const category = categories.categories.find(({ id }) => id === group.categoryId)
  return { ...group, category, name: category?.name ?? 'Sin confirmar' }
}))

/** Shares are over the categories with spending, so a refunded one cannot inflate the rest. */
const spending = computed(() => groups.value
  .filter(({ type, total }) => type === 'expense' && total > 0)
  .reduce((sum, { total }) => sum + total, 0))
</script>

<template>
  <ul class="groups">
    <li v-for="group in groups" :key="group.categoryId ?? 'pending'">
      <details class="group">
        <summary class="group__summary">
          <CategoryIcon :category="group.category" />
          <span class="group__name">{{ group.name }}</span>
          <span class="group__share">{{
            group.type === 'expense' && group.total > 0 ? `${Math.round(group.total / spending * 100)} %` : ''
          }}</span>
          <strong class="group__total" :class="{ 'group__total--income': group.type === 'income' }">
            {{ group.type === 'income' ? '+' : '' }}{{ formatEuros(group.total) }}
          </strong>
          <ChevronDown class="group__chevron" :size="18" aria-hidden="true" />
        </summary>
        <TransactionList
          class="group__movements" grouped :transactions="group.movements" @edit="emit('edit', $event)"
        />
      </details>
    </li>
  </ul>
</template>

<style scoped>
.groups {
  margin: 0;
  padding: 0;
  list-style: none;
}

.group {
  border-top: 1px solid var(--color-border);
}

.group__summary {
  display: grid;
  grid-template-columns: 22px 1fr auto auto 18px;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  list-style: none;
}

.group__summary::-webkit-details-marker {
  display: none;
}

.group__name {
  min-width: 0;
  overflow-wrap: anywhere;
}

.group__share {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.group__total {
  min-width: 82px;
  font-weight: 600;
  text-align: right;
}

.group__total--income {
  color: var(--color-income);
}

.group__chevron {
  color: var(--color-text-muted);
}

.group[open] .group__chevron {
  transform: rotate(180deg);
}

/* Indented under the category name. */
.group__movements {
  padding-left: 32px;
}
</style>
