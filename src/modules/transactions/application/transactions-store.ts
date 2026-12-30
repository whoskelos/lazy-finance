import { defineStore } from 'pinia'
import { ref, type InjectionKey } from 'vue'
import { injectRequired } from '@/shared/vue/inject-required'
import {
  monthRange,
  signedAmount,
  type AccountBalance,
  type Confirmation,
  type PendingTransaction,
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
  /** Payments awaiting review of every month, oldest first, so none goes unnoticed. */
  const pending = ref<PendingTransaction[]>([])
  /** First day of the shown month. */
  const month = ref(monthRange(new Date()).from)
  let range = monthRange(new Date())

  let latestLoad = 0
  let appliedLoads = 0
  let changes = 0
  let newest: Promise<void> = Promise.resolve()

  /** Resolves once the screen holds the newest load, even if this one was replaced. */
  function loadMonth(date: Date): Promise<void> {
    newest = fetchMonth(date, ++latestLoad)
    return newest
  }

  async function fetchMonth(date: Date, load: number): Promise<void> {
    const changesBefore = changes
    const shown = monthRange(date)
    range = shown
    month.value = shown.from
    let response
    try {
      response = await Promise.all([
        repository.listBetween(shown.from, shown.to),
        repository.balances(),
        shown.to <= new Date() ? repository.netSince(shown.to) : [],
        repository.listPending(),
      ])
    } catch (error) {
      if (load !== latestLoad) return newest
      throw error
    }
    if (load !== latestLoad) return newest
    // A save made meanwhile would be missing from this answer.
    if (changes !== changesBefore) return loadMonth(date)
    const [listed, current, later, awaiting] = response
    appliedLoads++
    transactions.value = listed
    balances.value = current
    pending.value = awaiting
    // A past month shows the balances it closed with.
    for (const { accountId, balance } of later) shift(accountId, -balance)
  }

  /**
   * Applies a successful save in memory. A load that landed while saving may already
   * include it, so then the month is read again instead of counting it twice.
   */
  async function save<T>(request: () => Promise<T>, apply: (result: T) => void) {
    const loadsBefore = appliedLoads
    const result = await request()
    if (appliedLoads === loadsBefore) return apply(result)
    changes++
    await loadMonth(month.value).catch(() => apply(result))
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
    changes++
    // A pending payment may belong to a month that is not listed.
    const previous = transactions.value.find((t) => t.id === id) ?? pending.value.find((t) => t.id === id)
    // Movements after the shown month do not change what it closed with.
    if (previous && previous.occurredAt < range.to) shift(previous.accountId, -signedAmount(previous))
    pending.value = pending.value.filter((t) => t.id !== id)
    if (movement && movement.occurredAt < range.to) shift(movement.accountId, signedAmount(movement))
    const others = transactions.value.filter((t) => t.id !== id)
    const isListed = movement && movement.occurredAt >= range.from && movement.occurredAt < range.to
    transactions.value = (isListed ? [...others, movement] : others)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
  }

  const addManual = (draft: ManualTransactionDraft) =>
    save(() => repository.addManual(draft), (added) => place(added.id, added))

  async function confirm(payment: PendingTransaction, confirmation: Confirmation) {
    try {
      await save(() => repository.confirm(payment, confirmation), (confirmed) => place(payment.id, confirmed))
    } catch (error) {
      // It may have been confirmed anyway, and a second confirmation is refused.
      // Only the server can tell: a payment deleted elsewhere is not pending either.
      const isDone = await repository.isConfirmed(payment.id).catch(() => false)
      await loadMonth(month.value).catch(() => {})
      if (!isDone) throw error
    }
  }

  const update = (id: string, draft: ManualTransactionDraft) =>
    save(() => repository.update(id, draft), (updated) => place(id, updated))

  const remove = (id: string) => save(() => repository.remove(id), () => place(id))

  return { month, transactions, balances, pending, loadMonth, addManual, confirm, update, remove }
})
