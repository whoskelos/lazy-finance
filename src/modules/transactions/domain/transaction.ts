import type { Cents } from '@/shared/money/money'

interface TransactionBase {
  id: string
  type: 'income' | 'expense'
  amount: Cents
  merchant: string | null
  note: string | null
  source: 'manual' | 'applepay'
  occurredAt: Date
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
}

/** Everything an account holds today: initial balance plus all its movements. */
export interface AccountBalance {
  /** Null gathers the pending payments that have no account yet. */
  accountId: string | null
  balance: Cents
}

export interface TransactionRepository {
  balances(): Promise<AccountBalance[]>
  /** Newest first, from `from` (inclusive) to `to` (exclusive). */
  listBetween(from: Date, to: Date): Promise<Transaction[]>
  addManual(draft: ManualTransactionDraft): Promise<ConfirmedTransaction>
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

/** Pending payments count as spent as soon as they arrive. */
export function totalSpent(transactions: Transaction[]): Cents {
  return transactions
    .filter(({ type }) => type === 'expense')
    .reduce((total, { amount }) => total + amount, 0)
}

export const signedAmount = ({ type, amount }: Transaction): Cents => type === 'income' ? amount : -amount

/** What the accounts had this month (`total`), and how much of it is already `spent`. */
export function summarize(monthly: Transaction[], balances: AccountBalance[]) {
  const spent = totalSpent(monthly)
  const available = balances.reduce((sum, { balance }) => sum + balance, 0)
  const total = spent + available
  // Overspending fills the whole ring.
  const share = !spent ? 0 : available <= 0 ? 1 : spent / total
  return { spent, available, total, share }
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
