<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useAccountsStore } from '@/modules/accounts/application/accounts-store'
import { useCategoriesStore } from '@/modules/categories/application/categories-store'
import { formatEurosInput, parseEuros } from '@/shared/money/money'
import BottomSheet from '@/shared/ui/BottomSheet.vue'
import { useSubmission } from '@/shared/vue/use-submission'
import { useToast } from '@/shared/vue/use-toast'
import { useTransactionsStore } from '../application/transactions-store'
import {
  occurredAtFrom,
  toDateInput,
  type Transaction,
} from '../domain/transaction'

/** Records a new movement, edits the given one, or confirms a pending payment. */
const { type, transaction } = defineProps<{
  type: Transaction['type']
  transaction?: Transaction
}>()
/** `settled` tells a confirmed or deleted payment apart from a dismissed sheet. */
const emit = defineEmits<{ close: [], settled: [] }>()

const accounts = useAccountsStore()
const categories = useCategoriesStore()
const transactions = useTransactionsStore()
const { showToast } = useToast()
const { errorMessage, isSubmitting, submit } = useSubmission()
const removal = useSubmission(() => 'No se pudo eliminar. Comprueba tu conexión y vuelve a probar.')
const isConfirmingRemoval = ref(false)

/** A new income may instead be money back for an expense. */
const canBeRefund = !transaction && type === 'income'
const isRefund = ref(transaction?.isRefund ?? false)
const entry = computed(() => {
  if (isRefund.value) return { noun: 'devolución', Noun: 'Devolución', a: 'a', new: 'Nueva', this: 'esta' }
  const noun = type === 'income' ? 'ingreso' : 'gasto'
  const Noun = type === 'income' ? 'Ingreso' : 'Gasto'
  return { noun, Noun, a: 'o', new: 'Nuevo', this: 'este' }
})
const pending = transaction?.status === 'pending' ? transaction : undefined
const texts = computed(() => {
  const { noun, Noun, a, new: New } = entry.value
  if (pending) return { title: `Confirmar ${noun}`, save: `Confirmar ${noun}`, saved: `${Noun} confirmado` }
  if (transaction) return { title: `Editar ${noun}`, save: 'Guardar cambios', saved: `${Noun} actualizad${a}` }
  // The title stays, as the refund is chosen inside the income form.
  const title = canBeRefund ? 'Nuevo ingreso' : `${New} ${noun}`
  return { title, save: `Guardar ${noun}`, saved: `${Noun} guardad${a}` }
})
const storedCategoryId = transaction?.status === 'confirmed'
  ? transaction.categoryId
  : pending?.suggestedCategoryId
const receivedOn = pending && new Intl.DateTimeFormat('es-ES', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
}).format(pending.occurredAt)

// Archived ones stay offered when the edited movement already uses them.
const availableAccounts = computed(() => accounts.accounts
  .filter((account) => !account.isArchived || account.id === transaction?.accountId))
const movementType = computed(() => isRefund.value ? 'expense' : type)
const availableCategories = computed(() => categories.categories.filter((category) =>
  category.type === movementType.value && (!category.isArchived
    || (transaction?.status === 'confirmed' && category.id === transaction.categoryId))))
const today = toDateInput(new Date())
const originalDate = transaction && toDateInput(transaction.occurredAt)

// An amount of zero means it did not arrive.
const amount = ref(transaction?.amount ? formatEurosInput(transaction.amount) : '')
const categoryId = ref(availableCategories.value.find(({ id }) => id === storedCategoryId)?.id ?? '')
/** A payment without an account is only given one when there is no other to pick. */
function defaultAccountId() {
  if (pending) return accounts.active.length === 1 ? accounts.active[0].id : ''
  return accounts.selectedId || (accounts.active[0]?.id ?? '')
}
const accountId = ref(transaction?.accountId ?? defaultAccountId())
const date = ref(originalDate ?? today)
const note = ref(transaction?.note ?? '')
// Income and expense categories differ, so a choice made before no longer applies.
watch(isRefund, () => { categoryId.value = '' })

function validate(cents: number | null): cents is number {
  if (cents === null || cents <= 0) {
    errorMessage.value = 'Escribe un importe mayor que cero, por ejemplo 12,50.'
  } else if (!accountId.value) {
    errorMessage.value = 'Elige una cuenta.'
  } else if (!categoryId.value) {
    errorMessage.value = 'Elige una categoría.'
  } else if (!date.value || date.value > toDateInput(new Date())) {
    errorMessage.value = 'Elige una fecha que no sea futura.'
  } else {
    return true
  }
  return false
}

function save() {
  const cents = parseEuros(amount.value)
  if (!validate(cents)) return

  const draft = {
    type: movementType.value,
    ...(isRefund.value && { isRefund: true }),
    amount: cents,
    accountId: accountId.value,
    categoryId: categoryId.value,
    note: note.value.trim() || null,
    // Keeps the time of a movement whose day did not change.
    occurredAt: transaction && date.value === originalDate
      ? transaction.occurredAt
      : occurredAtFrom(date.value, new Date()),
  }
  return submit(async () => {
    if (pending) await transactions.confirm(pending, draft)
    else if (transaction) await transactions.update(transaction.id, draft)
    else await transactions.addManual(draft)
    showToast(texts.value.saved)
    if (pending) emit('settled')
    else emit('close')
  })
}

const remove = (id: string) => removal.submit(async () => {
  await transactions.remove(id)
  showToast(`${entry.value.Noun} eliminad${entry.value.a}`)
  if (pending) emit('settled')
  else emit('close')
})
const removalError = removal.errorMessage
const isRemoving = removal.isSubmitting
</script>

<template>
  <BottomSheet :title="texts.title" @close="emit('close')">
    <div v-if="!availableAccounts.length" class="form">
      <p class="entry__hint">Primero necesitas una cuenta. Por ejemplo, la de la tarjeta con la que pagas.</p>
      <RouterLink class="primary-button" :to="{ name: 'settings' }" autofocus>Crear cuenta en Ajustes</RouterLink>
    </div>
    <form v-else class="form" novalidate @submit.prevent="save">
      <p v-if="pending" class="entry__hint">
        {{ pending.merchant ?? 'Pago sin comercio' }}, {{ receivedOn }}
      </p>
      <p v-if="pending && !pending.amount" class="entry__hint">No llegó el importe. Escríbelo para confirmar.</p>
      <label v-if="canBeRefund" class="entry__refund">
        <input v-model="isRefund" type="checkbox" name="refund">
        Es una devolución de un gasto
      </label>
      <label class="field">
        Importe en euros
        <input
          v-model="amount" class="entry__amount" name="amount" inputmode="decimal"
          autocomplete="off" placeholder="0,00" :autofocus="!transaction"
        >
      </label>
      <fieldset class="field">
        <legend>Categoría</legend>
        <div class="chips">
          <label v-for="category in availableCategories" :key="category.id" class="chip">
            <input v-model="categoryId" type="radio" name="category" :value="category.id">
            <span class="chip__label">{{ category.name }}</span>
          </label>
        </div>
      </fieldset>
      <label class="field">
        Concepto (opcional)
        <input v-model="note" class="field__control" name="note" autocomplete="off" maxlength="80">
      </label>
      <div class="entry__row">
        <label class="field">
          Cuenta
          <select v-model="accountId" class="field__control" name="account">
            <option value="" disabled>Elige una cuenta</option>
            <option v-for="account in availableAccounts" :key="account.id" :value="account.id">{{ account.name }}</option>
          </select>
        </label>
        <label v-if="!pending" class="field">
          Fecha
          <input v-model="date" class="field__control" type="date" name="date" :max="today">
        </label>
      </div>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
      <button class="primary-button" :disabled="isSubmitting || isRemoving">{{ texts.save }}</button>
      <template v-if="transaction">
        <button
          v-if="!isConfirmingRemoval" class="link-button entry__remove" type="button"
          :disabled="isSubmitting" @click="isConfirmingRemoval = true"
        >Eliminar {{ entry.noun }}</button>
        <div v-else class="entry__confirm">
          <p class="entry__hint">¿Eliminar {{ entry.this }} {{ entry.noun }}? No se puede deshacer.</p>
          <p v-if="removalError" class="form__error" role="alert">{{ removalError }}</p>
          <button class="link-button" type="button" @click="isConfirmingRemoval = false">Cancelar</button>
          <button
            class="link-button entry__remove" type="button" :disabled="isSubmitting || isRemoving"
            @click="remove(transaction.id)"
          >Sí, eliminar</button>
        </div>
      </template>
    </form>
  </BottomSheet>
</template>

<style scoped>
.entry__hint {
  margin: 0;
}

.entry__refund {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
}

.entry__refund input {
  width: 22px;
  height: 22px;
  accent-color: var(--color-accent);
}

.entry__remove {
  color: var(--color-error);
}

.entry__confirm {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: 16px;
}

.entry__confirm p {
  flex-basis: 100%;
}

.entry__amount {
  width: 100%;
  padding: 4px 0;
  border: 0;
  border-bottom: 2px solid var(--color-control-border);
  border-radius: 0;
  background: none;
  color: var(--color-text);
  font-size: 2.375rem;
  font-stretch: var(--font-stretch-amount);
  font-weight: 650;
}

.entry__amount:focus-visible {
  border-color: var(--color-accent);
  outline: none;
}

.entry__amount::placeholder {
  color: var(--color-text-muted);
}

.entry__row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
</style>
