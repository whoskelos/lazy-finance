<script setup lang="ts">
import { useAccountsStore } from '@/modules/accounts/application/accounts-store'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import CategoryIcon from '@/modules/categories/ui/CategoryIcon.vue'
import { formatEuros } from '@/shared/money/money'
import type { ConfirmedTransaction, Transaction } from '../domain/transaction'

/** `grouped` drops the category name and icon, as the group already shows them. */
const { grouped } = defineProps<{ transactions: Transaction[], grouped?: boolean }>()
const emit = defineEmits<{ edit: [transaction: ConfirmedTransaction] }>()

const accounts = useAccountsStore()
const categories = useCategoriesStore()

const dayFormatter = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })

const categoryOf = (transaction: Transaction) => transaction.status === 'confirmed'
  ? categories.categories.find(({ id }) => id === transaction.categoryId)
  : undefined

function titleOf(transaction: Transaction) {
  const name = transaction.merchant ?? categoryOf(transaction)?.name ?? 'Pago sin comercio'
  if (grouped) return transaction.note ?? name
  return [name, transaction.note].filter(Boolean).join(' · ')
}

function detailsOf(transaction: Transaction) {
  const account = accounts.accounts.find(({ id }) => id === transaction.accountId)?.name
  return [
    dayFormatter.format(transaction.occurredAt),
    account,
    transaction.status === 'pending' ? 'sin confirmar' : undefined,
  ].filter(Boolean).join(', ')
}
</script>

<template>
  <ul class="movements">
    <li v-for="transaction in transactions" :key="transaction.id" class="movements__item">
      <!-- Pending payments are reviewed, not edited. -->
      <component
        :is="transaction.status === 'confirmed' ? 'button' : 'div'" class="movements__row" :class="{ 'movements__row--grouped': grouped }"
        :type="transaction.status === 'confirmed' ? 'button' : undefined"
        @click="transaction.status === 'confirmed' && emit('edit', transaction)"
      >
        <CategoryIcon v-if="!grouped" :category="categoryOf(transaction)" />
        <span class="movements__text">
          {{ titleOf(transaction) }}
          <span class="movements__details">{{ detailsOf(transaction) }}</span>
        </span>
        <strong class="movements__amount" :class="{ 'movements__amount--income': transaction.type === 'income' }">
          {{ transaction.type === 'income' ? '+' : '' }}{{ formatEuros(transaction.amount) }}
        </strong>
      </component>
    </li>
  </ul>
</template>

<style scoped>
.movements {
  margin: 0;
  padding: 0;
  list-style: none;
}

.movements__item {
  border-top: 1px solid var(--color-border);
}

.movements__row {
  display: grid;
  width: 100%;
  grid-template-columns: 22px 1fr auto;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 8px 0;
  border: 0;
  background: none;
  text-align: left;
}

.movements__row--grouped {
  grid-template-columns: 1fr auto;
}

.movements__text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.movements__details {
  display: block;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.movements__amount {
  font-weight: 600;
}

.movements__amount--income {
  color: var(--color-income);
}
</style>
