export type SignInResult = 'signed-in' | 'invalid-credentials' | 'too-many-attempts' | 'unavailable'

export interface Credentials {
  email: string
  password: string
}

export interface AuthGateway {
  /** Calls the listener once with the stored session, then on every change. */
  onSessionChange(listener: (isSignedIn: boolean) => void): void
  signIn(credentials: Credentials): Promise<SignInResult>
  /** Signs out of this device only. */
  signOut(): Promise<void>
}
