<script setup lang="ts">
import { ChevronLeft, ChevronRight, Minus, Plus, Settings } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useAccountsStore } from '@/modules/accounts/application/accounts-store'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import { DEFAULT_COLOR } from '@/modules/categories/ui/category-appearance'
import { useTransactionsStore } from '@/modules/transactions/application/transactions-store'
import {
  balancesForMonth,
  groupByCategory,
  summarize,
  type Transaction,
} from '@/modules/transactions/domain/transaction'
import ManualEntrySheet from '@/modules/transactions/ui/ManualEntrySheet.vue'
import LoadError from '@/shared/ui/LoadError.vue'
import { useLoader } from '@/shared/vue/use-loader'
import { useToast } from '@/shared/vue/use-toast'
import AccountSummary from './AccountSummary.vue'
import CategoryGroups from './CategoryGroups.vue'

const accounts = useAccountsStore()
const categories = useCategoriesStore()
const transactions = useTransactionsStore()

const { state, load } = useLoader(() =>
  Promise.all([accounts.load(), categories.load(), transactions.loadMonth(transactions.month)]))

const { error: shownError, showError, dismissError } = useToast()
const REFRESH_ERROR = 'No se pudo actualizar. Comprueba tu conexión.'

onMounted(() => document.addEventListener('visibilitychange', refresh))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', refresh))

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
  // A category with as much refunded as spent has no part of the ring.
  .filter(({ type, total }) => type === 'expense' && total > 0)
  .map(({ categoryId, total }) => ({
    key: categoryId ?? 'pending',
    amount: total,
    color: categoryId
      ? categories.categories.find(({ id }) => id === categoryId)?.color ?? DEFAULT_COLOR
      : null,
  })))
const today = ref(new Date())
const isSameMonth = (date: Date, other: Date) =>
  date.getFullYear() === other.getFullYear() && date.getMonth() === other.getMonth()
const isCurrentMonth = computed(() => isSameMonth(transactions.month, today.value))

const monthName = new Intl.DateTimeFormat('es-ES', { month: 'long' })
const monthLabel = computed(() => {
  const name = monthName.format(transactions.month)
  return `${name[0].toUpperCase()}${name.slice(1)} ${transactions.month.getFullYear()}`
})

/** Apple Pay payments arrive while the app is in the background, so it reloads on return. */
function refresh() {
  if (document.visibilityState !== 'visible' || state.value !== 'ready') return

  // Someone looking at the current month keeps doing so when a new one starts.
  const wasCurrent = isCurrentMonth.value
  today.value = new Date()
  transactions.loadMonth(wasCurrent ? today.value : transactions.month)
    .then(() => {
      if (shownError.value === REFRESH_ERROR) dismissError()
    })
    // An unread error of something else matters more.
    .catch(() => {
      if (!shownError.value) showError(REFRESH_ERROR)
    })
}

function moveMonth(step: number) {
  const { month } = transactions
  transactions.month = new Date(month.getFullYear(), month.getMonth() + step, 1)
  load()
}

const newEntryType = ref<Transaction['type']>()
const editing = ref<Transaction>()

/** Of every month, oldest first, as they were paid. */
const pendingPayments = computed(() => transactions.pending.filter(isShown))
const isReviewing = ref(false)

function review() {
  isReviewing.value = true
  editing.value = pendingPayments.value[0]
}

/** Opens one movement on its own, outside any review. */
function open(movement: Transaction) {
  isReviewing.value = false
  editing.value = movement
}

function showNext() {
  editing.value = isReviewing.value ? pendingPayments.value[0] : undefined
}

function dismiss() {
  isReviewing.value = false
  editing.value = undefined
}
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
      <p v-if="pendingPayments.length" class="overview__pending">
        {{ pendingPayments.length === 1 ? '1 pago' : `${pendingPayments.length} pagos` }} por confirmar
        <button class="link-button overview__review" type="button" @click="review">Revisar</button>
      </p>
      <p v-if="!movements.some(({ type }) => type === 'expense')" class="overview__note">
        {{ isCurrentMonth ? 'Aún no hay gastos este mes.' : 'No hay gastos en este mes.' }}
      </p>
      <CategoryGroups :transactions="movements" @edit="open" />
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
    <!-- The key gives each payment a fresh form. -->
    <ManualEntrySheet
      v-if="editing" :key="editing.id" :type="editing.type" :transaction="editing"
      @settled="showNext" @close="dismiss"
    />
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

.overview__pending {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 8px;
  padding: 0 14px;
  border: 1px solid var(--color-accent);
  border-radius: 12px;
}

.overview__review {
  color: var(--color-accent);
  font-weight: 650;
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
