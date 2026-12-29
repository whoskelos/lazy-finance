import { defineStore } from 'pinia'
import { computed, ref, type InjectionKey } from 'vue'
import { injectRequired } from '@/shared/vue/inject-required'
import type { Account, AccountDraft, AccountRepository } from '../domain/account'

export const accountRepositoryKey: InjectionKey<AccountRepository> = Symbol('AccountRepository')

export const useAccountsStore = defineStore('accounts', () => {
  const repository = injectRequired(accountRepositoryKey)

  const accounts = ref<Account[]>([])
  const active = computed(() => accounts.value.filter((account) => !account.isArchived))
  const archived = computed(() => accounts.value.filter((account) => account.isArchived))

  /** Account shown on Home; empty means all of them. */
  const selectedId = ref('')

  function replace(updated: Account) {
    accounts.value = accounts.value.map((account) => account.id === updated.id ? updated : account)
  }

  async function load() {
    accounts.value = await repository.list()
  }
  async function create(draft: AccountDraft) {
    accounts.value = [...accounts.value, await repository.create(draft)]
  }
  async function update(id: string, draft: AccountDraft) {
    replace(await repository.update(id, draft))
  }
  async function setArchived(id: string, isArchived: boolean) {
    if (isArchived && selectedId.value === id) selectedId.value = ''
    replace(await repository.setArchived(id, isArchived))
  }

  return { accounts, active, archived, selectedId, load, create, update, setArchived }
})
