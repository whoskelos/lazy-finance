import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { expect, it } from 'vitest'
import type { Transaction, TransactionRepository } from '../domain/transaction'
import { transactionRepositoryKey, useTransactionsStore } from './transactions-store'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail })
  return { promise, resolve, reject }
}

const movement = (id: string, occurredAt = new Date()): Transaction => ({
  id, status: 'confirmed', type: 'expense', amount: 500, accountId: 'a', categoryId: 'c',
  merchant: null, note: null, source: 'manual', occurredAt,
})

/** Every load waits for the test to answer it. */
function setup() {
  const lists: ReturnType<typeof deferred<Transaction[]>>[] = []
  const save = deferred<Transaction>()
  let balance = 0
  const repository = {
    listBetween: () => {
      const list = deferred<Transaction[]>()
      lists.push(list)
      return list.promise
    },
    balances: async () => [{ accountId: 'a', balance }],
    netSince: async () => [],
    listPending: async () => [],
    addManual: () => save.promise,
  } as unknown as TransactionRepository
  const pinia = createPinia()
  createApp({}).use(pinia).provide(transactionRepositoryKey, repository)
  return { store: useTransactionsStore(pinia), lists, save, commit: () => { balance = -500 } }
}

const settled = () => new Promise((resolve) => setTimeout(resolve))

it('makes a replaced load wait for the one that replaced it', async () => {
  const { store, lists } = setup()
  let isDone = false
  const first = store.loadMonth(new Date()).then(() => { isDone = true })
  const second = store.loadMonth(new Date())

  lists[0].resolve([])
  await settled()
  expect(isDone).toBe(false)

  lists[1].resolve([movement('t1')])
  await Promise.all([first, second])
  expect(store.transactions).toHaveLength(1)
})

it('ignores the failure of a replaced load', async () => {
  const { store, lists } = setup()
  const first = store.loadMonth(new Date())
  const second = store.loadMonth(new Date())

  lists[0].reject(new Error('Offline'))
  lists[1].resolve([])

  await expect(Promise.all([first, second])).resolves.toBeDefined()
})

it('does not count twice a movement already loaded while it was being saved', async () => {
  const { store, lists, save, commit } = setup()
  const past = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15)
  const adding = store.addManual({
    type: 'expense', amount: 500, accountId: 'a', categoryId: 'c', note: null, occurredAt: past,
  })
  commit()
  const refresh = store.loadMonth(new Date())
  lists[0].resolve([])
  await refresh

  save.resolve(movement('t1', past))
  await settled()
  lists[1]?.resolve([])
  await adding

  expect(store.balances).toEqual([{ accountId: 'a', balance: -500 }])
})
