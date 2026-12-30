import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import App from '@/app/App.vue'
import { createAppRouter } from '@/app/router'
import { ingestTokenRepositoryKey } from '@/modules/apple-pay/application/ingest-token-key'
import type { IngestToken } from '@/modules/apple-pay/domain/ingest-token'
import { accountRepositoryKey } from '@/modules/accounts/application/accounts-store'
import type { Account } from '@/modules/accounts/domain/account'
import { cardRepositoryKey } from '@/modules/accounts/application/card-repository-key'
import type { Card } from '@/modules/accounts/domain/card'
import { authGatewayKey } from '@/modules/auth/application/session-store'
import type { AuthGateway, SignInResult } from '@/modules/auth/domain/auth-gateway'
import { categoryRepositoryKey } from '@/modules/categories/application/categories-store'
import { DuplicateCategoryError, type Category } from '@/modules/categories/domain/category'
import { transactionRepositoryKey } from '@/modules/transactions/application/transactions-store'
import { signedAmount, type ConfirmedTransaction, type Transaction } from '@/modules/transactions/domain/transaction'
import { useToast } from '@/shared/vue/use-toast'

export const LEISURE: Account = {
  id: 'leisure', name: 'Ocio', type: 'leisure', initialBalance: 0, isArchived: false,
  resetsMonthly: false, createdAt: new Date(),
}
export const FOOD: Category = {
  id: 'food', name: 'Comida', type: 'expense', icon: 'shopping-basket', color: '#78BA78', isArchived: false,
}
export const SALARY: Category = {
  id: 'salary', name: 'Nómina', type: 'income', icon: 'wallet', color: '#83D6B2', isArchived: false,
}

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true
}

interface Options {
  signedIn?: boolean
  signInResult?: SignInResult
  accounts?: Account[]
  categories?: Category[]
  transactions?: Transaction[]
  token?: IngestToken
  cards?: Card[]
  /** Cards named by the payments received so far. */
  cardNames?: string[]
}

export type App = Awaited<ReturnType<typeof openApp>>

let mounted: { unmount: () => void } | undefined

/** Mounts the whole app on top of in-memory data. */
export async function openApp(path: string, options: Options = {}) {
  const { signedIn = false, signInResult = 'signed-in' } = options
  const data = {
    accounts: [...options.accounts ?? [LEISURE]],
    categories: [...options.categories ?? [FOOD, SALARY]],
    transactions: [...options.transactions ?? []],
    isOffline: false,
    token: options.token ?? null as IngestToken | null,
    cards: [...options.cards ?? []],
    issuedTokens: 0,
    /** Set it to save a token change but lose the answer. */
    loseTokenResponse: false,
    /** Set it to keep an account or category save in flight. */
    saveGate: Promise.resolve(),
    /** Set it to keep the movements of a load in flight. */
    listGate: Promise.resolve(),
    /** Set it to confirm a payment but lose the answer. */
    loseConfirmResponse: false,
    /** Set it to keep a token creation in flight. */
    tokenGate: Promise.resolve(),
    /** Set it to keep an update in flight. */
    updateGate: Promise.resolve(),
  }
  const attempts: unknown[] = []
  let emitSession: (isSignedIn: boolean) => void = () => {}
  let nextId = 1

  const requireConnection = () => {
    if (data.isOffline) throw new Error('Offline')
  }

  const authGateway: AuthGateway = {
    onSessionChange(listener) {
      emitSession = listener
      queueMicrotask(() => listener(signedIn))
    },
    async signIn(credentials) {
      attempts.push(credentials)
      if (signInResult === 'signed-in') emitSession(true)
      return signInResult
    },
    async signOut() {
      emitSession(false)
    },
  }

  function inMemoryRepository<Item extends { id: string, isArchived: boolean }, Draft>(
    items: Item[], validate: (draft: Draft, id?: string) => void = () => {},
  ) {
    const change = (id: string, changes: object) => {
      requireConnection()
      const index = items.findIndex((item) => item.id === id)
      items[index] = { ...items[index], ...changes }
      return items[index]
    }
    return {
      async list() {
        requireConnection()
        return [...items]
      },
      async create(draft: Draft) {
        await data.saveGate
        requireConnection()
        validate(draft)
        const item = { createdAt: new Date(), ...draft, id: `new-${nextId++}`, isArchived: false } as unknown as Item
        items.push(item)
        return item
      },
      async update(id: string, draft: Draft) {
        validate(draft, id)
        return change(id, draft as object)
      },
      setArchived: async (id: string, isArchived: boolean) => change(id, { isArchived }),
    }
  }

  // Earlier apps would keep listening to the document.
  mounted?.unmount()
  useToast().dismissError()

  const history = createMemoryHistory()
  history.replace(path)
  const router = createAppRouter(history)
  const wrapper = mount(App, {
    attachTo: document.body,
    global: {
      plugins: [createPinia(), router],
      provide: {
        [authGatewayKey as symbol]: authGateway,
        [cardRepositoryKey as symbol]: {
          async list() {
            requireConnection()
            return [...data.cards]
          },
          async seenNames() {
            requireConnection()
            return options.cardNames ?? []
          },
          async link(name: string, accountId: string) {
            requireConnection()
            const card = { id: data.cards.find((c) => c.name === name)?.id ?? `card-${nextId++}`, name, accountId }
            data.cards = [...data.cards.filter((c) => c.name !== name), card]
            return card
          },
          async unlink(id: string) {
            requireConnection()
            data.cards = data.cards.filter((c) => c.id !== id)
          },
        },
        [ingestTokenRepositoryKey as symbol]: {
          endpoint: 'https://example.test/functions/v1/ingest-payment',
          async active() {
            requireConnection()
            return data.token
          },
          async create() {
            requireConnection()
            await data.tokenGate
            data.token = { createdAt: new Date(), lastUsedAt: null }
            const token = `secret-${++data.issuedTokens}`
            if (data.loseTokenResponse) throw new Error('Lost response')
            return token
          },
          async revoke() {
            requireConnection()
            data.token = null
            if (data.loseTokenResponse) throw new Error('Lost response')
          },
        },
        [accountRepositoryKey as symbol]: inMemoryRepository(data.accounts),
        [categoryRepositoryKey as symbol]: inMemoryRepository(
          data.categories,
          (draft: { name: string }, id?: string) => {
            if (data.categories.some((c) => c.id !== id && c.name === draft.name)) {
              throw new DuplicateCategoryError()
            }
          },
        ),
        [transactionRepositoryKey as symbol]: {
          async listBetween(from: Date, to: Date) {
            requireConnection()
            // Read when asked, answered when the gate opens, like a slow response.
            const rows = data.transactions.filter((t) => t.occurredAt >= from && t.occurredAt < to)
            await data.listGate
            return rows
          },
          async listPending() {
            requireConnection()
            return data.transactions.filter((t) => t.status === 'pending')
              .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
          },
          async balances() {
            requireConnection()
            const total = (accountId: string | null, initial: number) => data.transactions
              .filter((t) => t.accountId === accountId)
              .reduce((sum, t) => sum + signedAmount(t), initial)
            // Like the database, payments without an account come in a row of their own.
            return [
              ...data.accounts.map((account) => (
                { accountId: account.id as string | null, balance: total(account.id, account.initialBalance) })),
              { accountId: null, balance: total(null, 0) },
            ]
          },
          async netSince(from: Date) {
            requireConnection()
            return data.transactions.filter((t) => t.occurredAt >= from).map((t) => ({
              accountId: t.accountId, balance: signedAmount(t),
            }))
          },
          async isConfirmed(id: string) {
            requireConnection()
            return data.transactions.some((t) => t.id === id && t.status === 'confirmed')
          },
          async addManual(draft: object) {
            requireConnection()
            const transaction = {
              ...draft, id: `new-${nextId++}`, status: 'confirmed', source: 'manual', merchant: null,
            } as Transaction
            data.transactions.push(transaction)
            return transaction
          },
          async confirm(pending: Transaction, confirmation: object) {
            requireConnection()
            const confirmed = { ...pending, ...confirmation, status: 'confirmed' } as ConfirmedTransaction
            const index = data.transactions.findIndex((t) => t.id === pending.id && t.status === 'pending')
            if (index < 0) throw new Error('The payment does not exist or is no longer pending')
            data.transactions[index] = confirmed
            if (data.loseConfirmResponse) throw new Error('Lost response')
            return confirmed
          },
          async update(id: string, draft: object) {
            requireConnection()
            await data.updateGate
            const index = data.transactions.findIndex((t) => t.id === id)
            data.transactions[index] = { ...data.transactions[index], ...draft } as Transaction
            return data.transactions[index]
          },
          async remove(id: string) {
            requireConnection()
            data.transactions = data.transactions.filter((t) => t.id !== id)
          },
        },
      },
    },
  })
  mounted = wrapper
  await router.isReady()
  await flushPromises()

  return {
    attempts,
    data,
    router,
    wrapper,
    emitSession: (value: boolean) => emitSession(value),
    page: () => router.currentRoute.value.name,
    async press(name: string) {
      const button = wrapper.findAll('button, a')
        .find((b) => (b.attributes('aria-label') ?? b.text()) === name)
      if (!button) throw new Error(`No button named "${name}"`)
      await button.trigger('click')
      await flushPromises()
    },
    async submit() {
      await wrapper.get('form').trigger('submit')
      await flushPromises()
    },
  }
}
