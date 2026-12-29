<script setup lang="ts">
import { ref } from 'vue'
import { formatEurosInput, parseEuros } from '@/shared/money/money'
import BottomSheet from '@/shared/ui/BottomSheet.vue'
import { useSubmission } from '@/shared/vue/use-submission'
import { useToast } from '@/shared/vue/use-toast'
import { useAccountsStore } from '../application/accounts-store'
import type { Account, AccountType } from '../domain/account'
import { ACCOUNT_TYPE_LABELS } from './account-types'

const { account } = defineProps<{ account?: Account }>()
const emit = defineEmits<{ close: [] }>()

const { showToast } = useToast()
const store = useAccountsStore()
const { errorMessage, isSubmitting, submit } = useSubmission()

const name = ref(account?.name ?? '')
const type = ref<AccountType>(account?.type ?? 'leisure')
const initialBalance = ref(formatEurosInput(account?.initialBalance ?? 0))
const resetsMonthly = ref(account?.resetsMonthly ?? false)

function save() {
  const balance = parseEuros(initialBalance.value)
  if (!name.value.trim()) {
    errorMessage.value = 'Escribe un nombre para la cuenta.'
    return
  }
  if (balance === null) {
    errorMessage.value = 'Escribe un saldo válido, por ejemplo 1250,00.'
    return
  }

  const draft = {
    name: name.value.trim(),
    type: type.value,
    initialBalance: balance,
    resetsMonthly: resetsMonthly.value,
  }
  return submit(async () => {
    await (account ? store.update(account.id, draft) : store.create(draft))
    showToast(account ? 'Cuenta actualizada' : 'Cuenta creada')
    emit('close')
  })
}

const archive = (id: string) => submit(async () => {
  await store.setArchived(id, true)
  showToast('Cuenta archivada')
  emit('close')
})
</script>

<template>
  <BottomSheet :title="account ? 'Editar cuenta' : 'Nueva cuenta'" @close="emit('close')">
    <form class="form" novalidate @submit.prevent="save">
      <label class="field">
        Nombre
        <input v-model="name" class="field__control" name="name" autocomplete="off" maxlength="60" autofocus>
      </label>
      <label class="field">
        Tipo
        <select v-model="type" class="field__control" name="type">
          <option v-for="(label, value) in ACCOUNT_TYPE_LABELS" :key="value" :value="value">{{ label }}</option>
        </select>
      </label>
      <!-- A text keyboard, because the iOS decimal one has no minus sign. -->
      <label class="field">
        Saldo inicial en euros
        <input v-model="initialBalance" class="field__control" name="initialBalance" autocomplete="off">
      </label>
      <label class="reset">
        <input v-model="resetsMonthly" type="checkbox" name="resetsMonthly">
        <span>
          Empezar de cero cada mes
          <span class="reset__help">
            Cada mes cuenta solo sus ingresos. El saldo inicial se suma en el mes en que creaste la cuenta.
          </span>
        </span>
      </label>
      <p v-if="errorMessage" class="form__error" role="alert">{{ errorMessage }}</p>
      <button class="primary-button" :disabled="isSubmitting">Guardar cuenta</button>
      <button
        v-if="account" class="link-button" type="button" :disabled="isSubmitting"
        @click="archive(account.id)"
      >Archivar cuenta</button>
    </form>
  </BottomSheet>
</template>

<style scoped>
.reset {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 44px;
}

.reset input {
  flex: none;
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: var(--color-accent);
}

.reset__help {
  display: block;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
</style>
