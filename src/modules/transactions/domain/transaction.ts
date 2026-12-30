import type { Cents } from '@/shared/money/money'

interface TransactionBase {
  id: string
  type: 'income' | 'expense'
  amount: Cents
  merchant: string | null
  note: string | null
  source: 'manual' | 'applepay'
  occurredAt: Date
  /** Money back for an expense: still of that type and category, but it adds instead of taking. */
  isRefund?: boolean
}

/** Received from Apple Pay and awaiting review, so it may be incomplete. */
export interface PendingTransaction extends TransactionBase {
  status: 'pending'
  accountId: string | null
  suggestedCategoryId: string | null
}

export interface ConfirmedTransaction extends TransactionBase {
  status: 'confirmed'
  accountId: string
  categoryId: string
}

export type Transaction = PendingTransaction | ConfirmedTransaction

export interface ManualTransactionDraft {
  type: Transaction['type']
  amount: Cents
  accountId: string
  categoryId: string
  note: string | null
  occurredAt: Date
  isRefund?: boolean
}

/** What the user settles when reviewing a payment. Its date and merchant stay as received. */
export type Confirmation = Pick<ManualTransactionDraft, 'amount' | 'accountId' | 'categoryId' | 'note'>

/** Everything an account holds today: initial balance plus all its movements. */
export interface AccountBalance {
  /** Null gathers the pending payments that have no account yet. */
  accountId: string | null
  balance: Cents
}

export interface TransactionRepository {
  balances(): Promise<AccountBalance[]>
  /** What each movement since the date added to (or took from) its account. */
  netSince(from: Date): Promise<AccountBalance[]>
  /** Newest first, from `from` (inclusive) to `to` (exclusive). */
  listBetween(from: Date, to: Date): Promise<Transaction[]>
  /** Every payment awaiting review, of any month, oldest first. */
  listPending(): Promise<PendingTransaction[]>
  /** Whether the payment exists and was confirmed, whatever its month. */
  isConfirmed(id: string): Promise<boolean>
  addManual(draft: ManualTransactionDraft): Promise<ConfirmedTransaction>
  confirm(pending: PendingTransaction, confirmation: Confirmation): Promise<ConfirmedTransaction>
  /** Changes a confirmed movement. Its type, source and merchant stay as they were. */
  update(id: string, draft: ManualTransactionDraft): Promise<ConfirmedTransaction>
  remove(id: string): Promise<void>
}

/** The local month that contains the date. */
export function monthRange(date: Date): { from: Date, to: Date } {
  return {
    from: new Date(date.getFullYear(), date.getMonth(), 1),
    to: new Date(date.getFullYear(), date.getMonth() + 1, 1),
  }
}

/** Whether the account gets the money. */
export const isMoneyIn = ({ type, isRefund }: Pick<Transaction, 'type' | 'isRefund'>) =>
  type === 'income' || !!isRefund

export const signedAmount = (movement: Transaction): Cents =>
  isMoneyIn(movement) ? movement.amount : -movement.amount

/** What a movement adds to the total of its category; a refund takes from it. */
const categoryAmount = ({ amount, isRefund }: Transaction): Cents => isRefund ? -amount : amount

/** Pending payments count as spent as soon as they arrive. */
export function totalSpent(transactions: Transaction[]): Cents {
  return transactions
    .filter(({ type }) => type === 'expense')
    .reduce((total, movement) => total + categoryAmount(movement), 0)
}

/** What the accounts had this month (`total`), and how much of it is already `spent`. */
export function summarize(monthly: Transaction[], balances: AccountBalance[]) {
  const spent = totalSpent(monthly)
  const available = balances.reduce((sum, { balance }) => sum + balance, 0)
  const total = spent + available
  // Overspending fills the whole ring, and more refunded than spent leaves it empty.
  const share = spent <= 0 ? 0 : available <= 0 ? 1 : spent / total
  return { spent, available, total, share }
}

export interface CategoryGroup {
  /** Null gathers the pending payments, which have no category yet. */
  categoryId: string | null
  type: Transaction['type']
  total: Cents
  movements: Transaction[]
}

/** Expenses first, then income, each with the biggest total on top. */
export function groupByCategory(transactions: Transaction[]): CategoryGroup[] {
  const groups = new Map<string | null, CategoryGroup>()
  for (const movement of transactions) {
    const categoryId = movement.status === 'confirmed' ? movement.categoryId : null
    const group = groups.get(categoryId) ?? { categoryId, type: movement.type, total: 0, movements: [] }
    group.total += categoryAmount(movement)
    group.movements.push(movement)
    groups.set(categoryId, group)
  }
  return [...groups.values()].sort((a, b) =>
    Number(a.type === 'income') - Number(b.type === 'income') || b.total - a.total)
}

/** What an account needs to tell how its balance behaves across months. */
export interface MonthlyAccount {
  id: string
  initialBalance: Cents
  resetsMonthly: boolean
  createdAt: Date
}

/**
 * Balances as the shown month sees them. Accounts that reset ignore earlier months,
 * and add their initial balance only to the month they were created in.
 */
export function balancesForMonth(
  accounts: MonthlyAccount[], balances: AccountBalance[], monthly: Transaction[], month: Date,
): AccountBalance[] {
  const resetting = accounts.filter(({ resetsMonthly }) => resetsMonthly)
  const own = resetting.map(({ id, initialBalance, createdAt }) => {
    const isFirstMonth = monthRange(createdAt).from.getTime() === monthRange(month).from.getTime()
    const balance = monthly
      .filter(({ accountId }) => accountId === id)
      .reduce((sum, movement) => sum + signedAmount(movement), isFirstMonth ? initialBalance : 0)
    return { accountId: id, balance }
  })
  const carried = balances.filter(({ accountId }) => !resetting.some(({ id }) => id === accountId))
  return [...carried, ...own]
}

/** Local date in the format of a date field: 2026-12-29. */
export function toDateInput(date: Date): string {
  const twoDigits = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`
}

/** Past days have no known time, so noon keeps them on the chosen day. */
export function occurredAtFrom(dateInput: string, now: Date): Date {
  return dateInput === toDateInput(now) ? now : new Date(`${dateInput}T12:00`)
}
