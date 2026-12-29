import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { openApp, type App } from '@/app/testing/open-app'

const openSettings = (token?: { createdAt: Date, lastUsedAt: Date | null }) =>
  openApp('/settings', { signedIn: true, token })
const section = (app: App) => app.wrapper.get('.apple-pay').text()

const EXISTING = { createdAt: new Date(2026, 11, 1, 12), lastUsedAt: null }

it('generates a token and shows it once, ready for the shortcut', async () => {
  const app = await openSettings()
  expect(section(app)).toContain('Sin token')

  await app.press('Generar token')

  expect(section(app)).toContain('Bearer secret-1')
  expect(section(app)).toContain('https://example.test/functions/v1/ingest-payment')
  expect(section(app)).toContain('Solo se muestra ahora')

  await app.router.push({ name: 'overview' })
  await app.router.push({ name: 'settings' })
  await flushPromises()
  expect(section(app)).not.toContain('secret-1')
  expect(section(app)).toContain('Token activo')
})

it('asks before replacing the token the shortcut is using', async () => {
  const app = await openSettings(EXISTING)
  expect(section(app)).toContain('Aún no ha recibido ningún pago')

  await app.press('Generar otro token')
  expect(app.data.issuedTokens).toBe(0)
  await app.press('Sí, reemplazar')

  expect(app.data.issuedTokens).toBe(1)
  expect(section(app)).toContain('Bearer secret-1')
})

it('asks before revoking', async () => {
  const app = await openSettings(EXISTING)

  await app.press('Revocar token')
  await app.press('Cancelar')
  expect(app.data.token).not.toBeNull()

  await app.press('Revocar token')
  await app.press('Sí, revocar')
  expect(app.data.token).toBeNull()
  expect(section(app)).toContain('Sin token')
})

it('explains a failed generation and keeps the screen usable', async () => {
  const app = await openSettings()
  app.data.isOffline = true

  await app.press('Generar token')
  // Offline, the current state cannot be confirmed either.
  expect(app.wrapper.get('.apple-pay [role=alert]').text()).toContain('No se pudieron cargar')

  app.data.isOffline = false
  await app.press('Reintentar')
  expect(section(app)).toContain('Sin token')
})

it('drops a token that may have been replaced when the answer is lost', async () => {
  const app = await openSettings()
  await app.press('Generar token')
  app.data.loseTokenResponse = true

  await app.press('Generar otro token')
  await app.press('Sí, reemplazar')

  expect(section(app)).not.toContain('secret-1')
  expect(section(app)).toContain('Token activo')
  expect(app.wrapper.get('.apple-pay [role=alert]').text()).toContain('No se pudo guardar')
})

it('shows what was really saved after a lost revoke', async () => {
  const app = await openSettings(EXISTING)
  app.data.loseTokenResponse = true

  await app.press('Revocar token')
  await app.press('Sí, revocar')

  expect(section(app)).toContain('Sin token')
})

it('does not start a second generation while one is in flight', async () => {
  const app = await openSettings()
  let release = () => {}
  app.data.tokenGate = new Promise<void>((resolve) => { release = resolve })
  await app.press('Generar token')

  await app.router.push({ name: 'overview' })
  await app.router.push({ name: 'settings' })
  await flushPromises()
  expect(app.wrapper.get('.apple-pay .primary-button').attributes('disabled')).toBeDefined()

  release()
  await flushPromises()
  expect(app.data.issuedTokens).toBe(1)
})

it('offers no cancel once a change is being saved', async () => {
  const app = await openSettings(EXISTING)
  app.data.tokenGate = new Promise<void>(() => {})

  await app.press('Generar otro token')
  await app.press('Sí, reemplazar')

  expect(section(app)).not.toContain('Cancelar')
  const buttons = app.wrapper.findAll('.apple-pay__actions button')
  expect(buttons.map((button) => button.attributes('disabled'))).toEqual(['', ''])
})

it('keeps the URL available after the token is gone from the screen', async () => {
  const app = await openSettings(EXISTING)

  expect(app.wrapper.get('.apple-pay details').text())
    .toContain('https://example.test/functions/v1/ingest-payment')
})
