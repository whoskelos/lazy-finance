import { defineStore } from 'pinia'
import { ref, type InjectionKey } from 'vue'
import { injectRequired } from '@/shared/vue/inject-required'
import {
  monthRange,
  signedAmount,
  type AccountBalance,
  type ManualTransactionDraft,
  type Transaction,
  type TransactionRepository,
} from '../domain/transaction'

export const transactionRepositoryKey: InjectionKey<TransactionRepository> = Symbol('TransactionRepository')

export const useTransactionsStore = defineStore('transactions', () => {
  const repository = injectRequired(transactionRepositoryKey)

  /** Movements of the loaded month, newest first. */
  const transactions = ref<Transaction[]>([])
  const balances = ref<AccountBalance[]>([])
  /** First day of the shown month. */
  const month = ref(monthRange(new Date()).from)
  let range = monthRange(new Date())

  async function loadMonth(date: Date) {
    range = monthRange(date)
    month.value = range.from
    const [listed, current, later] = await Promise.all([
      repository.listBetween(range.from, range.to),
      repository.balances(),
      range.to <= new Date() ? repository.netSince(range.to) : [],
    ])
    transactions.value = listed
    balances.value = current
    // A past month shows the balances it closed with.
    for (const { accountId, balance } of later) shift(accountId, -balance)
  }

  /**
   * Adjusts a balance in memory. Asking the server again could fail after a
   * successful save, and a retry would then duplicate the movement.
   */
  function shift(accountId: string | null, amount: number) {
    const others = balances.value.filter((b) => b.accountId !== accountId)
    const current = balances.value.find((b) => b.accountId === accountId)?.balance ?? 0
    balances.value = [...others, { accountId, balance: current + amount }]
  }

  /** Keeps the list limited to the loaded month and sorted. */
  function place(id: string, movement?: Transaction) {
    const previous = transactions.value.find((t) => t.id === id)
    if (previous) shift(previous.accountId, -signedAmount(previous))
    // Movements after the shown month do not change what it closed with.
    if (movement && movement.occurredAt < range.to) shift(movement.accountId, signedAmount(movement))
    const others = transactions.value.filter((t) => t.id !== id)
    const isListed = movement && movement.occurredAt >= range.from && movement.occurredAt < range.to
    transactions.value = (isListed ? [...others, movement] : others)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
  }

  async function addManual(draft: ManualTransactionDraft) {
    const added = await repository.addManual(draft)
    place(added.id, added)
  }

  async function update(id: string, draft: ManualTransactionDraft) {
    place(id, await repository.update(id, draft))
  }

  async function remove(id: string) {
    await repository.remove(id)
    place(id)
  }

  return { month, transactions, balances, loadMonth, addManual, update, remove }
})
