/** What can be known about a token after it was issued: never its value. */
export interface IngestToken {
  createdAt: Date
  lastUsedAt: Date | null
}

export interface IngestTokenRepository {
  /** Where the shortcut sends each payment. */
  endpoint: string
  active(): Promise<IngestToken | null>
  /** Replaces any active token and returns the new one, only this once. */
  create(): Promise<string>
  revoke(): Promise<void>
}
