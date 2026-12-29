<script setup lang="ts">
import { ref } from 'vue'
import { formatEuros } from '@/shared/money/money'
import ItemList from '@/shared/ui/ItemList.vue'
import { useAccountsStore } from '../application/accounts-store'
import type { Account } from '../domain/account'
import { ACCOUNT_TYPE_LABELS } from './account-types'
import AccountSheet from './AccountSheet.vue'

const store = useAccountsStore()
const isSheetOpen = ref(false)
const editing = ref<Account>()

function open(account?: Account) {
  editing.value = account
  isSheetOpen.value = true
}
</script>

<template>
  <ItemList
    title="Cuentas" add-label="Añadir cuenta" empty-text="Añade tu primera cuenta para registrar movimientos."
    :active="store.active" :archived="store.archived"
    :restore="(id) => store.setArchived(id, false)"
    @add="open()" @edit="open"
  >
    <template #default="{ item }">
      <span class="account__name">{{ item.name }}</span>
      <span class="account__details">
        {{ ACCOUNT_TYPE_LABELS[item.type] }}, saldo inicial {{ formatEuros(item.initialBalance) }}
      </span>
    </template>
  </ItemList>
  <AccountSheet v-if="isSheetOpen" :account="editing" @close="isSheetOpen = false" />
</template>

<style scoped>
.account__name {
  overflow-wrap: anywhere;
}

.account__details {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
</style>
