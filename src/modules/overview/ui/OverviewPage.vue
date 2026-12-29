<script setup lang="ts">
import { ChevronLeft, ChevronRight, Minus, Plus, Settings } from '@lucide/vue'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useAccountsStore } from '@/modules/accounts/application/accounts-store'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import { DEFAULT_COLOR } from '@/modules/categories/ui/category-appearance'
import { useTransactionsStore } from '@/modules/transactions/application/transactions-store'
import {
  balancesForMonth,
  groupByCategory,
  summarize,
  type ConfirmedTransaction,
  type Transaction,
} from '@/modules/transactions/domain/transaction'
import ManualEntrySheet from '@/modules/transactions/ui/ManualEntrySheet.vue'
import LoadError from '@/shared/ui/LoadError.vue'
import { useLoader } from '@/shared/vue/use-loader'
import AccountSummary from './AccountSummary.vue'
import CategoryGroups from './CategoryGroups.vue'

const accounts = useAccountsStore()
const categories = useCategoriesStore()
const transactions = useTransactionsStore()

const { state, load } = useLoader(() =>
  Promise.all([accounts.load(), categories.load(), transactions.loadMonth(transactions.month)]))

/** The chosen account, or everything, archived accounts included, so no movement disappears. */
const isShown = ({ accountId }: { accountId: string | null }) =>
  !accounts.selectedId || accountId === accounts.selectedId

const movements = computed(() => transactions.transactions.filter(isShown))
const summary = computed(() => {
  const balances = balancesForMonth(
    accounts.accounts, transactions.balances, transactions.transactions, transactions.month)
  return summarize(movements.value, balances.filter(isShown))
})
const slices = computed(() => groupByCategory(movements.value)
  .filter(({ type }) => type === 'expense')
  .map(({ categoryId, total }) => ({
    key: categoryId ?? 'pending',
    amount: total,
    color: categoryId
      ? categories.categories.find(({ id }) => id === categoryId)?.color ?? DEFAULT_COLOR
      : null,
  })))
const today = new Date()
const isCurrentMonth = computed(() => transactions.month.getFullYear() === today.getFullYear()
  && transactions.month.getMonth() === today.getMonth())

const monthName = new Intl.DateTimeFormat('es-ES', { month: 'long' })
const monthLabel = computed(() => {
  const name = monthName.format(transactions.month)
  return `${name[0].toUpperCase()}${name.slice(1)} ${transactions.month.getFullYear()}`
})

function moveMonth(step: number) {
  const { month } = transactions
  transactions.month = new Date(month.getFullYear(), month.getMonth() + step, 1)
  load()
}

const newEntryType = ref<Transaction['type']>()
const editing = ref<ConfirmedTransaction>()
</script>

<template>
  <main class="overview">
    <div class="overview__top">
      <header class="overview__header">
        <h1 class="overview__title">Resumen del mes</h1>
        <select v-model="accounts.selectedId" class="overview__account" name="overview-account" aria-label="Cuenta">
          <option value="">Todas las cuentas</option>
          <option v-for="account in accounts.active" :key="account.id" :value="account.id">{{ account.name }}</option>
        </select>
        <RouterLink class="overview__settings" :to="{ name: 'settings' }">
          <Settings :size="20" aria-hidden="true" />Ajustes
        </RouterLink>
      </header>
      <nav class="overview__month" aria-label="Mes">
        <button type="button" aria-label="Mes anterior" :disabled="state === 'loading'" @click="moveMonth(-1)">
          <ChevronLeft aria-hidden="true" />
        </button>
        <p aria-live="polite">{{ monthLabel }}</p>
        <button
          type="button" aria-label="Mes siguiente" :disabled="isCurrentMonth || state === 'loading'"
          @click="moveMonth(1)"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </nav>
      <AccountSummary
        v-if="state === 'ready'" v-bind="summary" :slices="slices"
        :available-label="isCurrentMonth ? 'Disponible' : 'Disponible al cerrar'"
      />
    </div>
    <LoadError v-if="state === 'failed'" @retry="load" />
    <p v-else-if="state === 'loading'" class="overview__note">Cargando…</p>
    <template v-else>
      <p v-if="!summary.spent" class="overview__note">
        {{ isCurrentMonth ? 'Aún no hay gastos este mes.' : 'No hay gastos en este mes.' }}
      </p>
      <CategoryGroups :transactions="movements" :spent="summary.spent" @edit="editing = $event" />
    </template>

    <div v-if="state === 'ready'" class="overview__bar">
      <div class="overview__actions">
        <button
          class="overview__add overview__add--expense" type="button" aria-label="Añadir gasto"
          @click="newEntryType = 'expense'"
        ><Minus aria-hidden="true" /></button>
        <button
          class="overview__add overview__add--income" type="button" aria-label="Añadir ingreso"
          @click="newEntryType = 'income'"
        ><Plus aria-hidden="true" /></button>
      </div>
    </div>
    <ManualEntrySheet v-if="newEntryType" :type="newEntryType" @close="newEntryType = undefined" />
    <ManualEntrySheet v-if="editing" :type="editing.type" :transaction="editing" @close="editing = undefined" />
  </main>
</template>

<style scoped>
.overview {
  max-width: var(--app-max-width);
  margin-inline: auto;
  padding: 0 var(--page-gutter)
    calc(110px + env(safe-area-inset-bottom));
}

.overview__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* Stays in sight while the movements scroll. */
.overview__top {
  position: sticky;
  top: 0;
  z-index: 1;
  margin-inline: calc(-1 * var(--page-gutter));
  padding: max(12px, env(safe-area-inset-top)) var(--page-gutter) 16px;
  background: var(--color-background);
}

/* Read by screen readers; the account selector is the visible heading. */
.overview__title {
  position: absolute;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.overview__header {
  margin-bottom: 8px;
}

.overview__account {
  min-width: 0;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: var(--color-background);
  font-weight: 600;
}

.overview__month {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.overview__month p {
  margin: 0;
  font-weight: 600;
}

.overview__month button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text-muted);
}

.overview__month button:disabled {
  opacity: 0.35;
}

.overview__settings {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  color: var(--color-text-muted);
  text-decoration: none;
}

.overview__note {
  margin: 8px 0 24px;
}

.overview__bar {
  position: fixed;
  inset: auto 0 0;
  padding: 12px var(--page-gutter) max(14px, env(safe-area-inset-bottom));
  background: var(--color-surface);
}

.overview__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  max-width: calc(var(--app-max-width) - 2 * var(--page-gutter));
  margin-inline: auto;
}

.overview__add {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 2px solid;
  border-radius: 50%;
  background: none;
}

.overview__add--expense {
  color: var(--color-error);
}

.overview__add--income {
  color: var(--color-income);
}
</style>
