/** An Apple Pay card, known by the exact name the shortcut sends, and the account it pays from. */
export interface Card {
  id: string
  name: string
  accountId: string
}

export interface CardRepository {
  list(): Promise<Card[]>
  /** Names received with payments, so nobody has to type them. */
  seenNames(): Promise<string[]>
  /** Links or relinks, and moves the unconfirmed payments of the card to the account. */
  link(name: string, accountId: string): Promise<Card>
  unlink(id: string): Promise<void>
}
